import datetime as dt
import io
import os
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand

from jobs.r2 import _client as get_r2_client, is_r2_configured


def apply_retention(directory: Path, keep_count: int) -> list[str]:
    """Delete oldest .tar.gz archives beyond keep_count; return deleted filenames."""
    if not directory.exists():
        return []
    archives = sorted(
        directory.glob("smarthire-backup-*.tar.gz"),
        key=lambda p: p.name,
        reverse=True,
    )
    deleted: list[str] = []
    for old in archives[keep_count:]:
        old.unlink(missing_ok=True)
        deleted.append(old.name)
    return deleted


def _prune_r2_prefix(client, bucket: str, prefix: str, keep_count: int) -> None:
    resp = client.list_objects_v2(Bucket=bucket, Prefix=prefix)
    contents = sorted(
        resp.get("Contents", []),
        key=lambda obj: obj["Key"],
        reverse=True,
    )
    for stale in contents[keep_count:]:
        client.delete_object(Bucket=bucket, Key=stale["Key"])


class Command(BaseCommand):
    help = "Create a compressed, timestamped DB + media backup with 7-daily and 4-weekly retention."

    def add_arguments(self, parser):
        parser.add_argument(
            "--output-dir",
            default=os.getenv("BACKUP_LOCAL_DIR", str(Path(settings.BASE_DIR) / "backups")),
            help="Local backup root directory.",
        )
        parser.add_argument(
            "--weekly",
            action="store_true",
            help="Also store/rotate in the weekly retention tier.",
        )
        parser.add_argument(
            "--skip-upload",
            action="store_true",
            help="Skip uploading to external R2/S3 storage.",
        )

    def handle(self, *args, **options):
        now = dt.datetime.now(dt.timezone.utc)
        stamp = now.strftime("%Y%m%d-%H%M%S")
        archive_name = f"smarthire-backup-{stamp}.tar.gz"

        root_dir = Path(options["output_dir"])
        daily_dir = root_dir / "daily"
        weekly_dir = root_dir / "weekly"
        daily_dir.mkdir(parents=True, exist_ok=True)
        weekly_dir.mkdir(parents=True, exist_ok=True)

        daily_keep = int(os.getenv("BACKUP_RETENTION_DAILY", "7"))
        weekly_keep = int(os.getenv("BACKUP_RETENTION_WEEKLY", "4"))

        archive_path = daily_dir / archive_name

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            db_engine = settings.DATABASES["default"].get("ENGINE", "")
            db_dump_path = tmp_path / "database.json"

            # Try pg_dump when PostgreSQL + pg_dump binary are available; else dumpdata JSON
            used_pg_dump = False
            if "postgresql" in db_engine and shutil.which("pg_dump"):
                db_conf = settings.DATABASES["default"]
                sql_path = tmp_path / "database.sql"
                env = os.environ.copy()
                if db_conf.get("PASSWORD"):
                    env["PGPASSWORD"] = str(db_conf["PASSWORD"])
                cmd = [
                    "pg_dump",
                    "-h", str(db_conf.get("HOST") or "localhost"),
                    "-p", str(db_conf.get("PORT") or "5432"),
                    "-U", str(db_conf.get("USER") or "postgres"),
                    "-d", str(db_conf.get("NAME") or "postgres"),
                    "-f", str(sql_path),
                ]
                proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=120)
                if proc.returncode == 0 and sql_path.exists():
                    used_pg_dump = True
                    db_dump_path = sql_path

            if not used_pg_dump:
                buf = io.StringIO()
                call_command(
                    "dumpdata",
                    natural_foreign=True,
                    natural_primary=True,
                    exclude=["contenttypes", "auth.permission", "sessions.session"],
                    stdout=buf,
                )
                db_dump_path.write_text(buf.getvalue(), encoding="utf-8")

            with tarfile.open(archive_path, "w:gz") as tar:
                tar.add(db_dump_path, arcname=db_dump_path.name)

                # Include uploaded files (resumes, recordings, local media)
                repo_root = Path(settings.BASE_DIR).parent
                for rel_dir in ["resumes", "backend/interviews", "backend/media"]:
                    candidate = repo_root / rel_dir
                    if candidate.exists() and any(candidate.iterdir()):
                        tar.add(candidate, arcname=f"uploads/{rel_dir}")

        # Weekly copy (every Sunday UTC or explicit --weekly)
        is_weekly = bool(options["weekly"]) or now.weekday() == 6
        if is_weekly:
            shutil.copy2(archive_path, weekly_dir / archive_name)

        deleted_daily = apply_retention(daily_dir, daily_keep)
        deleted_weekly = apply_retention(weekly_dir, weekly_keep)

        # Upload to external R2/S3 storage if configured
        uploaded_keys: list[str] = []
        if not options["skip_upload"] and is_r2_configured():
            client = get_r2_client()
            bucket = settings.R2_BUCKET_NAME
            prefix = os.getenv("BACKUP_STORAGE_PREFIX", "backups").strip("/")
            daily_key = f"{prefix}/daily/{archive_name}"
            client.upload_file(str(archive_path), bucket, daily_key)
            uploaded_keys.append(daily_key)
            _prune_r2_prefix(client, bucket, f"{prefix}/daily/", daily_keep)

            if is_weekly:
                weekly_key = f"{prefix}/weekly/{archive_name}"
                client.upload_file(str(archive_path), bucket, weekly_key)
                uploaded_keys.append(weekly_key)
                _prune_r2_prefix(client, bucket, f"{prefix}/weekly/", weekly_keep)

        self.stdout.write(
            self.style.SUCCESS(
                f"Backup created: {archive_path} | Pruned daily={len(deleted_daily)} weekly={len(deleted_weekly)} | Uploaded={uploaded_keys}"
            )
        )
