import logging
import os
import re
from typing import TypedDict
from urllib.parse import urlparse

import httpx

logger = logging.getLogger("nexora.search")

TAVILY_API_URL = "https://api.tavily.com/search"
DEFAULT_SEARCH_TIMEOUT_SECONDS = 12.0

_WEB_SEARCH_KEYWORDS = (
    "latest",
    "recent",
    "today",
    "yesterday",
    "current",
    "currently",
    "news",
    "price",
    "pricing",
    "stock",
    "weather",
    "score",
    "winner",
    "who won",
    "release",
    "released",
    "update",
    "updates",
    "announcement",
    "research",
    "sources",
    "citations",
    "compare",
    "comparison",
    "vs",
    "benchmark",
    "statistics",
    "stats",
    "market",
    "trend",
    "trends",
    "best ",
    "top ",
    "report",
    "what happened",
    "find online",
    "search",
    "web",
)

_YEAR_PATTERN = re.compile(r"\b(202[4-9]|203[0-5])\b")


class SearchSource(TypedDict):
    title: str
    url: str
    domain: str
    snippet: str


class SearchOutcome(TypedDict):
    sources: list[SearchSource]
    search_performed: bool
    error: str | None


def _get_tavily_api_key() -> str:
    return (os.getenv("TAVILY_API_KEY") or "").strip()


def is_tavily_configured() -> bool:
    return bool(_get_tavily_api_key())


def extract_domain(url: str) -> str:
    try:
        host = urlparse(url).netloc.lower()
        return host[4:] if host.startswith("www.") else host
    except Exception:
        return ""


def _is_valid_http_url(url: str) -> bool:
    if not url:
        return False
    parsed = urlparse(url)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def _sanitize_error(message: str, secret: str) -> str:
    if secret:
        message = message.replace(secret, "[REDACTED]")
    return message[:240]


def should_search_web(query: str) -> bool:
    """Determine whether a Research Agent query should trigger a live Tavily search."""
    lower = query.strip().lower()
    if not lower:
        return False
    if _YEAR_PATTERN.search(lower):
        return True
    return any(keyword in lower for keyword in _WEB_SEARCH_KEYWORDS)


def search_tavily(
    query: str,
    max_results: int = 5,
    search_depth: str = "basic",
    timeout_seconds: float = DEFAULT_SEARCH_TIMEOUT_SECONDS,
) -> SearchOutcome:
    """Execute a real web search via Tavily Search API.

    Never invents URLs or returns mock sources when the key is missing or the API fails.
    """
    api_key = _get_tavily_api_key()
    if not api_key:
        return {
            "sources": [],
            "search_performed": False,
            "error": "Web search is not configured. Add TAVILY_API_KEY to backend/.env.",
        }

    cleaned_query = query.strip()
    if not cleaned_query:
        return {
            "sources": [],
            "search_performed": False,
            "error": "Search query cannot be empty.",
        }

    depth = "advanced" if search_depth == "advanced" else "basic"
    bounded_results = max(1, min(int(max_results), 8))

    payload = {
        "api_key": api_key,
        "query": cleaned_query,
        "search_depth": depth,
        "max_results": bounded_results,
        "include_answer": False,
        "include_raw_content": False,
    }

    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            response = client.post(TAVILY_API_URL, json=payload)

        if response.status_code in (401, 403):
            logger.warning("Tavily authentication failed (status=%s)", response.status_code)
            return {
                "sources": [],
                "search_performed": False,
                "error": "Tavily API authentication failed. Verify TAVILY_API_KEY in backend/.env.",
            }

        if response.status_code == 429:
            logger.warning("Tavily rate limit exceeded (status=429)")
            return {
                "sources": [],
                "search_performed": False,
                "error": "Web search rate limit reached. Please try again in a moment.",
            }

        if response.status_code >= 400:
            logger.warning("Tavily search failed (status=%s)", response.status_code)
            return {
                "sources": [],
                "search_performed": False,
                "error": f"Web search service returned an error (HTTP {response.status_code}).",
            }

        body = response.json()
        raw_results = body.get("results") or []

        sources: list[SearchSource] = []
        seen_urls: set[str] = set()
        for item in raw_results:
            url = str(item.get("url") or "").strip()
            if not _is_valid_http_url(url) or url in seen_urls:
                continue
            seen_urls.add(url)
            domain = extract_domain(url)
            title = str(item.get("title") or domain or "Web Source").strip()
            snippet = str(item.get("content") or "").strip()
            if len(snippet) > 600:
                snippet = snippet[:600].rsplit(" ", 1)[0] + "…"
            sources.append(
                {
                    "title": title,
                    "url": url,
                    "domain": domain,
                    "snippet": snippet,
                }
            )

        logger.info("Tavily search completed (results=%d, depth=%s)", len(sources), depth)
        return {
            "sources": sources,
            "search_performed": True,
            "error": None,
        }

    except httpx.TimeoutException:
        logger.warning("Tavily search timed out after %.1fs", timeout_seconds)
        return {
            "sources": [],
            "search_performed": False,
            "error": "Web search timed out. Please try again shortly.",
        }
    except Exception as exc:
        logger.warning(
            "Tavily search error (%s): %s",
            type(exc).__name__,
            _sanitize_error(str(exc), api_key),
        )
        return {
            "sources": [],
            "search_performed": False,
            "error": "Web search service is temporarily unavailable.",
        }


def format_search_context(sources: list[SearchSource]) -> str:
    """Format verified Tavily web results for Gemini synthesis."""
    if not sources:
        return ""
    blocks: list[str] = []
    for idx, src in enumerate(sources, start=1):
        blocks.append(
            f"[{idx}] {src['title']} ({src['domain']})\n"
            f"URL: {src['url']}\n"
            f"Excerpt: {src['snippet']}"
        )
    return "\n\n".join(blocks)
