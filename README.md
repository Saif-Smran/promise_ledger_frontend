# PromiseLedger Frontend

> **Editorial Agreement & Delivery Ledger Web Application**  
> *"AI suggests, a person confirms, every item traces to a source."*

PromiseLedger Frontend is a Next.js 16 (App Router) web application providing dedicated workspaces for **Project Leads & Developers**, **Clients**, and **Platform Admins**—featuring cryptographic document sign-off, live Socket.IO project chat, a floating context-aware AI assistant, and tactile motion crafted with **Performative UI**, **Framer Motion**, and **Lottie**.

---

## Table of Contents

1. [Product Overview & Tech Stack](#product-overview--tech-stack)
2. [Frontend Architecture & Route Map](#frontend-architecture--route-map)
3. [Environment Variables Reference](#environment-variables-reference)
4. [Google Cloud Console OAuth 2.0 Setup](#google-cloud-console-oauth-20-setup)
5. [Real-Time Socket.IO Messaging (`GENERAL` vs `TEAM`)](#real-time-socketio-messaging-general-vs-team)
6. [AI Chatbot, Performative UI, Framer Motion & Lottie](#ai-chatbot-performative-ui-framer-motion--lottie)
7. [Quickstart with Docker Compose](#quickstart-with-docker-compose)
8. [Local Development Setup](#local-development-setup)
9. [Demo Accounts (`DemoPass123!`)](#demo-accounts-demopass123)
10. [Linting, Production Build & Playwright E2E Tests](#linting-production-build--playwright-e2e-tests)

---

## Product Overview & Tech Stack

PromiseLedger provides role-tailored views over a single source of truth:

- **Public Editorial Showcase (`/`)**: Interactive workflow tabs, before/after scope-clarity comparison, cryptographic SHA-256 signature preview, and direct access to the Product & Scope Guide Chatbot.
- **Team Workspace (`/app/projects/*`)**: For `LEAD` and `DEVELOPER` members—manage sources (text, `.txt`, `.vtt`, `.pdf`, images), edit AI-extracted draft documents, send SHA-256 hash-locked documents, track versioned requirements, run Kanban task boards, execute AI Scope Checks, review Feature Requests, invite members, and chat in both `GENERAL` and internal `TEAM` channels.
- **Client Portal (`/client/projects/*`)**: For `CLIENT` members—review sent/approved Request Documents (never drafts), approve or request changes, verify delivered requirements, submit Feature Requests, chat in `GENERAL` (never `TEAM`), and ask the scoped **Client AI Assistant**.
- **Admin Console (`/admin/*`)**: For platform `ADMIN` accounts—approve pending user registrations, suspend/activate accounts, monitor daily AI usage, toggle project statuses, and inspect audit logs without ever viewing private project contents.

### Frontend Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js `16.5.1` (App Router, `output: "standalone"`, Turbopack, `cacheComponents`, `partialPrefetching`) |
| **UI Runtime** | React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`) |
| **API Proxy & State** | Next.js `/api/:path*` rewrite to `BACKEND_URL`, TanStack React Query `5.108.7` |
| **Forms & Validation** | React Hook Form `7.93.0` + Zod `4.6.7` (`@hookform/resolvers`) |
| **Real-Time Client** | `socket.io-client` `4.8.4` (`lib/socket.ts`) |
| **Motion & Visuals** | `performative-ui` `0.7.0`, `framer-motion` `15.0.2`, `lottie-react` `3.1.2`, `lucide-react` `1.89.0` |
| **Typography & Palette** | `IBM Plex Sans` & `IBM Plex Serif` (`next/font/google`), `#14213D` ink, `#F7F8FA` paper, `#2F45C5` signature indigo |
| **E2E Testing** | Playwright `1.65.2` (`e2e/acceptance.spec.ts`) |

---

## Frontend Architecture & Route Map

```text
promise_ledger_frontend/
├── Dockerfile                        # Standalone Next.js multi-stage production image
├── next.config.ts                    # Rewrites `/api/:path*` -> `${BACKEND_URL}/api/:path*`
├── playwright.config.ts              # Chromium Playwright config (`./e2e`, 240s timeout)
├── package.json                      # dev, build, start, lint
├── .env.example                      # Environment template (copy to .env)
├── e2e/
│   └── acceptance.spec.ts            # Full 7-step browser E2E acceptance suite
├── public/
│   ├── images/                       # Hero & workflow illustrations (hero-ledger.png, etc.)
│   └── lottie/                       # Client-loaded Lottie JSON (`ai-extract.json`, `seal-approve.json`, `realtime-chat.json`)
├── lib/
│   ├── api.ts                        # Cookie-authenticated fetch wrapper & automatic token refresh
│   ├── auth-context.tsx              # Auth provider & role-based routing state
│   ├── socket.ts                     # `useProjectChatSocket` hook (Socket.IO + REST fallback)
│   └── types.ts                      # Shared TypeScript domain interfaces
├── components/
│   ├── providers.tsx                 # React Query, Auth, Toast & global FloatingChatbot mount
│   ├── ai/
│   │   └── floating-chatbot.tsx      # Context-switching Guide Chatbot / Client AI Assistant drawer
│   ├── auth/
│   │   └── google-auth-button.tsx    # Google OAuth trigger with `/auth/providers` check
│   ├── client/
│   │   ├── format.ts
│   │   └── suggested-request-card.tsx# One-click conversion from AI suggestion to Feature Request
│   ├── layout/
│   │   ├── admin-shell.tsx
│   │   ├── app-shell.tsx
│   │   ├── client-shell.tsx
│   │   └── project-sidebar.tsx
│   ├── messaging/
│   │   └── project-chat-room.tsx     # Channel switcher (`GENERAL`/`TEAM`), presence, typing & composer
│   ├── workspace/
│   │   └── workspace-helpers.tsx
│   └── ui/
│       ├── lottie-player.tsx         # SSR-safe dynamic `/lottie/*.json` player with reduced-motion support
│       ├── motion.tsx                # Framer Motion primitives (`PageTransition`, `FadeIn`, `StaggerList`, `HoverLift`)
│       ├── performative.tsx          # Harmonized `performative-ui` wrappers & `PerformativeBackdrop`
│       ├── signature-block.tsx       # Cryptographic SHA-256 document hash seal UI
│       └── ...                       # `alert`, `badge`, `button`, `card`, `dialog`, `status-badge`, `toast`, etc.
└── app/
    ├── layout.tsx                    # Root layout (`IBM Plex Sans/Serif`, `performative-ui/styles.css`, `Providers`)
    ├── globals.css                   # Editorial & Performative UI CSS variable harmonization
    ├── page.tsx                      # Public landing page
    ├── login/page.tsx                # Email/password + Google OAuth sign-in
    ├── register/page.tsx             # Account registration + Google OAuth
    ├── pending/page.tsx              # Pending admin-approval holding screen
    ├── invite/[token]/page.tsx       # Single-use project invite acceptance (email or Google)
    ├── app/projects/                 # Lead & Developer workspace
    │   ├── page.tsx                  # Project directory
    │   ├── new/page.tsx              # Create project
    │   └── [id]/
    │       ├── overview/page.tsx     # Project KPIs & activity
    │       ├── sources/page.tsx      # Upload notes/PDF/VTT/images & monitor extraction jobs
    │       ├── documents/            # Document list + `[docId]/page.tsx` editor, SHA-256 send & PDF export
    │       ├── requirements/page.tsx # Versioned approved requirements & delivery marking
    │       ├── tasks/page.tsx        # Kanban task board
    │       ├── scope-check/page.tsx  # AI Scope Checker (`COVERED`, `NEW`, `CONFLICT`, `UNCLEAR`)
    │       ├── requests/page.tsx     # Feature Request review & Change Document conversion
    │       ├── messages/page.tsx     # Real-time Socket.IO chat (`GENERAL` & `TEAM`)
    │       └── members/page.tsx      # Team roster & single-use invite links
    ├── client/projects/              # Client portal
    │   ├── page.tsx                  # Client project list
    │   └── [id]/
    │       ├── documents/            # Sent/approved documents + `[docId]/page.tsx` Approve / Request Changes
    │       ├── progress/page.tsx     # Approved requirements delivery acceptance / issue reporting
    │       ├── requests/page.tsx     # Submit & track Feature Requests
    │       ├── assistant/page.tsx    # Dedicated Client AI Assistant page
    │       └── messages/page.tsx     # Real-time `GENERAL` project chat
    └── admin/                        # Platform Admin console
        ├── users/page.tsx            # Approve/suspend users & configure daily AI limits
        ├── projects/page.tsx         # View & archive/activate projects
        ├── ai-usage/page.tsx         # Token & request quota telemetry
        └── audit/page.tsx            # Platform audit log viewer
```

---

## Environment Variables Reference

Copy `.env.example` to `.env` inside `promise_ledger_frontend/`:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `BACKEND_URL` | **Yes** | `http://localhost:4000` | Server-side Next.js rewrite destination (`next.config.ts`) for `/api/:path*`. In Docker Compose, set to `http://backend:4000`. |
| `NEXT_PUBLIC_APP_NAME` | No | `PromiseLedger` | Public application display name |
| `NEXT_PUBLIC_SOCKET_URL` | **Yes** | `http://localhost:4000` | Browser-reachable Socket.IO server URL used by `lib/socket.ts` |
| `PLAYWRIGHT_BASE_URL` | Test only | `http://localhost:3000` | Target URL when running Playwright E2E tests |

> **Backend Secrets Note**: Authentication secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`), Google OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`), AI keys (`GEMINI_API_KEY`), and S3 keys live in **`PromiseLedger_Backend/.env`**, never in the frontend bundle.

---

## Google Cloud Console OAuth 2.0 Setup

Because `next.config.ts` rewrites `/api/:path*` to `BACKEND_URL`, the browser initiates Google Sign-In via `GET /api/v1/auth/google` on `http://localhost:3000` (`components/auth/google-auth-button.tsx`). This keeps the OAuth state cookie and session `httpOnly` cookies on the same origin (`localhost:3000`).

1. In [Google Cloud Console](https://console.cloud.google.com/), configure **APIs & Services -> OAuth consent screen** with scopes `openid`, `email`, `profile` (and add test users if in Testing mode).
2. Under **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID (Web application)**:
   - **Authorized JavaScript origins**: `http://localhost:3000`
   - **Authorized redirect URIs**: `http://localhost:3000/api/v1/auth/google/callback`
3. Fill the credentials in **`PromiseLedger_Backend/.env`**:
   ```env
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback
   ```
4. `GoogleAuthButton` automatically queries `GET /api/v1/auth/providers`. If credentials are not configured yet, clicking the button displays inline setup guidance instead of a broken redirect.

---

## Real-Time Socket.IO Messaging (`GENERAL` vs `TEAM`)

Live messaging is powered by `useProjectChatSocket` (`lib/socket.ts`) and rendered by `ProjectChatRoom` (`components/messaging/project-chat-room.tsx`) on both `/app/projects/[id]/messages` and `/client/projects/[id]/messages`.

### Connection & Auth Handshake

1. `useProjectChatSocket` loads initial message history via `GET /api/v1/projects/:id/messages?channel=...&limit=50`.
2. It fetches a short-lived (5-minute) handshake JWT from `GET /api/v1/auth/socket-token` and connects to `NEXT_PUBLIC_SOCKET_URL` (`http://localhost:4000`) with `withCredentials: true` and `auth: { token }`.
3. On an expired token (`UNAUTHORIZED` `connect_error`), the hook automatically fetches a fresh `/auth/socket-token` and retries.
4. Once connected, it emits `project:join` with `{ projectId, channel }`.

### Rooms, Presence, Typing & Fallback

- **`GENERAL` Room (`project:{projectId}:GENERAL`)**: Shared project chat visible to `LEAD`, `DEVELOPER`, and `CLIENT`.
- **`TEAM` Room (`project:{projectId}:TEAM`)**: Internal engineering channel visible only to `LEAD` and `DEVELOPER` (`allowTeamChannel={false}` in the Client Portal; the backend also enforces `FORBIDDEN` if a `CLIENT` attempts to join or read `TEAM`).
- **Live Presence & Typing**: Listens to `presence:update` (rendering online member badges via `StatusDot`) and `typing:update` (with 1.8s start throttle, 2.5s stop debounce, and 4s remote TTL).
- **Resilient REST Fallback**: If the socket is disconnected or `message:send` does not receive an acknowledgment within `6000ms`, `sendMessage()` transparently falls back to `POST /api/v1/projects/:id/messages`.

---

## AI Chatbot, Performative UI, Framer Motion & Lottie

### Context-Aware Floating AI Chatbot (`components/ai/floating-chatbot.tsx`)

Mounted globally in `components/providers.tsx`, the floating drawer automatically adapts to where the user is:

- **Product & Scope Guide Mode** (public pages, login, `/app/*`, `/admin/*`): Calls `POST /api/v1/ai/guide-chat` with the current `pathname` and recent conversation history. Answers workflow questions and renders clickable `suggestedActions` navigation buttons. Works even before sign-in and never accesses private DB records.
- **Client Project Assistant Mode** (whenever a `USER` navigates inside `/client/projects/[id]/*`): Automatically switches to the project's private Client AI Assistant (`POST /api/v1/projects/:id/chat`), backed strictly by approved/sent project items. Can render `SuggestedRequestCard` proposals that clients turn into formal Feature Requests in one click.

### Performative UI (`components/ui/performative.tsx`)

- Built with `performative-ui` (`0.7.0`) and harmonized in `app/globals.css` using `--pui-*` tokens mapped to PromiseLedger's editorial palette (`#14213D` ink, `#F7F8FA` page, `#2F45C5` signature, `#1F7A4D` approved).
- Exports `PerformativeBackdrop` (combining `Aurora` ambient blobs and an interactive `NodeGraphBackground`), `BeforeAfter`, `BigBack`, `ChatBubble`, `EyebrowPill`, `GlassCard`, `GradientText`, `PuiButton`, `Rotator`, `SlippyWords`, `Sparkle`, `StatCounter`, `StatusDot`, `StickyBanner`, `WibblingSpinner`, and `WordRoll`.

### Framer Motion (`components/ui/motion.tsx`)

- Provides `PageTransition`, `FadeIn`, `StaggerList`, `StaggerItem`, `HoverLift`, and `AnimatePresence` with a shared `[0.22, 1, 0.36, 1]` editorial easing curve.
- Every wrapper checks `useReducedMotion()` and degrades gracefully to standard `<div>` containers when reduced motion is enabled.

### Lottie Animations (`components/ui/lottie-player.tsx`)

- `LottiePlayer` dynamically fetches and caches JSON animations from `public/lottie/` after client mount:
  - `public/lottie/ai-extract.json`
  - `public/lottie/seal-approve.json`
  - `public/lottie/realtime-chat.json`
- Renders a clean placeholder during SSR (preventing server-side `window`/`document` errors) and stops animation playback when `prefers-reduced-motion` is active.

---

## Quickstart with Docker Compose

From the **repository root** (`PromiseLedger/`):

```bash
# 1. Create environment files
cp PromiseLedger_Backend/.env.example PromiseLedger_Backend/.env
cp promise_ledger_frontend/.env.example promise_ledger_frontend/.env

# 2. Start PostgreSQL (5432), Backend (4000), and Frontend (3000)
docker compose up --build

# 3. (Optional) Seed demo accounts and Acme Client Portal data
docker compose exec backend npm run prisma:seed
```

Open [http://localhost:3000](http://localhost:3000).

---

## Local Development Setup

Ensure the backend API is running on `http://localhost:4000` (see `PromiseLedger_Backend/README.md`).

```bash
cd promise_ledger_frontend

# 1. Install dependencies (npm or bun)
npm install

# 2. Configure environment
cp .env.example .env

# 3. Start Next.js development server (http://localhost:3000)
npm run dev
```

---

## Demo Accounts (`DemoPass123!`)

When the backend database is seeded (`npm run prisma:seed`), you can sign in at `http://localhost:3000/login` using **`DemoPass123!`**:

| Email | Role | Redirects To |
| --- | --- | --- |
| `lead@promiseledger.demo` | Project `LEAD` (Alex Mercer) | `/app/projects` |
| `dev@promiseledger.demo` | Project `DEVELOPER` (Samira Khan) | `/app/projects` |
| `client@promiseledger.demo` | Project `CLIENT` (Jordan Blake) | `/client/projects` |
| `admin@promiseledger.demo` | Platform `ADMIN` (System Admin) | `/admin/users` |
| `pending@promiseledger.demo` | `PENDING` user (Taylor Pending) | `/pending` |

---

## Linting, Production Build & Playwright E2E Tests

```bash
cd promise_ledger_frontend

# Run ESLint
npm run lint

# Build standalone production bundle & run
npm run build
npm start
```

### Running Playwright E2E Acceptance Tests

`e2e/acceptance.spec.ts` executes the full 7-step acceptance flow in headless Chromium (creating a project, inviting Client & Developer, accepting invites, running AI source extraction, sending & approving a SHA-256 document, verifying scope checks & tasks, and testing real-time messaging boundaries).

**Prerequisites**: Backend (`http://localhost:4000`, seeded PostgreSQL) and Frontend (`http://localhost:3000`) must both be running.

```bash
cd promise_ledger_frontend

# First-time browser install
npx playwright install chromium

# Run the full E2E acceptance suite
npx playwright test

# Open the HTML report after a run
npx playwright show-report
```
