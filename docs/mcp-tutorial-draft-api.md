# Melkaa tutorial draft API

This private API allows an authorized automation client to create, list, read, and update tutorial drafts in the existing Django CMS. It does **not** publish articles. Staff continue to review and publish drafts through the existing dashboard.

## Endpoints

All endpoints use HTTPS and require:

`Authorization: Bearer <MELKAA_MCP_API_KEY>`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/mcp/categories/` | List available tutorial categories |
| GET | `/api/mcp/articles/` | List drafts (supports `limit` and `offset`) |
| GET | `/api/mcp/articles/{id}/` | Read one draft |
| POST | `/api/mcp/articles/` | Create a draft |
| PATCH | `/api/mcp/articles/{id}/` | Update an existing draft |

### Create draft example

```http
POST /api/mcp/articles/
Authorization: Bearer <MELKAA_MCP_API_KEY>
Content-Type: application/json
```

```json
{
  "title": "Understanding Spring Boot Profiles",
  "content": "# Introduction\n\nDraft tutorial content...",
  "category_id": 1,
  "summary": "Learn how Spring Boot profiles help manage environment-specific configuration.",
  "content_format": "markdown",
  "tags": "Java, Spring Boot, Configuration",
  "difficulty": "Beginner",
  "prerequisites": "Basic Java and Spring Boot knowledge",
  "seo_description": "A practical introduction to Spring Boot profiles."
}
```

## cPanel environment configuration

Set these values in the Django application's environment (not in Git):

- `MELKAA_MCP_API_KEY`: a long, randomly generated secret used as the Bearer token.
- `MELKAA_MCP_AUTHOR_EMAIL`: email address of an existing, active staff account that should own automation-created drafts.

Never commit either value or send the API key in chat. After setting environment values, restart the Django/Passenger application using the normal cPanel Python application controls.

## Safety and publishing workflow

- Missing or invalid bearer credentials are rejected.
- Only an explicitly configured active staff account can be used as the author.
- The API accepts only an allowlist of article fields.
- The API always forces `published_status=Hold` (Draft).
- The API does not accept images or author IDs.
- List/detail/update operations expose drafts only.
- Published articles cannot be edited through this API.
- Publishing remains a manual action in the existing staff dashboard.

## Integration note

This is the Django HTTP API foundation. An MCP server/tool adapter still needs to be configured to call these endpoints and expose them as tools to ChatGPT. Do not configure the adapter until the API has been reviewed, deployed, and tested in the live environment.
