# PromiseLedger: Frontend Instructions

Read `requirements.md` and the endpoint list in `backend.md` first (copy both into this repo's `docs/`). Separate repo: `promiseledger-frontend`.

## Stack
Next.js App Router, TypeScript strict, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form + Zod, Playwright for the main flow.

## Setup rules
- Rewrite `/api/:path*` to the backend URL in `next.config`. Browser code only calls `/api/v1/...`.
- One typed API client that unwraps the response shape and refreshes the session once on 401.
- Real API only. No hard-coded mock data. If an endpoint is missing, report it.
- Route guards are for UX only. The backend enforces permissions.

## Pages
Public: `/`, `/login` (one-click demo login per role), `/register`, `/pending`, `/invite/[token]`

Team (`/app`): `/app/projects`, `/app/projects/new`, and under `/app/projects/[id]`:
`overview`, `members`, `sources`, `documents`, `documents/[docId]`, `requirements`, `tasks`, `requests`, `scope-check`

Client (`/client`): `/client/projects`, and under `/client/projects/[id]`:
`progress`, `documents`, `documents/[docId]`, `requests`, `assistant`

Admin (`/admin`): `users`, `projects`, `usage`, `audit`

## Key screens
- **Draft review:** requirements on the left, source quote on the right. Edit, remove, add. Open questions listed on top. "Send to client" is lead only.
- **Client document:** clean readable page, "Approve" and "Request changes" (comment required), confirmation step, PDF download.
- **Requirement ledger:** code, title, approved version, delivery status; expand for history showing what changed, who approved and when.
- **Tasks:** filtered table (mine, status, blocked, needs review). No drag and drop. Also show requirements with no task.
- **Request review:** client's words beside the AI verdict and matched requirements, then the decision form. Label AI output as a suggestion.
- **Assistant:** chat with a "Review this request" card when a draft is suggested. The client edits and submits it.

## Design direction
The product is a record of agreements, so the ledger and approval record are the memorable element. Keep everything else quiet.
- Colors: ink `#14213D`, page `#F7F8FA`, surface `#FFFFFF`, signature blue `#2F45C5`, approved `#1F7A4D`, attention `#A85B00`, danger `#B3261E`
- Type: IBM Plex Sans for UI, IBM Plex Serif for document pages
- Approved documents show a signature block: name, date, revision, short hash
- Status always has text, never color alone
- Landing page: show one real chat line turning into an approved requirement. No stock gradients or fake testimonials.

## Quality rules
- Mobile first. Client pages must work well on a phone.
- Every data view has loading, empty, error and success states.
- Poll source status while `QUEUED` or `PROCESSING`; offer retry on `FAILED`.
- Filters and pagination live in the URL.
- Keyboard usable, visible focus, labeled inputs.
- On a 409 for a stale document, reload and ask the user to review again.
- Plain button names: "Send to client", "Approve", "Assign task".

## Phases (match backend phases)
1. Setup, theme, API client, auth, demo login, guards
2. Projects, members, invites, admin
3. Documents, approval, PDF, requirement ledger
4. Tasks and delivery
5. Source upload and draft review
6. Requests and scope check
7. Assistant, landing page, Playwright test of the acceptance flow, deploy
