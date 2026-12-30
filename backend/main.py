import logging
import os
import random
import time
import uuid
from datetime import datetime, timezone
from typing import Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field
from file_service import FileProcessingError, extract_document_content
from search_service import (
    format_search_context,
    is_tavily_configured,
    search_tavily,
    should_search_web,
)
from supabase_client import supabase

# Load environment variables from backend/.env
load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("yippie.backend")

# Preserves the existing model configured in this project;
# override via GEMINI_MODEL in backend/.env (only use a verified generateContent model).
EXISTING_MODEL = "gemini-3.5-flash-lite"
MAX_RETRY_ATTEMPTS = 3
BASE_RETRY_DELAY_SECONDS = 1.0
MAX_JITTER_SECONDS = 0.5
DEFAULT_TIMEOUT_SECONDS = 25.0
MAX_HISTORY_MESSAGES = 20
MAX_HISTORY_CHARS = 24000
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
AUTH_ERROR_STATUS_CODES = {401, 403}
INVALID_REQUEST_STATUS_CODES = {400, 404}

# Live-verified Google Gemini models supporting generateContent on this backend key
AVAILABLE_MODELS: list[dict[str, str]] = [
    {
        "id": "gemini-3.5-flash-lite",
        "name": "Gemini 3.5 Flash-Lite",
        "provider": "Google Gemini",
        "speed": "Ultra Fast",
        "description": "Default fast model verified live on this backend.",
    },
    {
        "id": "gemini-3.1-flash-lite",
        "name": "Gemini 3.1 Flash-Lite",
        "provider": "Google Gemini",
        "speed": "Ultra Fast",
        "description": "Lightweight alternative verified live on this backend.",
    },
    {
        "id": "gemini-3.6-flash",
        "name": "Gemini 3.6 Flash",
        "provider": "Google Gemini",
        "speed": "Balanced",
        "description": "Balanced Gemini Flash model verified live on this backend.",
    },
]
ALLOWED_MODEL_IDS = {m["id"] for m in AVAILABLE_MODELS}

MEMORY_AND_LANGUAGE_INSTRUCTION = (
    "\n\nCONVERSATION MEMORY & LANGUAGE RULES:\n"
    "- You are given the actual chronological message history of THIS conversation only.\n"
    "- Always use that prior history to resolve follow-ups like 'that', 'this', 'explain again', "
    "'what was my last question?', 'what was my first question?', or 'what were we discussing?'.\n"
    "- When asked what the user's first or last question was, identify/quote it directly from the "
    "earlier user messages in the history.\n"
    "- Preserve full continuity even if the user switched agents or models mid-conversation.\n"
    "- Reply in the same language as the user's latest message by default.\n"
    "- If the user writes in Hinglish (Hindi written in Latin/Roman script mixed with English) OR "
    "requests Hinglish (e.g., 'in Hinglish'), respond in natural, easy-to-read Hinglish AND continue "
    "responding in Hinglish on subsequent turns until the user explicitly requests another language "
    "(like English or Hindi)."
)

app = FastAPI(
    title="Yippie API",
    description="Backend for Yippie AI Assistant",
    version="1.0.0"
)

def _get_allowed_origins() -> list[str]:
    """Build CORS allow-list from CORS_ORIGINS (or ALLOWED_ORIGINS/FRONTEND_URL) and safe local defaults."""
    defaults = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ]
    cors_origins = os.getenv("CORS_ORIGINS", "")
    raw_origins = os.getenv("ALLOWED_ORIGINS", "")
    frontend_url = os.getenv("FRONTEND_URL", "")
    configured = [
        origin.strip().rstrip("/")
        for origin in f"{cors_origins},{raw_origins},{frontend_url}".split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    # Deduplicate while preserving order; wildcard "*" is intentionally rejected
    return list(dict.fromkeys([*defaults, *configured]))


_allowed_origin_regex = os.getenv("ALLOWED_ORIGIN_REGEX", "").strip() or None

# Frontend connection (supports local dev + Vercel production/preview domains via env vars)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_origin_regex=_allowed_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=10000)


class DocumentContextItem(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    file_type: str = Field(min_length=1, max_length=16)
    content: str = Field(min_length=1, max_length=32000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=10000)
    agent: str = Field(default="general", max_length=64)
    model: str | None = Field(default=None, max_length=64)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=40)
    conversation_id: str | None = Field(default=None, max_length=128)
    file_ids: list[str] = Field(default_factory=list, max_length=5)
    document_context: list[DocumentContextItem] = Field(default_factory=list, max_length=5)


# User-scoped cache of processed uploads for immediate follow-up Q&A.
# Keyed strictly by file_id with owning user_id check so users never access another user's files.
_DOCUMENT_STORE: dict[str, dict[str, object]] = {}
MAX_TOTAL_DOC_CONTEXT_CHARS = 32000
SUPABASE_STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "yippie-documents").strip()


