from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from blogs.models import Blog, BlogCategory


@override_settings(
    MELKAA_MCP_API_KEY="test-mcp-key",
    MELKAA_MCP_AUTHOR_EMAIL="writer@example.com",
)
class McpDraftApiTests(TestCase):
    def setUp(self):
        self.author = get_user_model().objects.create_user(
            email="writer@example.com", password="example-password",
            first_name="Writer", last_name="Account",
        )
        self.author.is_active = True
        self.author.is_staff = True
        self.author.save(update_fields=["is_active", "is_staff"])
        self.category = BlogCategory.objects.create(name="Java")
        self.headers = {"HTTP_AUTHORIZATION": "Bearer test-mcp-key"}

    def test_api_requires_bearer_key(self):
        self.assertEqual(self.client.get("/api/mcp/articles/").status_code, 401)
        self.assertEqual(self.client.get("/api/mcp/categories/", **self.headers).status_code, 200)

    def test_create_always_creates_a_draft(self):
        response = self.client.post(
            "/api/mcp/articles/",
            data='{"title":"Spring Boot Draft","content":"# Introduction","published_status":"Published"}',
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 400)  # status is not an accepted input field
        self.assertEqual(Blog.objects.count(), 0)

        response = self.client.post(
            "/api/mcp/articles/",
            data='{"title":"Spring Boot Draft","content":"# Introduction","category_id":%s}' % self.category.pk,
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 201)
        article = Blog.objects.get()
        self.assertEqual(article.published_status, "Hold")
        self.assertEqual(article.created_by, self.author)
        self.assertEqual(response.json()["article"]["category"], "Java")


    def test_post_to_detail_endpoint_is_rejected(self):
        response = self.client.post(
            "/api/mcp/articles/999/",
            data='{"title":"Unexpected","content":"Should not be created"}',
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 405)
        self.assertEqual(Blog.objects.count(), 0)

    def test_boolean_category_id_is_rejected(self):
        response = self.client.post(
            "/api/mcp/articles/",
            data='{"title":"Invalid category","content":"Content","category_id":true}',
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Blog.objects.count(), 0)

    def test_list_and_detail_only_return_drafts(self):
        draft = Blog.objects.create(title="Draft", content="Content", created_by=self.author)
        Blog.objects.create(title="Published", content="Public", created_by=self.author, published_status="Published")
        listing = self.client.get("/api/mcp/articles/", **self.headers)
        self.assertEqual(listing.json()["total"], 1)
        detail = self.client.get(f"/api/mcp/articles/{draft.pk}/", **self.headers)
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(self.client.get(f"/api/mcp/articles/{draft.pk + 1}/", **self.headers).status_code, 404)

    def test_patch_updates_draft_but_cannot_publish(self):
        draft = Blog.objects.create(title="Draft", content="Old", created_by=self.author)
        response = self.client.patch(
            f"/api/mcp/articles/{draft.pk}/",
            data='{"title":"Updated draft","content":"New content"}',
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 200)
        draft.refresh_from_db()
        self.assertEqual(draft.title, "Updated draft")
        self.assertEqual(draft.published_status, "Hold")

    def test_published_article_cannot_be_updated(self):
        published = Blog.objects.create(
            title="Published", content="Public", created_by=self.author,
            published_status="Published",
        )
        response = self.client.patch(
            f"/api/mcp/articles/{published.pk}/",
            data='{"title":"Try to change"}',
            content_type="application/json", **self.headers,
        )
        self.assertEqual(response.status_code, 404)
        published.refresh_from_db()
        self.assertEqual(published.title, "Published")
