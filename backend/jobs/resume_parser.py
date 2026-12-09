import io
import os
import logging

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_obj) -> str:
    """Extract text from PDF using pdfplumber."""
    try:
        import pdfplumber

        text_parts = []
        # Support both file object and bytes
        if isinstance(file_obj, (bytes, bytearray)):
            file_stream = io.BytesIO(file_obj)
        else:
            # Ensure seek to 0 if file object
            if hasattr(file_obj, "seek"):
                file_obj.seek(0)
            file_stream = file_obj

        with pdfplumber.open(file_stream) as pdf:
            for page_num, page in enumerate(pdf.pages, start=1):
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text.strip())

        extracted = "\n\n".join(text_parts).strip()
        logger.info("Extracted %d characters from PDF", len(extracted))
        return extracted
    except Exception as e:
        logger.error("Error extracting text from PDF with pdfplumber: %s", e)
        return ""


def extract_text_from_docx(file_obj) -> str:
    """Extract text from Word document (.docx) using python-docx."""
    try:
        import docx

        if isinstance(file_obj, (bytes, bytearray)):
            file_stream = io.BytesIO(file_obj)
        else:
            if hasattr(file_obj, "seek"):
                file_obj.seek(0)
            file_stream = file_obj

        doc = docx.Document(file_stream)
        text_parts = []

        # Extract paragraphs
        for para in doc.paragraphs:
            if para.text and para.text.strip():
                text_parts.append(para.text.strip())

        # Extract tables if any
        for table in doc.tables:
            for row in table.rows:
                row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_text:
                    text_parts.append(" | ".join(row_text))

        extracted = "\n".join(text_parts).strip()
        logger.info("Extracted %d characters from DOCX", len(extracted))
        return extracted
    except Exception as e:
        logger.error("Error extracting text from DOCX with python-docx: %s", e)
        return ""


def extract_resume_text(uploaded_file) -> str:
    """
    Main entry point to extract text from an uploaded resume file.
    Extracts text locally from PDF and Word documents. Images and scanned PDFs
    are passed to the configured multimodal analyzer for text recognition.
    """
    if not uploaded_file:
        return ""

    file_name = getattr(uploaded_file, "name", "")
    ext = os.path.splitext(file_name)[1].lower()
    if ext in {".jpg", ".jpeg", ".png", ".webp"}:
        return ""

    # Read bytes so we can pass clean BytesIO stream
    try:
        if hasattr(uploaded_file, "read"):
            uploaded_file.seek(0)
            file_bytes = uploaded_file.read()
            uploaded_file.seek(0)
        else:
            file_bytes = uploaded_file
    except Exception as e:
        logger.error("Failed to read uploaded file bytes: %s", e)
        return ""

    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext in [".docx", ".doc"]:
        return extract_text_from_docx(file_bytes)
    else:
        # Fallback attempt
        text = extract_text_from_pdf(file_bytes)
        if not text:
            text = extract_text_from_docx(file_bytes)
        return text