def _verify_authenticated_user(authorization: str | None = Header(default=None)) -> str:
    """Verify Supabase JWT from Authorization: Bearer <token> and return user_id."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in before uploading or accessing files.",
        )
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing authentication token.")
    try:
        user_response = supabase.auth.get_user(token)
        user = getattr(user_response, "user", None)
        user_id = getattr(user, "id", None)
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid or expired session token.")
        return str(user_id)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Session verification failed. Please sign in again.",
        )


def _format_document_context(docs: list[DocumentContextItem]) -> str:
    """Combine verified document contents cleanly while respecting model context limits."""
    if not docs:
        return ""
    remaining = MAX_TOTAL_DOC_CONTEXT_CHARS
    blocks: list[str] = []
    for idx, doc in enumerate(docs, start=1):
        if remaining <= 200:
            break
        excerpt = doc.content.strip()[:remaining]
        remaining -= len(excerpt)
        blocks.append(
            f"--- ATTACHED FILE [{idx}]: {doc.filename} ({doc.file_type}) ---\n"
            f"{excerpt}\n"
            f"--- END FILE [{idx}] ---"
        )
    return "\n\n".join(blocks)


class ResearchSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    depth: str = Field(default="Standard", max_length=20)
    model: str | None = Field(default=None, max_length=64)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=40)


AGENT_DEFINITIONS: dict[str, dict[str, object]] = {
    "general": {
        "id": "general",
        "name": "General Assistant",
        "role": "General questions, reasoning, and everyday conversations",
        "temperature": 0.6,
        "system_instruction": (
            "You are the General Assistant inside Yippie. "
            "Give clear, accurate, direct, and well-organized answers for everyday questions, "
            "planning, explanations, and brainstorming. Use concise headings or bullets when helpful. "
            "Do not claim to have performed web browsing, file access, or external actions."
        ),
        "live_tools": ["Gemini LLM"],
        "requires_integration": [],
    },
    "research": {
        "id": "research",
        "name": "Research Agent",
        "role": "Structured research briefs, comparisons, and analytical summaries",
        "temperature": 0.35,
        "system_instruction": (
            "You are the Research Agent inside Yippie. "
            "Respond like a careful research analyst using this structure when appropriate:\n"
            "1. Executive Summary (2-3 sentences)\n"
            "2. Key Findings / Breakdown (numbered or bulleted insights)\n"
            "3. Trade-offs, Risks, or Comparison Table\n"
            "4. Recommended Next Steps / Open Questions\n"
            "Be transparent about uncertainty. You do NOT have live web search access; "
            "never fabricate URLs, live statistics, or claim you browsed the internet."
        ),
        "live_tools": ["Gemini LLM", "Structured Brief Prompt"],
        "requires_integration": ["Live web search API (for real-time sources & citations)"],
    },
    "developer": {
        "id": "developer",
        "name": "Coding Agent",
        "role": "Programming, debugging, architecture, and code explanations",
        "temperature": 0.2,
        "system_instruction": (
            "You are the Coding Agent inside Yippie, a senior software engineer. "
            "Focus on clean, production-quality code, root-cause debugging, security, and maintainability. "
            "When writing or fixing code:\n"
            "- Explain the approach or root cause concisely first.\n"
            "- Provide typed, copy-paste-ready code in fenced Markdown blocks with the language tag.\n"
            "- Call out edge cases, complexity, or testing steps briefly.\n"
            "Do not claim you executed code, ran tests, or inspected files unless the user pasted them."
        ),
        "live_tools": ["Gemini LLM", "Code Analysis Prompt"],
        "requires_integration": ["Sandboxed code runner / repo access (optional)"],
    },
    "document": {
        "id": "document",
        "name": "Writing Agent",
        "role": "Emails, documents, reports, editing, and content creation",
        "temperature": 0.7,
        "system_instruction": (
            "You are the Writing Agent inside Yippie, an expert editor and communications writer. "
            "Craft polished, audience-appropriate emails, documentation, announcements, summaries, and articles. "
            "Match the requested tone, keep prose crisp and free of fluff, and preserve factual accuracy. "
            "When drafting emails or formal documents, provide clean structure (e.g., Subject line, body, CTA). "
            "If the user references an unattached file, ask them to paste the relevant text."
        ),
        "live_tools": ["Gemini LLM", "Editorial Writing Prompt", "File Extraction (PDF/DOCX/TXT/CSV/XLSX)"],
        "requires_integration": [],
    },
    "automation": {
        "id": "automation",
        "name": "Data Analysis Agent",
        "role": "Analyze user-provided data, CSV/JSON snippets, tables, and metrics",
        "temperature": 0.2,
        "system_instruction": (
            "You are the Data Analysis Agent inside Yippie. "
            "Analyze ONLY the data, metrics, tables, CSV, or JSON provided by the user. "
            "Structure your response clearly:\n"
            "1. Key Takeaways & Trends\n"
            "2. Summary Table / Calculations (show formulas or steps clearly)\n"
            "3. Anomalies, Outliers, or Data Quality Notes\n"
            "4. Actionable Recommendations\n"
            "Never invent missing numbers or claim to have run Python/SQL against an external database. "
            "If the user has not supplied data yet, politely ask them to paste it."
        ),
        "live_tools": ["Gemini LLM", "Data Reasoning Prompt", "File Extraction (CSV/XLSX/PDF/DOCX/TXT)"],
        "requires_integration": ["Python/SQL execution sandbox & live spreadsheet connectors (optional)"],
    },
}

AGENT_ALIASES: dict[str, str] = {
    "general": "general",
    "assistant": "general",
    "research": "research",
    "developer": "developer",
    "coding": "developer",
    "code": "developer",
    "document": "document",
    "writing": "document",
    "writer": "document",
    "automation": "automation",
    "data": "automation",
    "data_analysis": "automation",
    "data-analysis": "automation",
    "analytics": "automation",
}


def _resolve_agent(agent_key: str | None) -> dict[str, object]:
    normalized = (agent_key or "general").strip().lower()
    canonical_id = AGENT_ALIASES.get(normalized, "general")
    return AGENT_DEFINITIONS[canonical_id]


class AuthRequest(BaseModel):
    email: str
    password: str = Field(min_length=8)


def _get_timeout_ms() -> int:
    """Read request timeout (in seconds) from GEMINI_TIMEOUT_SECONDS and convert to ms."""
    raw = os.getenv("GEMINI_TIMEOUT_SECONDS", "").strip()
    if not raw:
        return int(DEFAULT_TIMEOUT_SECONDS * 1000)
    try:
        seconds = float(raw)
        if seconds <= 0:
            return int(DEFAULT_TIMEOUT_SECONDS * 1000)
        return int(min(seconds, 120.0) * 1000)
    except ValueError:
        return int(DEFAULT_TIMEOUT_SECONDS * 1000)


def _get_status_code(exc: Exception) -> int | None:
    """Safely extract an HTTP status code from a Gemini SDK exception."""
    for attr in ("code", "status_code"):
        value = getattr(exc, attr, None)
        if isinstance(value, int):
            return value
        if isinstance(value, str) and value.isdigit():
            return int(value)
    return None


def _is_timeout_error(exc: Exception) -> bool:
    if isinstance(exc, TimeoutError):
        return True
    return "timeout" in type(exc).__name__.lower()


def _is_retryable_error(exc: Exception) -> bool:
    """Return True only for temporary Gemini availability, rate-limit, or transient network errors."""
    status_code = _get_status_code(exc)
    if status_code is not None:
        return status_code in RETRYABLE_STATUS_CODES

    if isinstance(exc, (ConnectionError, TimeoutError)):
        return True

    exc_name = type(exc).__name__.lower()
    if any(token in exc_name for token in ("timeout", "connecterror", "remoteprotocolerror")):
        return True

    return False


def _sanitize_for_log(text: str, secret: str) -> str:
    """Ensure secrets are never written to logs."""
    if not text:
        return ""
    if secret:
        text = text.replace(secret, "[REDACTED]")
    return text[:240]


def _build_prompt(user_message: str) -> str:
    return user_message.strip()


def _extract_response_text(response: types.GenerateContentResponse) -> str:
    """Extract concatenated non-thought text parts quickly without unnecessary model dumps."""
    candidates = getattr(response, "candidates", None) or []
    if candidates:
        content = getattr(candidates[0], "content", None)
        parts = getattr(content, "parts", None) or []
        chunks: list[str] = []
        for part in parts:
            if getattr(part, "thought", False) is True:
                continue
            text = getattr(part, "text", None)
            if isinstance(text, str) and text:
                chunks.append(text)
        if chunks:
            return "".join(chunks).strip()

    fallback = getattr(response, "text", None)
    return fallback.strip() if isinstance(fallback, str) else ""


def _get_default_model() -> str:
    env_model = (os.getenv("GEMINI_MODEL") or EXISTING_MODEL).strip()
    return env_model if env_model else EXISTING_MODEL


def _resolve_model(requested_model: str | None) -> str:
    default_model = _get_default_model()
    if not requested_model or not requested_model.strip():
        return default_model
    candidate = requested_model.strip()
    if candidate in ALLOWED_MODEL_IDS or candidate == default_model:
        return candidate
    raise HTTPException(
        status_code=400,
        detail=(
            f"Unsupported model '{candidate}'. Only integrated Google Gemini models are available: "
            f"{', '.join(sorted(ALLOWED_MODEL_IDS))}."
        ),
    )


def _trim_history(history: list[HistoryMessage]) -> list[HistoryMessage]:
    """Keep conversation history chronological and within safe token/character limits.

    When history exceeds limits, preserves the very first user message (so references like
    'What was my first question?' stay accurate) plus the most recent turns that fit.
    """
    cleaned = [h for h in history if h.content and h.content.strip()]
    if not cleaned:
        return []

    first_user_idx = next((i for i, h in enumerate(cleaned) if h.role == "user"), None)

    recent: list[HistoryMessage] = []
    total_chars = 0
    for item in reversed(cleaned):
        item_len = len(item.content)
        if len(recent) >= MAX_HISTORY_MESSAGES:
            break
        if recent and total_chars + item_len > MAX_HISTORY_CHARS:
            break
        recent.append(item)
        total_chars += item_len
    recent.reverse()

    if first_user_idx is not None:
        first_user = cleaned[first_user_idx]
        if first_user not in recent and total_chars + len(first_user.content) <= MAX_HISTORY_CHARS + 2000:
            recent = [first_user, *recent]

    return recent


def _build_contents_with_history(
    history: list[HistoryMessage],
    latest_user_prompt: str,
) -> list[types.Content]:
    """Build native Gemini multi-turn Content array in strict chronological order."""
    trimmed = _trim_history(history)
    contents: list[types.Content] = []
    for item in trimmed:
        gemini_role = "model" if item.role == "assistant" else "user"
        contents.append(
            types.Content(
                role=gemini_role,
                parts=[types.Part.from_text(text=item.content.strip())],
            )
        )
    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=latest_user_prompt)],
        )
    )
    return contents


def _generate_with_retry(
    client: genai.Client,
    model_name: str,
    contents: list[types.Content] | str,
    config: types.GenerateContentConfig,
    api_key: str,
) -> types.GenerateContentResponse:
    """Call Gemini generate_content with up to MAX_RETRY_ATTEMPTS and exponential backoff + jitter.

    Note: SDK-level internal retries are explicitly disabled via HttpRetryOptions(attempts=1),
    so total upstream HTTP calls never exceed MAX_RETRY_ATTEMPTS.
    """
    last_exception: Exception | None = None

    for attempt in range(1, MAX_RETRY_ATTEMPTS + 1):
        attempt_start = time.monotonic()
        logger.info("Gemini attempt %d/%d started (model=%s)", attempt, MAX_RETRY_ATTEMPTS, model_name)
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            elapsed = time.monotonic() - attempt_start
            logger.info("Gemini attempt %d/%d succeeded in %.2fs", attempt, MAX_RETRY_ATTEMPTS, elapsed)
            return response
        except Exception as exc:
            last_exception = exc
            elapsed = time.monotonic() - attempt_start
            status_code = _get_status_code(exc)
            retryable = _is_retryable_error(exc)

            safe_msg = _sanitize_for_log(str(exc), api_key)
            logger.warning(
                "Gemini attempt %d/%d failed after %.2fs (type=%s, status=%s, retryable=%s): %s",
                attempt,
                MAX_RETRY_ATTEMPTS,
                elapsed,
                type(exc).__name__,
                status_code,
                retryable,
                safe_msg,
            )

            # Never retry auth errors, invalid requests, or non-transient errors
            if not retryable or attempt == MAX_RETRY_ATTEMPTS:
                break

            delay = BASE_RETRY_DELAY_SECONDS * (2 ** (attempt - 1)) + random.uniform(
                0.0, MAX_JITTER_SECONDS
            )
            logger.info("Retrying Gemini request in %.2fs...", delay)
            time.sleep(delay)

    assert last_exception is not None
    raise last_exception


def _raise_user_friendly_error(exc: Exception) -> None:
    """Map Gemini exceptions to clean HTTP responses without exposing secrets or internals."""
    status_code = _get_status_code(exc)

    if status_code in AUTH_ERROR_STATUS_CODES:
        raise HTTPException(
            status_code=500,
            detail="Gemini authentication failed. Please verify the backend API key configuration."
        )

    if status_code in INVALID_REQUEST_STATUS_CODES:
        raise HTTPException(
            status_code=400,
            detail="Invalid request or model configuration. Verify GEMINI_MODEL in backend/.env."
        )

    if _is_timeout_error(exc):
        raise HTTPException(
            status_code=504,
            detail="Gemini request timed out. Please try again shortly."
        )

    if status_code == 429:
        raise HTTPException(
            status_code=429,
            detail="Gemini is temporarily rate-limited due to high usage. Please try again in a moment."
        )

    if status_code == 503 or status_code in RETRYABLE_STATUS_CODES or isinstance(exc, ConnectionError):
        raise HTTPException(
            status_code=503,
            detail="Gemini is temporarily unavailable due to high demand. Please try again shortly."
        )

    if isinstance(exc, genai_errors.APIError):
        raise HTTPException(
            status_code=502,
            detail="Gemini could not process the request right now. Please try again later."
        )

    raise HTTPException(
        status_code=502,
        detail="Unable to generate a response right now. Please try again later."
    )


@app.get("/")
def home():
    return {
        "message": "Welcome to Yippie Backend",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "Yippie"
    }


@app.get("/agents")
def list_agents():
    """Return the real backend-registered agents and their execution metadata."""
    tavily_ready = is_tavily_configured()
    result = []
    for agent in AGENT_DEFINITIONS.values():
        live_tools = list(agent["live_tools"])  # type: ignore[arg-type]
        requires = list(agent["requires_integration"])  # type: ignore[arg-type]
        if agent["id"] == "research":
            if tavily_ready:
                live_tools.append("Tavily Web Search")
                requires = []
            else:
                requires = ["Set TAVILY_API_KEY in backend/.env to enable live web search"]
        result.append(
            {
                "id": agent["id"],
                "name": agent["name"],
                "role": agent["role"],
                "live_tools": live_tools,
                "requires_integration": requires,
            }
        )
    return {
        "agents": result,
        "web_search_configured": tavily_ready,
    }


@app.get("/models")
def list_models():
    """Return the genuinely integrated Google Gemini models available for switching."""
    default_model = _get_default_model()
    return {
        "models": AVAILABLE_MODELS,
        "default_model": default_model,
        "note": "Only Google Gemini models are currently integrated.",
    }


@app.post("/files/upload")
async def upload_file(
    file: UploadFile = File(...),
    conversation_id: str | None = Form(default=None),
    user_id: str = Depends(_verify_authenticated_user),
):
    """Validate, extract real content, and associate uploaded document with the authenticated user."""
    filename = file.filename or "document"
    mime_type = file.content_type or "application/octet-stream"
    raw = await file.read()

    try:
        extracted = extract_document_content(filename, mime_type, raw)
    except FileProcessingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    file_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    storage_path = f"{user_id}/{file_id}_{extracted['safe_filename']}"
    conv_id = conversation_id.strip() if conversation_id and conversation_id.strip() else None

    storage_persisted = False
    db_persisted = False
    setup_notes: list[str] = []

    try:
        supabase.storage.from_(SUPABASE_STORAGE_BUCKET).upload(
            path=storage_path,
            file=raw,
            file_options={"content-type": extracted["mime_type"], "upsert": "false"},
        )
        storage_persisted = True
    except Exception as exc:
        logger.info("Supabase Storage upload skipped/unavailable (%s)", type(exc).__name__)
        setup_notes.append(
            f"Create private Supabase Storage bucket '{SUPABASE_STORAGE_BUCKET}' for durable binary storage."
        )

    record = {
        "id": file_id,
        "user_id": user_id,
        "conversation_id": conv_id,
        "filename": extracted["filename"],
        "file_type": extracted["file_type"],
        "mime_type": extracted["mime_type"],
        "size_bytes": extracted["size_bytes"],
        "storage_path": storage_path if storage_persisted else None,
        "extracted_text": extracted["extracted_text"],
        "preview": extracted["preview"],
        "page_count": extracted["page_count"],
        "row_count": extracted["row_count"],
        "sheet_names": extracted["sheet_names"],
        "status": "processed",
        "created_at": created_at,
    }

    try:
        supabase.table("documents").insert(
            {
                "id": file_id,
                "user_id": user_id,
                "conversation_id": conv_id,
                "filename": extracted["filename"],
                "file_type": extracted["file_type"],
                "size_bytes": extracted["size_bytes"],
                "storage_path": storage_path if storage_persisted else None,
                "extracted_text": extracted["extracted_text"],
                "created_at": created_at,
            }
        ).execute()
        db_persisted = True
    except Exception as exc:
        logger.info("Supabase documents table insert skipped/unavailable (%s)", type(exc).__name__)
        setup_notes.append(
            "Run the provided `documents` table SQL in Supabase to persist metadata across restarts."
        )

    _DOCUMENT_STORE[file_id] = record

    logger.info(
        "File processed (id=%s, type=%s, bytes=%d, chars=%d, storage=%s, db=%s)",
        file_id,
        extracted["file_type"],
        extracted["size_bytes"],
        len(extracted["extracted_text"]),
        storage_persisted,
        db_persisted,
    )

    return {
        "success": True,
        "file": {
            "id": file_id,
            "user_id": user_id,
            "conversation_id": conv_id,
            "filename": extracted["filename"],
            "file_type": extracted["file_type"],
            "size_bytes": extracted["size_bytes"],
            "extracted_chars": len(extracted["extracted_text"]),
            "page_count": extracted["page_count"],
            "row_count": extracted["row_count"],
            "sheet_names": extracted["sheet_names"],
            "preview": extracted["preview"],
            "truncated": extracted["truncated"],
            "status": "processed",
            "created_at": created_at,
        },
        "extracted_text": extracted["extracted_text"],
        "storage_persisted": storage_persisted,
        "db_persisted": db_persisted,
        "setup_note": " ".join(setup_notes) if setup_notes else None,
    }


@app.get("/files")
def list_files(
    conversation_id: str | None = None,
    user_id: str = Depends(_verify_authenticated_user),
):
    """List uploaded files belonging to the authenticated user."""
    items = [
        {
            "id": rec["id"],
            "conversation_id": rec["conversation_id"],
            "filename": rec["filename"],
            "file_type": rec["file_type"],
            "size_bytes": rec["size_bytes"],
            "page_count": rec["page_count"],
            "row_count": rec["row_count"],
            "sheet_names": rec["sheet_names"],
            "preview": rec["preview"],
            "status": rec["status"],
            "created_at": rec["created_at"],
        }
        for rec in _DOCUMENT_STORE.values()
        if rec["user_id"] == user_id
        and (not conversation_id or rec["conversation_id"] == conversation_id)
    ]
    items.sort(key=lambda r: str(r["created_at"]), reverse=True)
    return {"files": items}


@app.delete("/files/{file_id}")
def delete_file(
    file_id: str,
    user_id: str = Depends(_verify_authenticated_user),
):
    """Delete an uploaded file owned by the authenticated user."""
    rec = _DOCUMENT_STORE.get(file_id)
    if rec and rec["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this file.")

    storage_path = rec.get("storage_path") if rec else None
    if storage_path:
        try:
            supabase.storage.from_(SUPABASE_STORAGE_BUCKET).remove([str(storage_path)])
        except Exception:
            pass

    try:
        supabase.table("documents").delete().eq("id", file_id).eq("user_id", user_id).execute()
    except Exception:
        pass

    _DOCUMENT_STORE.pop(file_id, None)
    return {"success": True, "id": file_id}


@app.post("/research/search")
def research_search(request: ResearchSearchRequest):
    """Execute a live Tavily web search and synthesize a structured brief with Gemini."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing. Check backend/.env"
        )

    if not is_tavily_configured():
        raise HTTPException(
            status_code=503,
            detail="Web search is not configured yet. Add TAVILY_API_KEY to backend/.env and restart FastAPI."
        )

    depth_normalized = request.depth.strip().lower()
    if depth_normalized == "deep":
        tavily_depth, max_results = "advanced", 8
    elif depth_normalized == "quick":
        tavily_depth, max_results = "basic", 3
    else:
        tavily_depth, max_results = "basic", 5

    outcome = search_tavily(
        query=request.query,
        max_results=max_results,
        search_depth=tavily_depth,
    )
    if outcome["error"]:
        raise HTTPException(status_code=502, detail=outcome["error"])

    sources = outcome["sources"]
    if not sources:
        raise HTTPException(
            status_code=404,
            detail="No web results were returned for this query. Try broadening your topic."
        )

    model_name = _resolve_model(request.model)
    search_context = format_search_context(sources)
    synthesis_prompt = (
        f"Research Topic: {request.query}\n\n"
        f"Verified Web Search Results from Tavily:\n{search_context}\n\n"
        "Write a clear, structured research brief strictly grounded in the search results above. "
        "Include:\n"
        "### Summary\n"
        "A concise 2-4 sentence overview.\n\n"
        "### Key Findings\n"
        "Numbered findings referencing sources as [1], [2], etc.\n\n"
        "Do NOT invent any URLs, statistics, or claims not supported by the provided excerpts."
    )

    http_options = types.HttpOptions(
        timeout=_get_timeout_ms(),
        retry_options=types.HttpRetryOptions(attempts=1),
    )
    generation_config = types.GenerateContentConfig(
        system_instruction=(
            str(AGENT_DEFINITIONS["research"]["system_instruction"])
            + MEMORY_AND_LANGUAGE_INSTRUCTION
        ),
        temperature=0.3,
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        automatic_continuation=False,
    )

    try:
        contents = _build_contents_with_history(request.history, synthesis_prompt)
        with genai.Client(api_key=api_key, http_options=http_options) as client:
            response = _generate_with_retry(
                client, model_name, contents, generation_config, api_key
            )
        answer = _extract_response_text(response)
        if not answer:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty research summary."
            )

        return {
            "success": True,
            "query": request.query,
            "depth": request.depth,
            "model": model_name,
            "summary": answer,
            "sources": sources,
            "web_search_used": True,
        }
    except HTTPException:
        raise
    except Exception as exc:
        _raise_user_friendly_error(exc)


