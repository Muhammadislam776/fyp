import os
import uuid
import logging
from mimetypes import guess_type
from django.conf import settings
from django.core.files.storage import default_storage

logger = logging.getLogger(__name__)


class R2ConfigurationError(RuntimeError):
    pass


class R2UploadError(RuntimeError):
    pass


def _client():
    """Create and return a boto3 S3 client configured for Cloudflare R2."""
    try:
        import boto3
        from botocore.config import Config as BotoConfig
    except ImportError as err:
        raise R2ConfigurationError(
            "boto3 is not installed. Please install boto3 to use Cloudflare R2."
        ) from err

    required = (
        getattr(settings, "R2_ACCESS_KEY_ID", ""),
        getattr(settings, "R2_SECRET_ACCESS_KEY", ""),
        getattr(settings, "R2_BUCKET_NAME", ""),
        getattr(settings, "R2_ENDPOINT_URL", ""),
    )
    if not all(required):
        raise R2ConfigurationError(
            "Cloudflare R2 is not fully configured. Set the CLOUDFLARE_R2_* environment variables."
        )

    connect_timeout = int(getattr(settings, "R2_CONNECT_TIMEOUT_SECONDS", 10))
    read_timeout = int(getattr(settings, "R2_READ_TIMEOUT_SECONDS", 30))
    max_retries = int(getattr(settings, "HTTP_MAX_RETRIES", 2))

    return boto3.client(
        "s3",
        endpoint_url=settings.R2_ENDPOINT_URL,
        aws_access_key_id=settings.R2_ACCESS_KEY_ID,
        aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
        region_name=getattr(settings, "R2_REGION", "auto"),
        config=BotoConfig(
            connect_timeout=connect_timeout,
            read_timeout=read_timeout,
            retries={"max_attempts": max_retries + 1, "mode": "standard"},
        ),
    )


def is_r2_configured():
    """Check if all necessary R2 settings are available."""
    return all((
        getattr(settings, "R2_ACCESS_KEY_ID", ""),
        getattr(settings, "R2_SECRET_ACCESS_KEY", ""),
        getattr(settings, "R2_BUCKET_NAME", ""),
        getattr(settings, "R2_ENDPOINT_URL", ""),
    ))


def upload_file_to_r2(file_obj, key, content_type=None, metadata=None):
    """
    Core function to upload any file object to Cloudflare R2 bucket.
    Falls back gracefully to Django default_storage if R2 is not reachable.
    """
    if hasattr(file_obj, "seek") and callable(file_obj.seek):
        file_obj.seek(0)

    if not content_type:
        content_type, _ = guess_type(key)
        content_type = content_type or "application/octet-stream"

    extra_args = {"ContentType": content_type}
    if metadata:
        extra_args["Metadata"] = {str(k): str(v) for k, v in metadata.items()}

    if is_r2_configured():
        try:
            client = _client()
            client.upload_fileobj(
                file_obj,
                settings.R2_BUCKET_NAME,
                key,
                ExtraArgs=extra_args,
            )
            logger.info(f"Successfully uploaded to Cloudflare R2: {key}")
            return key
        except Exception as exc:
            logger.error(f"Cloudflare R2 upload failed for {key}: {exc}. Using local storage fallback.")

    # Fallback to local default_storage
    if hasattr(file_obj, "seek") and callable(file_obj.seek):
        file_obj.seek(0)
    saved_path = default_storage.save(key, file_obj)
    return saved_path


def upload_recording(*, application_id, question_id, uploaded_file, media_type="video"):
    """
    1. Candidate Interview Videos & Audio Recordings
    Stores interview video (WebM/MP4) or audio to Cloudflare R2 under:
    interviews/{application_id}/{media_type}/{uuid}-{question_id}.webm
    """
    max_bytes = getattr(settings, "R2_MAX_RECORDING_BYTES", 150 * 1024 * 1024)
    if hasattr(uploaded_file, "size") and uploaded_file.size > max_bytes:
        raise R2UploadError("The recording exceeds the configured size limit (150MB).")

    ext = "webm"
    if uploaded_file.name and "." in uploaded_file.name:
        ext = uploaded_file.name.rsplit(".", 1)[-1].lower()

    content_type = uploaded_file.content_type or f"{media_type}/{ext}"
    key = f"interviews/{application_id}/{media_type}/{uuid.uuid4().hex[:12]}-{question_id}.{ext}"

    metadata = {
        "application-id": str(application_id),
        "question-id": str(question_id),
        "media-type": str(media_type),
    }

    uploaded_key = upload_file_to_r2(uploaded_file, key, content_type=content_type, metadata=metadata)
    return {
        "key": uploaded_key,
        "content_type": content_type,
        "size": getattr(uploaded_file, "size", 0),
    }


