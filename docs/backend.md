# PromiseLedger: Backend Instructions

Read `requirements.md` first. Separate repo: `promiseledger-backend`.

## Stack
Node.js (current LTS), Express, TypeScript strict, PostgreSQL, Prisma, Zod, pg-boss (jobs, no Redis), argon2, JWT, Vitest + Supertest. Deploy on Railway.

## Structure
`src/modules/<name>/{routes,controller,service,schema}.ts`, plus `src/middleware`, `src/lib/{ai,storage,pdf}`, `src/jobs`.
Controllers stay thin. Business rules and status changes live in services.

## Data model
- `User`: name, email unique, passwordHash, platformRole, status, dailyAiLimit
- `RefreshToken`: userId, tokenHash, expiresAt, revokedAt
- `Project`: name, description, status
- `ProjectMember`: projectId, userId, role (unique per pair; one LEAD and one CLIENT per project)
- `Invite`: projectId, email, role, tokenHash, expiresAt, usedAt
- `Source`: projectId, type, fileKey, rawText, status, error, uploadedById
- `RequestDocument`: projectId, number, revision, kind (`INITIAL`, `CHANGE`), status, contentHash, sentAt
- `Requirement`: projectId, code (R-1), deliveryStatus, currentVersionId (null until approved)
- `RequirementVersion`: requirementId, title, details, deadline, costBdt Decimal, sourceId, sourceQuote
- `DocumentItem`: documentId, requirementVersionId, action (`ADD`, `UPDATE`, `REMOVE`)
- `OpenQuestion`: documentId, text, answer
- `Approval`: documentId, userId, decision, comment, contentHash, createdAt
- `Task`: requirementId, assigneeId, title, priority, dueDate, status, isBlocked, blockedReason, needsReview
- `FeatureRequest`: projectId, text, status, decisionReason, extraCostBdt, extraDays, documentId
- `ScopeCheck`: projectId, featureRequestId?, inputText, verdict, matchedIds, reason
- `ChatMessage`: projectId, userId, role, content
- `AiUsage`: userId (project lead), feature, tokens, success, createdAt
- `AuditLog`: actorId, action, entity, entityId, createdAt

## API conventions
Base `/api/v1`. Response: `{ success, data }` or `{ success: false, error: { code, message, details } }`.
Lists use `?page=&limit=` and return `{ items, total }`.

## Endpoints
- Auth: `POST /auth/register|login|refresh|logout`, `GET /auth/me`, `POST /invites/:token/accept`
- Projects: `GET|POST /projects`, `GET|PATCH /projects/:id`, `POST /projects/:id/invites`, `GET /projects/:id/members`
- Sources: `GET|POST /projects/:id/sources`, `GET /sources/:id`, `POST /sources/:id/retry`
- Documents: `GET|POST /projects/:id/documents`, `GET|PATCH /documents/:id`, `POST /documents/:id/send`, `POST /documents/:id/decision`, `POST /documents/:id/revise`, `GET /documents/:id/pdf`
- Requirements: `GET /projects/:id/requirements`, `GET /requirements/:id/history`, `POST /requirements/:id/deliver`, `POST /requirements/:id/acceptance`
- Tasks: `GET|POST /projects/:id/tasks`, `PATCH /tasks/:id`
- Requests: `GET|POST /projects/:id/feature-requests`, `PATCH /feature-requests/:id`, `POST /feature-requests/:id/submit`, `POST /feature-requests/:id/decision`
- AI: `POST /projects/:id/scope-check`, `GET|POST /projects/:id/chat`
- Admin: `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/projects`, `PATCH /admin/projects/:id`, `GET /admin/ai-usage`, `GET /admin/audit-log`

## Security
- Access token 15 min, rotating refresh token, both in httpOnly, Secure, SameSite=Lax cookies. The frontend proxies `/api`, so cookies are same-origin. Check the `Origin` header on state-changing requests.
- Check project membership and role in every service call. Return 404 for other people's resources.
- Re-check `User.status` so suspension takes effect at once.
- Use separate client serializers. Clients never receive drafts, tasks, assignees, internal notes, AI reviews or raw sources.
- Rate limit auth and AI routes. Validate file type by content, not only extension.

## Business rules
- Allow only valid status transitions, otherwise 409.
- `contentHash` = SHA-256 of the canonical document content. A decision must send the hash it saw.
- Approval runs in one transaction: save `Approval`, set `currentVersionId`, set `needsReview` on linked tasks for `UPDATE` or `REMOVE`, update the feature request.
- Never edit an approved version. Create a new one.
- Client declines a change document: request becomes `DECLINED`. Client asks for changes: back to `UNDER_REVIEW`.

## AI layer
- `AiProvider` interface with `GeminiProvider` and `MockProvider`. Model name and key come from env. Check current limits and data-use terms.
- Every response is parsed with Zod. Retry once, then mark `FAILED`. Never save unvalidated output.
- Treat all uploaded and typed text as data, not instructions. The model gets no write tools.
- Check the lead's daily limit before each call and log `AiUsage`.
- Builder runs as a pg-boss job. Result is always a `DRAFT`. Reject source quotes not found in text sources; flag image and PDF locations for manual check.
- Scope checker receives all approved requirements. Drop unknown IDs. No match proof means `UNCLEAR`.
- Chat receives only the client serializer output plus recent messages. Returns `{ reply, suggestedRequest? }`. It never creates a request by itself.

## Files and PDF
Storage adapter: local disk in development, S3-compatible bucket in production (Railway disk is not permanent by default). Private files only. Generate PDF on the server from the saved version, with revision, hash and approval record.

## Phases
1. Setup, schema, migrations, seed, auth. Check: login works for all demo roles.
2. Projects, invites, permissions, admin. Check: permission tests pass for every role.
3. Manual documents, versions, approval, PDF. Check: approved content cannot change.
4. Tasks and delivery. Check: developer cannot mark Done.
5. AI builder for text and `.vtt`, then PDF and images. Check: bad model output never reaches the database.
6. Feature requests and scope checker. Check: acceptance test in `requirements.md`.
7. Client assistant, rate limits, deploy. Check: assistant cannot leak internal data when asked to.

## Tests
Permissions, status transitions, approval transaction, AI parsing with `MockProvider`. Keep 30 labeled scope messages in `evals/` and a script that prints accuracy per verdict.