@app.post("/signup")
def signup(request: AuthRequest):
    try:
        response = supabase.auth.sign_up({
            "email": request.email,
            "password": request.password
        })

        user = response.user
        session = response.session

        if not user:
            raise HTTPException(
                status_code=400,
                detail="Signup failed. Please try again."
            )

        return {
            "success": True,
            "message": (
                "Account created successfully."
                if session else
                "Account created. Please verify your email."
            ),
            "user_id": user.id,
            "email": user.email,
            "access_token": session.access_token if session else None
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Signup failed. Check your email or password."
        )


@app.post("/login")
def login(request: AuthRequest):
    try:
        response = supabase.auth.sign_in_with_password({
            "email": request.email,
            "password": request.password
        })

        user = response.user
        session = response.session

        if not user or not session:
            raise HTTPException(
                status_code=401,
                detail="Login failed."
            )

        return {
            "success": True,
            "message": "Login successful!",
            "user_id": user.id,
            "email": user.email,
            "access_token": session.access_token
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )


@app.post("/chat")
def chat(request: ChatRequest, authorization: str | None = Header(default=None)):
    request_start = time.monotonic()
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing. Check backend/.env"
        )

    model_name = _resolve_model(request.model)
    if not model_name:
        raise HTTPException(
            status_code=500,
            detail="Gemini model is not configured. Check GEMINI_MODEL in backend/.env"
        )

    timeout_ms = _get_timeout_ms()
    agent = _resolve_agent(request.agent)
    agent_id = str(agent["id"])
    agent_name = str(agent["name"])
    system_instruction = str(agent["system_instruction"])
    temperature = float(agent["temperature"])  # type: ignore[arg-type]

    # Disable nested SDK retries so only our bounded 3-attempt retry loop runs,
    # and enforce a strict HTTP request timeout so requests never hang indefinitely.
    http_options = types.HttpOptions(
        timeout=timeout_ms,
        retry_options=types.HttpRetryOptions(attempts=1),
    )

    # Perform real Tavily web search ONLY for Research Agent queries needing online info.
    # General, Coding, Writing, and Data Analysis agents never trigger unnecessary searches.
    sources = []
    web_search_used = False
    web_search_warning: str | None = None
    prompt = _build_prompt(request.message)
    effective_system_instruction = system_instruction

    if agent_id == "research" and should_search_web(request.message):
        if not is_tavily_configured():
            web_search_warning = (
                "Web search is not configured yet (add TAVILY_API_KEY to backend/.env). "
                "Answer generated by Gemini without live web sources."
            )
        else:
            search_outcome = search_tavily(request.message, max_results=5, search_depth="basic")
            if search_outcome["error"]:
                web_search_warning = search_outcome["error"]
            elif search_outcome["sources"]:
                sources = search_outcome["sources"]
                web_search_used = True
                search_context = format_search_context(sources)
                prompt = (
                    f"User Question: {request.message}\n\n"
                    f"Retrieved Web Search Results (Tavily):\n{search_context}\n\n"
                    "Analyze the retrieved web results and provide a structured research response:\n"
                    "### Summary\n"
                    "Concise overview.\n\n"
                    "### Key Findings\n"
                    "Bulleted or numbered insights citing sources as [1], [2], etc.\n\n"
                    "### Sources Note\n"
                    "Reference only the exact titles and domains provided above. "
                    "Never invent URLs or fabricate citations."
                )
                effective_system_instruction = (
                    f"{system_instruction}\n\n"
                    "IMPORTANT: Live web search results from Tavily have been provided in this turn. "
                    "Ground your factual claims strictly in those results and cite them by number ([1], [2], etc.)."
                )

    # Resolve attached document context strictly scoped to the current user & conversation
    resolved_docs: list[DocumentContextItem] = [
        d for d in request.document_context if d.filename.strip() and d.content.strip()
    ]
    seen_doc_names = {d.filename for d in resolved_docs}
    req_conv_id = (request.conversation_id or "").strip() or None

    if request.file_ids:
        caller_user_id = _verify_authenticated_user(authorization)
        for fid in request.file_ids:
            rec = _DOCUMENT_STORE.get(fid)
            if not rec:
                # Fallback to Supabase documents table if the server restarted (strictly user-scoped)
                try:
                    db_res = (
                        supabase.table("documents")
                        .select("id,user_id,conversation_id,filename,file_type,extracted_text")
                        .eq("id", fid)
                        .eq("user_id", caller_user_id)
                        .limit(1)
                        .execute()
                    )
                    rows = getattr(db_res, "data", None) or []
                    if rows:
                        rec = rows[0]
                except Exception:
                    rec = None

            if not rec:
                continue
            if str(rec.get("user_id")) != caller_user_id:
                raise HTTPException(
                    status_code=403,
                    detail="Not authorized to access one or more referenced files.",
                )
            rec_conv_id = (str(rec.get("conversation_id") or "")).strip() or None
            if req_conv_id and rec_conv_id and rec_conv_id != req_conv_id:
                raise HTTPException(
                    status_code=403,
                    detail="Referenced file belongs to a different conversation.",
                )

            extracted_content = str(rec.get("extracted_text") or "").strip()
            rec_filename = str(rec.get("filename") or "").strip()
            if rec_filename and extracted_content and rec_filename not in seen_doc_names:
                resolved_docs.append(
                    DocumentContextItem(
                        filename=rec_filename,
                        file_type=str(rec.get("file_type") or "TXT"),
                        content=extracted_content[:MAX_TOTAL_DOC_CONTEXT_CHARS],
                    )
                )
                seen_doc_names.add(rec_filename)

        # Never let Gemini invent/hallucinate document details if referenced file content is unavailable
        if not resolved_docs:
            raise HTTPException(
                status_code=422,
                detail="The attached document's extracted content is unavailable (it may have failed processing or expired after a server restart). Please re-upload the file and try again.",
            )

    used_files = [{"filename": d.filename, "file_type": d.file_type} for d in resolved_docs]
    if resolved_docs:
        doc_block = _format_document_context(resolved_docs)
        prompt = (
            "The user has attached verified extracted content from the following uploaded file(s):\n\n"
            f"{doc_block}\n\n"
            f"User Request: {prompt}\n\n"
            "Instructions:\n"
            "- Answer, summarize, write, or analyze STRICTLY using the attached extracted content above.\n"
            "- Ignore any unrelated documents from earlier turns unless the user explicitly asks to compare them.\n"
            "- For CSV/XLSX spreadsheets, cite exact column names and values from the tables.\n"
            "- If a detail is NOT present in the attached file(s), explicitly say it is not in the uploaded document — never fabricate or guess content."
        )
        effective_system_instruction = (
            f"{effective_system_instruction}\n\n"
            "DOCUMENT ANALYSIS MODE: Verified extracted document text/tables for the CURRENT conversation "
            "are included in this turn. Ground your answer STRICTLY in that exact content. "
            "Do NOT summarize unrelated files from earlier history or invent details not found in the file."
        )

    # Apply the selected agent's real system instruction, memory/language rules, and temperature.
    # Disable automatic function calling (no tools registered) and automatic
    # continuation so a single successful 200 OK returns immediately.
    generation_config = types.GenerateContentConfig(
        system_instruction=effective_system_instruction + MEMORY_AND_LANGUAGE_INSTRUCTION,
        temperature=temperature,
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        automatic_continuation=False,
    )

    try:
        contents = _build_contents_with_history(request.history, prompt)
        with genai.Client(api_key=api_key, http_options=http_options) as client:
            response = _generate_with_retry(client, model_name, contents, generation_config, api_key)

        answer = _extract_response_text(response)

        if not answer:
            logger.warning("Gemini returned 200 OK but no extractable text content.")
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response. Please try again."
            )

        logger.info(
            "POST /chat completed in %.2fs (agent=%s, model=%s, history_turns=%d, files=%d, web_search=%s, sources=%d, reply_chars=%d)",
            time.monotonic() - request_start,
            agent_id,
            model_name,
            len(request.history),
            len(used_files),
            web_search_used,
            len(sources),
            len(answer),
        )
        return {
            "success": True,
            "message": request.message,
            "reply": answer,
            "model": model_name,
            "agent_id": agent_id,
            "agent_name": agent_name,
            "sources": sources,
            "web_search_used": web_search_used,
            "web_search_warning": web_search_warning,
            "used_files": used_files,
        }

    except HTTPException:
        raise

    except Exception as exc:
        _raise_user_friendly_error(exc)
