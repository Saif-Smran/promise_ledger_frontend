# PromiseLedger: Requirements (shared by both repos)

Source of truth for product rules. `backend.md` and `frontend.md` must not contradict it.

## 1. Product
Small software teams lose track of what a client asked for, what changed and who approved it.
PromiseLedger turns meeting material into a request document, gets client approval, turns approved items into tasks and checks new requests against the approved scope.

Core rule: **AI suggests, a person confirms, every item traces to a source.**

## 2. Roles
Platform role (`User.platformRole`): `ADMIN` or `USER`.
Project role (`ProjectMember.role`): `LEAD`, `DEVELOPER`, `CLIENT`.

| Action | Admin | Lead | Developer | Client |
|---|---|---|---|---|
| Approve or suspend users, set AI limits | yes | no | no | no |
| See all project summaries, archive projects | yes | no | no | no |
| Create project, invite members | no | yes | no | no |
| Upload sources, edit drafts | no | yes | yes | no |
| Send document to client | no | yes | no | no |
| Approve or request changes | no | no | no | yes |
| Create and assign tasks, mark Done | no | yes | no | no |
| Update own task status | no | yes | yes | no |
| Submit feature request, use status assistant | no | no | no | yes |
| Decide feature request | no | yes | no | no |

Admin never reads sources, documents, requests or chats.

## 3. Accounts
- Public signup creates a team lead account with status `PENDING` until admin approves.
- Developers and clients join through an invite link (expires in 7 days, single use, bound to the email). They become `ACTIVE`.
- First admin comes from a seed script.
- Seed one demo account per role, with auto-approved demo data.

## 4. Flows
**Request document:** upload source, AI draft, team review, lead sends, client approves or requests changes. Changes create a new draft revision. Approved documents are immutable.

**Delivery:** lead creates tasks from approved requirements. All tasks done, lead marks requirement delivered, client accepts or reports an issue.

**Feature request:** client writes it (form or assistant) and confirms the wording, AI reviews it, lead decides: covered, accept with cost (BDT) and days, ask for info, defer, reject with reason. Accept creates a change document. No task exists until the client approves it.

**Scope check:** lead can paste any client message and get a verdict.

## 5. Statuses
- User: `PENDING`, `ACTIVE`, `SUSPENDED`
- Project: `ACTIVE`, `ARCHIVED`
- Source: `QUEUED`, `PROCESSING`, `READY`, `FAILED`
- Document: `DRAFT`, `SENT`, `CHANGES_REQUESTED`, `APPROVED`
- Requirement delivery: `PENDING`, `DELIVERED`, `ACCEPTED`, `ISSUE_REPORTED`
- Task: `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`, plus `isBlocked` and `blockedReason`
- Feature request: `DRAFT`, `UNDER_REVIEW`, `NEEDS_INFO`, `AWAITING_CLIENT_APPROVAL`, `APPROVED`, `DECLINED`, `DEFERRED`, `REJECTED`, `COVERED`

## 6. AI features
1. **Meeting-to-request builder.** Input: pasted text, `.txt`, `.vtt`, PDF, JPG, PNG (max 4 MB). Output: requirements, deadlines, agreed costs, open questions, each with a source quote or location. Later decisions override earlier ones and the conflict is shown.
2. **Scope and conflict checker.** Verdict: `COVERED`, `NEW`, `CONFLICT`, `UNCLEAR`, with matched requirement IDs and a reason.
3. **Client status assistant.** Answers from client-visible data only. Can propose a request draft. Never promises feasibility, cost or dates.

## 7. Non-goals (v1)
Voice or audio, Zoom/Meet integrations, WhatsApp, payments, real-time chat, drag and drop board, Gantt, time tracking, vector search, email sending (show a copyable invite link).
Documents and PDFs are written in English. Input may be Bangla, English or mixed.

## 8. Acceptance test (must pass end to end)
1. Lead uploads a transcript where the client says "email login only".
2. Team reviews the draft, client approves it.
3. Client requests "add Google login".
4. AI returns `CONFLICT` and cites the email login requirement.
5. Lead accepts with cost and days, client approves the change document.
6. Old requirement version stays in history, linked tasks show "needs review".
7. Another client, developer or admin cannot reach data they are not allowed to see.

## 9. Rules for the AI agent
- Build one phase per session, in order. Stop and report after each phase.
- Do not swap any listed technology or add features. Ask if something is unclear.
- A phase is done only when it builds, lints, tests pass and its check works.
- Never commit secrets. Keep `.env.example` updated.
- Make small commits with clear messages.