def upload_resume(*, application_id, uploaded_file):
    """
    2. Resume PDFs and Word files
    Stores candidate resumes in Cloudflare R2 under:
    resumes/{application_id}/{uuid}-{clean_filename}
    """
    raw_name = uploaded_file.name or "resume.pdf"
    clean_name = os.path.basename(raw_name).replace(" ", "_")
    ext = os.path.splitext(clean_name)[1].lower()

    if ext not in [".pdf", ".docx", ".doc"]:
        raise R2UploadError("Only PDF (.pdf) and Word (.docx, .doc) files are supported for resumes.")

    content_type = uploaded_file.content_type
    if not content_type or content_type == "application/octet-stream":
        if ext == ".pdf":
            content_type = "application/pdf"
        elif ext == ".docx":
            content_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        elif ext == ".doc":
            content_type = "application/msword"

    key = f"resumes/{application_id}/{uuid.uuid4().hex[:10]}_{clean_name}"
    metadata = {
        "application-id": str(application_id),
        "original-filename": str(clean_name),
    }

    uploaded_key = upload_file_to_r2(uploaded_file, key, content_type=content_type, metadata=metadata)
    return {
        "key": uploaded_key,
        "filename": clean_name,
        "content_type": content_type,
        "size": getattr(uploaded_file, "size", 0),
    }


def upload_profile_picture(*, user_id, uploaded_file):
    """
    3. Profile Pictures
    Stores candidate or recruiter avatar pictures in Cloudflare R2 under:
    profiles/{user_id}/{uuid}-{clean_filename}
    """
    raw_name = uploaded_file.name or "avatar.jpg"
    clean_name = os.path.basename(raw_name).replace(" ", "_")
    ext = os.path.splitext(clean_name)[1].lower()

    if ext not in [".jpg", ".jpeg", ".png", ".webp", ".gif"]:
        raise R2UploadError("Only image files (.jpg, .png, .webp) are supported for profile pictures.")

    content_type = uploaded_file.content_type or f"image/{ext.replace('.', '')}"
    key = f"profiles/{user_id}/{uuid.uuid4().hex[:10]}_{clean_name}"

    metadata = {
        "user-id": str(user_id),
        "original-filename": str(clean_name),
    }

    uploaded_key = upload_file_to_r2(uploaded_file, key, content_type=content_type, metadata=metadata)
    return {
        "key": uploaded_key,
        "filename": clean_name,
        "content_type": content_type,
    }


def upload_document(*, owner_id, category, uploaded_file):
    """
    4 & 5. Audio recordings & Secure Document Management
    Stores general documents/audio recordings in Cloudflare R2 under:
    documents/{category}/{owner_id}/{uuid}-{clean_filename}
    """
    raw_name = uploaded_file.name or "document.bin"
    clean_name = os.path.basename(raw_name).replace(" ", "_")
    content_type = uploaded_file.content_type or "application/octet-stream"

    key = f"documents/{category}/{owner_id}/{uuid.uuid4().hex[:10]}_{clean_name}"
    metadata = {
        "owner-id": str(owner_id),
        "category": str(category),
        "original-filename": str(clean_name),
    }

    uploaded_key = upload_file_to_r2(uploaded_file, key, content_type=content_type, metadata=metadata)
    return {
        "key": uploaded_key,
        "category": category,
        "filename": clean_name,
        "content_type": content_type,
    }


def generate_presigned_url(object_key, expires_in=3600, download_filename=None):
    """
    Secure Document Management:
    Generates a secure, temporary presigned URL directly from Cloudflare R2.
    Default validity is 1 hour (3600 seconds).
    """
    if not object_key:
        return ""

    if is_r2_configured():
        try:
            client = _client()
            params = {
                "Bucket": settings.R2_BUCKET_NAME,
                "Key": object_key,
            }
            if download_filename:
                params["ResponseContentDisposition"] = f'attachment; filename="{download_filename}"'

            url = client.generate_presigned_url(
                "get_object",
                Params=params,
                ExpiresIn=expires_in,
            )
            return url
        except Exception as exc:
            logger.error(f"Failed to generate presigned URL for {object_key}: {exc}")

    # Fallback to local media URL
    return default_storage.url(object_key)


def delete_file_from_r2(object_key):
    """Securely deletes a file from Cloudflare R2 bucket."""
    if not object_key:
        return False

    if is_r2_configured():
        try:
            client = _client()
            client.delete_object(
                Bucket=settings.R2_BUCKET_NAME,
                Key=object_key,
            )
            logger.info(f"Deleted from Cloudflare R2: {object_key}")
            return True
        except Exception as exc:
            logger.error(f"Failed to delete {object_key} from R2: {exc}")

    try:
        default_storage.delete(object_key)
        return True
    except Exception:
        return False
