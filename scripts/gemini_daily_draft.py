#!/usr/bin/env python3
"""Generate one original technical tutorial draft with Gemini and save it to Melkaa."""
from __future__ import annotations

import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from melkaa_draft_tool import _load_dotenv, _request  # noqa: E402


def _parse_gemini_json(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.DOTALL).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Gemini occasionally emits invalid \' escapes inside JSON strings.
        repaired = re.sub(r"(?<!\\)\\'", "'", cleaned)
        return json.loads(repaired)


def _call_gemini(prompt: str, api_key: str, model: str) -> dict:
    models = [model] + [m for m in ("gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite") if m != model]
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.7,
            },
        }
    ).encode("utf-8")

    last_error: Exception | None = None
    for candidate_model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate_model}:generateContent?key={api_key}"
        for attempt in range(3):
            req = Request(
                url,
                data=body,
                method="POST",
                headers={"Content-Type": "application/json"},
            )
            try:
                with urlopen(req, timeout=90) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                try:
                    parts = payload["candidates"][0]["content"]["parts"]
                    text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
                    return _parse_gemini_json(text)
                except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
                    last_error = RuntimeError(f"Unexpected Gemini response format ({candidate_model}): {exc}")
                    if attempt < 2:
                        time.sleep(3)
                        continue
                    break
            except HTTPError as exc:
                detail = exc.read().decode("utf-8", errors="replace")[:1000]
                last_error = RuntimeError(f"Gemini API HTTP {exc.code} ({candidate_model}): {detail}")
                if exc.code == 404:
                    break
                if exc.code in {429, 500, 503, 504} and attempt < 2:
                    time.sleep(5 * (attempt + 1))
                    continue
                if exc.code in {429, 500, 503, 504}:
                    break
                raise last_error from exc
            except (URLError, TimeoutError) as exc:
                last_error = RuntimeError(f"Could not reach Gemini API ({candidate_model}): {exc}")
                if attempt < 2:
                    time.sleep(5 * (attempt + 1))
                    continue
                break
    raise last_error or RuntimeError("Gemini API request failed.")


def build_draft_payload(
    categories: list[dict],
    existing_titles: list[str],
    gemini_key: str,
    gemini_model: str,
) -> dict:
    """Generate and normalize a Melkaa tutorial draft payload using Gemini."""
    prompt = (
        "You are a senior software engineer writing an original, practical technical tutorial "
        "for MelkaTech (melkaa.com).\n\n"
        f"Available categories (pick ONE valid category_id): {json.dumps(categories)}\n"
        f"Existing draft titles to avoid repeating: {json.dumps(existing_titles)}\n\n"
        "Requirements:\n"
        "- Pick a practical topic in Spring Boot, Java, Python/Django, Next.js, Docker, Kubernetes, "
        "Kafka, PostgreSQL, or Cloud Architecture.\n"
        "- Write 800 to 1,200 words in clean Markdown (`content_format`: 'markdown').\n"
        "- Include clear section headings (##), step-by-step explanations, at least two complete, "
        "realistic fenced code blocks, and one Markdown comparison table.\n"
        "- Return ONLY a JSON object with exact keys:\n"
        '  "title" (string, max 150 chars),\n'
        '  "category_id" (integer from available categories),\n'
        '  "summary" (string, 1-2 sentences, max 260 chars),\n'
        '  "tags" (comma-separated string, e.g. "Java, Spring Boot, Kafka"),\n'
        '  "difficulty" (one of "Beginner", "Intermediate", "Advanced"),\n'
        '  "prerequisites" (short string),\n'
        '  "seo_description" (string, max 155 chars),\n'
        '  "content" (full Markdown tutorial).'
    )

    article = _call_gemini(prompt, gemini_key, gemini_model)
    valid_ids = {int(c["id"]) for c in categories}
    category_id = int(article.get("category_id") or categories[0]["id"])
    if category_id not in valid_ids:
        category_id = int(categories[0]["id"])

    difficulty = article.get("difficulty", "Intermediate")
    if difficulty not in {"Beginner", "Intermediate", "Advanced"}:
        difficulty = "Intermediate"

    return {
        "title": str(article["title"]).strip()[:255],
        "content": str(article["content"]).strip(),
        "category_id": category_id,
        "summary": str(article["summary"]).strip()[:300],
        "content_format": "markdown",
        "tags": str(article.get("tags", "")).strip()[:250],
        "difficulty": difficulty,
        "prerequisites": str(article.get("prerequisites", "")).strip(),
        "seo_description": str(article.get("seo_description", "")).strip()[:160],
    }


def main() -> int:
    _load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        raise RuntimeError("GEMINI_API_KEY is not set.")
    gemini_model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    categories_resp = _request("GET", "/api/mcp/categories/")
    categories = categories_resp.get("categories", [])
    if not categories:
        raise RuntimeError("No blog categories found on Melkaa.")

    drafts_resp = _request("GET", "/api/mcp/articles/?limit=50&offset=0")
    existing_titles = [
        item.get("title", "")
        for item in drafts_resp.get("articles", drafts_resp.get("items", []))
        if item.get("title")
    ]

    draft_payload = build_draft_payload(categories, existing_titles, gemini_key, gemini_model)

    if "--dry-run" in sys.argv:
        print(json.dumps(draft_payload, indent=2))
        return 0

    created = _request("POST", "/api/mcp/articles/", draft_payload)
    print(json.dumps(created, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
