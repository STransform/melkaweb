"""Narrow, bearer-token API for creating and maintaining tutorial drafts.

This API never publishes articles. Publishing remains in the existing staff dashboard.
"""
import json
import secrets

from django.conf import settings
from django.contrib.auth import get_user_model
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from blogs.models import Blog, BlogCategory


MAX_CONTENT_LENGTH = 200_000
WRITABLE_FIELDS = {
    "title", "content", "category_id", "summary", "content_format", "tags",
    "difficulty", "prerequisites", "author_bio", "series", "series_order",
    "seo_description",
}


def _json_error(message, status):
    return JsonResponse({"error": message}, status=status)


def _authorized(request):
    configured_key = getattr(settings, "MELKAA_MCP_API_KEY", "")
    supplied = request.headers.get("Authorization", "")
    if not configured_key or not supplied.startswith("Bearer "):
        return False
    return secrets.compare_digest(supplied[7:].strip(), configured_key)


def _author():
    email = getattr(settings, "MELKAA_MCP_AUTHOR_EMAIL", "")
    if not email:
        return None
    User = get_user_model()
    return User.objects.filter(email__iexact=email, is_active=True, is_staff=True).first()


def _body(request):
    if len(request.body) > MAX_CONTENT_LENGTH:
        raise ValueError("Request body is too large.")
    try:
        value = json.loads(request.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise ValueError("Request body must be valid JSON.")
    if not isinstance(value, dict):
        raise ValueError("Request body must be a JSON object.")
    return value


def _serialize(article):
    return {
        "id": article.pk,
        "title": article.title,
        "slug": article.slug,
        "content": article.content,
        "category_id": article.blog_category_id,
        "category": article.blog_category.name if article.blog_category else None,
        "summary": article.summary,
        "content_format": article.content_format,
        "tags": article.tags,
        "difficulty": article.difficulty,
        "prerequisites": article.prerequisites,
        "author_bio": article.author_bio,
        "series": article.series,
        "series_order": article.series_order,
        "seo_description": article.seo_description,
        "status": article.published_status,
        "created_date": article.created_date.isoformat(),
        "updated_at": article.updated_at.isoformat(),
    }


def _validate_and_save(article, payload, creating=False):
    unknown = set(payload) - WRITABLE_FIELDS
    if unknown:
        raise ValueError("Unsupported fields: " + ", ".join(sorted(unknown)))

    text_fields = (
        "title", "content", "summary", "content_format", "tags", "difficulty",
        "prerequisites", "author_bio", "series", "seo_description",
    )
    for field in text_fields:
        if field in payload and not isinstance(payload[field], str):
            raise ValueError(field + " must be a string.")

    if creating and not payload.get("title", "").strip():
        raise ValueError("title is required.")
    if creating and not payload.get("content", "").strip():
        raise ValueError("content is required.")

    if "series_order" in payload and (
        isinstance(payload["series_order"], bool)
        or not isinstance(payload["series_order"], int)
    ):
        raise ValueError("series_order must be an integer.")

    for field in text_fields + ("series_order",):
        if field in payload:
            setattr(article, field, payload[field])

    if "category_id" in payload:
        category_id = payload["category_id"]
        if category_id in (None, ""):
            article.blog_category = None
        else:
            valid_category_id = (
                isinstance(category_id, int) and not isinstance(category_id, bool)
            ) or (
                isinstance(category_id, str) and category_id.strip().isdecimal()
            )
            if not valid_category_id:
                raise ValueError("category_id must be an integer.")
            try:
                article.blog_category = BlogCategory.objects.get(pk=int(category_id))
            except (TypeError, ValueError, BlogCategory.DoesNotExist):
                raise ValueError("category_id does not identify an existing category.")

    if article.content_format not in ("markdown", "legacy"):
        raise ValueError("content_format must be 'markdown' or 'legacy'.")
    if article.difficulty not in ("Beginner", "Intermediate", "Advanced"):
        raise ValueError("difficulty must be Beginner, Intermediate, or Advanced.")
    if not article.title.strip():
        raise ValueError("title is required.")
    if not article.content.strip():
        raise ValueError("content is required.")
    if len(article.title) > 255:
        raise ValueError("title must be 255 characters or fewer.")
    if len(article.summary) > 300:
        raise ValueError("summary must be 300 characters or fewer.")
    if len(article.seo_description) > 160:
        raise ValueError("seo_description must be 160 characters or fewer.")
    if len(article.content) > MAX_CONTENT_LENGTH:
        raise ValueError("content is too long.")
    if not isinstance(article.series_order, int) or article.series_order < 1:
        raise ValueError("series_order must be a positive integer.")

    # Deliberately force drafts even if a caller tries to supply a status field.
    article.published_status = "Hold"
    article.save()


@csrf_exempt
@require_http_methods(["GET", "POST", "PATCH"])
def articles(request, article_id=None):
    if not _authorized(request):
        return _json_error("Unauthorized.", 401)

    if request.method == "GET":
        if article_id is not None:
            article = Blog.objects.filter(pk=article_id, published_status="Hold").select_related("blog_category").first()
            if not article:
                return _json_error("Draft not found.", 404)
            return JsonResponse({"article": _serialize(article)})
        try:
            limit = min(max(int(request.GET.get("limit", "20")), 1), 50)
            offset = max(int(request.GET.get("offset", "0")), 0)
        except ValueError:
            return _json_error("limit and offset must be integers.", 400)
        queryset = Blog.objects.filter(published_status="Hold").select_related("blog_category").order_by("-updated_at")
        total = queryset.count()
        items = [_serialize(item) for item in queryset[offset:offset + limit]]
        return JsonResponse({"total": total, "limit": limit, "offset": offset, "articles": items})

    if request.method == "POST":
        if article_id is not None:
            return _json_error("POST is only supported on the articles collection endpoint.", 405)
        author = _author()
        if author is None:
            return _json_error("MELKAA_MCP_AUTHOR_EMAIL must identify an active staff account.", 503)
        try:
            payload = _body(request)
            article = Blog(created_by=author)
            _validate_and_save(article, payload, creating=True)
        except ValueError as exc:
            return _json_error(str(exc), 400)
        return JsonResponse({"article": _serialize(article)}, status=201)

    if article_id is None:
        return _json_error("An article ID is required for updates.", 400)
    article = Blog.objects.filter(pk=article_id, published_status="Hold").first()
    if article is None:
        return _json_error("Draft not found. Published articles cannot be changed through this API.", 404)
    try:
        payload = _body(request)
        _validate_and_save(article, payload)
    except ValueError as exc:
        return _json_error(str(exc), 400)
    article.refresh_from_db()
    return JsonResponse({"article": _serialize(article)})


@csrf_exempt
@require_http_methods(["GET"])
def categories(request):
    if not _authorized(request):
        return _json_error("Unauthorized.", 401)
    return JsonResponse({
        "categories": [{"id": item.pk, "name": item.name}
                       for item in BlogCategory.objects.order_by("name")]
    })
