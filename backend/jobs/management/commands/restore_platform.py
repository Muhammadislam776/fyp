import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Restore database and uploaded files from a compressed SmartHire backup archive."

    def add_arguments(self, parser):
        parser.add_argument("archive", help="Path to smarthire-backup-*.tar.gz")
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Validate archive contents without mutating database or files.",
        )

    def handle(self, *args, **options):
        archive_path = Path(options["archive"])
        if not archive_path.exists():
            raise CommandError(f"Backup archive not found: {archive_path}")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            with tarfile.open(archive_path, "r:gz") as tar:
                members = tar.getmembers()
                for m in members:
                    if m.name.startswith("/") or ".." in Path(m.name).parts:
                        raise CommandError(f"Unsafe path in archive: {m.name}")
                tar.extractall(tmp_path)

            sql_file = tmp_path / "database.sql"
            json_file = tmp_path / "database.json"
            if not sql_file.exists() and not json_file.exists():
                raise CommandError("Archive does not contain database.sql or database.json.")

            if options["dry_run"]:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Dry-run OK: {archive_path.name} ({len(members)} entries, db={'sql' if sql_file.exists() else 'json'})"
                    )
                )
                return

            if sql_file.exists():
                if not shutil.which("psql"):
                    raise CommandError("psql binary is required to restore database.sql.")
                db_conf = settings.DATABASES["default"]
                subprocess.run(
                    [
                        "psql",
                        "-h", str(db_conf.get("HOST") or "localhost"),
                        "-p", str(db_conf.get("PORT") or "5432"),
                        "-U", str(db_conf.get("USER") or "postgres"),
                        "-d", str(db_conf.get("NAME") or "postgres"),
                        "-f", str(sql_file),
                    ],
                    check=True,
                )
            else:
                call_command("loaddata", str(json_file))

            uploads_dir = tmp_path / "uploads"
            if uploads_dir.exists():
                repo_root = Path(settings.BASE_DIR).parent
                for src in uploads_dir.rglob("*"):
                    if src.is_file():
                        rel = src.relative_to(uploads_dir)
                        dest = repo_root / rel
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(src, dest)

        self.stdout.write(self.style.SUCCESS(f"Restore completed from {archive_path}"))
