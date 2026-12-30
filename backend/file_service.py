import csv
import io
import logging
import re
from pathlib import Path
from typing import Any, TypedDict

logger = logging.getLogger("nexora.files")

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_EXTRACTED_CHARS = 32000
MAX_PREVIEW_CHARS = 800
MAX_SPREADSHEET_ROWS_PER_SHEET = 200
MAX_SPREADSHEET_COLS = 30

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".csv", ".xlsx"}


class ExtractedDocument(TypedDict):
    filename: str
    safe_filename: str
    file_type: str
    mime_type: str
    size_bytes: int
    extracted_text: str
    preview: str
    page_count: int | None
    row_count: int | None
    sheet_names: list[str]
    truncated: bool


class FileProcessingError(Exception):
    """Raised when a file fails validation or cannot be parsed."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def sanitize_filename(name: str) -> str:
    base = Path(name or "upload").name
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "_", base).strip("._")
    return cleaned[:120] or "document"


def get_extension(filename: str) -> str:
    return Path(filename or "").suffix.lower()


def validate_file_metadata(filename: str, size_bytes: int) -> str:
    ext = get_extension(filename)
    if ext not in ALLOWED_EXTENSIONS:
        allowed_list = ", ".join(sorted(e.lstrip(".").upper() for e in ALLOWED_EXTENSIONS))
        raise FileProcessingError(
            f"Unsupported file type '{ext or 'unknown'}'. Supported formats: {allowed_list}.",
            status_code=400,
        )
    if size_bytes <= 0:
        raise FileProcessingError("Uploaded file is empty.", status_code=400)
    if size_bytes > MAX_FILE_SIZE_BYTES:
        mb = MAX_FILE_SIZE_BYTES // (1024 * 1024)
        raise FileProcessingError(
            f"File exceeds the maximum allowed size of {mb} MB.",
            status_code=413,
        )
    return ext


def _rows_to_markdown_table(rows: list[list[Any]]) -> str:
    if not rows:
        return ""
    max_cols = min(MAX_SPREADSHEET_COLS, max(len(r) for r in rows))
    if max_cols == 0:
        return ""

    def fmt_cell(val: Any) -> str:
        if val is None:
            return ""
        text = str(val).replace("\r", " ").replace("\n", " ").replace("|", "\\|").strip()
        return text[:120]

    normalized = [
        [fmt_cell(r[c]) if c < len(r) else "" for c in range(max_cols)]
        for r in rows
    ]
    header = "| " + " | ".join(normalized[0]) + " |"
    separator = "| " + " | ".join(["---"] * max_cols) + " |"
    body_lines = ["| " + " | ".join(r) + " |" for r in normalized[1:]]
    return "\n".join([header, separator, *body_lines])


def _extract_pdf(raw: bytes) -> tuple[str, int]:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(raw))
    if reader.is_encrypted:
        raise FileProcessingError(
            "This PDF is password-protected/encrypted and cannot be read.",
            status_code=422,
        )
    pages = reader.pages
    page_count = len(pages)
    chunks: list[str] = []
    for idx, page in enumerate(pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            chunks.append(f"[Page {idx}]\n{text}")
    combined = "\n\n".join(chunks).strip()
    if not combined:
        raise FileProcessingError(
            "No extractable text was found in this PDF. It may be scanned/image-only (OCR is not enabled).",
            status_code=422,
        )
    return combined, page_count


def _extract_docx(raw: bytes) -> tuple[str, int]:
    from docx import Document

    doc = Document(io.BytesIO(raw))
    parts: list[str] = []

    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            parts.append(text)

    for table_idx, table in enumerate(doc.tables, start=1):
        rows = [[cell.text.strip() for cell in row.cells] for row in table.rows]
        if rows:
            parts.append(f"\n[Table {table_idx}]\n" + _rows_to_markdown_table(rows))

    combined = "\n\n".join(parts).strip()
    if not combined:
        raise FileProcessingError(
            "No readable text or tables were found in this DOCX file.",
            status_code=422,
        )
    return combined, max(1, len(doc.paragraphs))


def _extract_txt(raw: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = raw.decode(encoding).strip()
            if text:
                return text
        except UnicodeDecodeError:
            continue
    raise FileProcessingError(
        "Unable to decode this text file. Please upload a valid UTF-8 TXT file.",
        status_code=422,
    )


def _extract_csv(raw: bytes) -> tuple[str, int]:
    text = _extract_txt(raw)
    reader = csv.reader(io.StringIO(text))
    all_rows = [row for row in reader if any(cell.strip() for cell in row)]
    if not all_rows:
        raise FileProcessingError("This CSV file contains no data rows.", status_code=422)

    row_count = len(all_rows) - 1 if len(all_rows) > 1 else len(all_rows)
    sample = all_rows[:MAX_SPREADSHEET_ROWS_PER_SHEET + 1]
    headers = ", ".join(h.strip() for h in sample[0][:MAX_SPREADSHEET_COLS])
    table_md = _rows_to_markdown_table(sample)

    summary = (
        f"CSV Summary: {row_count} data row(s), {len(sample[0])} column(s).\n"
        f"Columns: {headers}\n\n"
        f"{table_md}"
    )
    if len(all_rows) > len(sample):
        summary += f"\n\n*(Showing first {MAX_SPREADSHEET_ROWS_PER_SHEET} data rows of {row_count}.)*"
    return summary, row_count


def _extract_xlsx(raw: bytes) -> tuple[str, int, list[str]]:
    from openpyxl import load_workbook

    wb = load_workbook(io.BytesIO(raw), data_only=True, read_only=True)
    sheet_names = list(wb.sheetnames)
    if not sheet_names:
        raise FileProcessingError("This Excel workbook contains no worksheets.", status_code=422)

    total_rows = 0
    sections: list[str] = []

    try:
        for name in sheet_names:
            ws = wb[name]
            rows: list[list[Any]] = []
            sheet_total = 0
            for row in ws.iter_rows(values_only=True):
                if not any(cell is not None and str(cell).strip() != "" for cell in row):
                    continue
                sheet_total += 1
                if len(rows) < MAX_SPREADSHEET_ROWS_PER_SHEET + 1:
                    rows.append(list(row))
            if not rows:
                continue
            data_rows = max(0, sheet_total - 1) if sheet_total > 1 else sheet_total
            total_rows += data_rows
            headers = ", ".join(str(c).strip() for c in rows[0][:MAX_SPREADSHEET_COLS] if c is not None)
            block = (
                f"### Sheet: {name} ({data_rows} data row(s), {len(rows[0])} column(s))\n"
                f"Columns: {headers}\n\n"
                f"{_rows_to_markdown_table(rows)}"
            )
            if sheet_total > len(rows):
                block += f"\n\n*(Showing first {MAX_SPREADSHEET_ROWS_PER_SHEET} data rows of {data_rows}.)*"
            sections.append(block)
    finally:
        wb.close()

    if not sections:
        raise FileProcessingError("No non-empty cells were found in this Excel workbook.", status_code=422)

    return "\n\n".join(sections), total_rows, sheet_names


def extract_document_content(
    filename: str,
    mime_type: str,
    raw: bytes,
) -> ExtractedDocument:
    """Validate and extract real text / structured tables from PDF, DOCX, TXT, CSV, or XLSX."""
    ext = validate_file_metadata(filename, len(raw))
    safe_name = sanitize_filename(filename)

    page_count: int | None = None
    row_count: int | None = None
    sheet_names: list[str] = []

    try:
        if ext == ".pdf":
            text, page_count = _extract_pdf(raw)
            file_type = "PDF"
        elif ext == ".docx":
            text, _ = _extract_docx(raw)
            file_type = "DOCX"
        elif ext == ".txt":
            text = _extract_txt(raw)
            file_type = "TXT"
        elif ext == ".csv":
            text, row_count = _extract_csv(raw)
            file_type = "CSV"
        elif ext == ".xlsx":
            text, row_count, sheet_names = _extract_xlsx(raw)
            file_type = "XLSX"
        else:
            raise FileProcessingError(f"Unsupported file type: {ext}", status_code=400)
    except FileProcessingError:
        raise
    except Exception as exc:
        logger.warning("Failed parsing %s (%s): %s", safe_name, type(exc).__name__, str(exc)[:200])
        raise FileProcessingError(
            f"Could not parse '{filename}'. The file may be corrupted or in an unsupported format.",
            status_code=422,
        )

    truncated = len(text) > MAX_EXTRACTED_CHARS
    final_text = text[:MAX_EXTRACTED_CHARS] if truncated else text
    if truncated:
        final_text += "\n\n[Note: Content truncated to fit model context limits.]"

    preview = final_text[:MAX_PREVIEW_CHARS] + ("…" if len(final_text) > MAX_PREVIEW_CHARS else "")

    return {
        "filename": filename,
        "safe_filename": safe_name,
        "file_type": file_type,
        "mime_type": mime_type or "application/octet-stream",
        "size_bytes": len(raw),
        "extracted_text": final_text,
        "preview": preview,
        "page_count": page_count,
        "row_count": row_count,
        "sheet_names": sheet_names,
        "truncated": truncated,
    }
