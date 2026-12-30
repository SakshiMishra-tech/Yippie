# Yippie

**An intelligent multi-agent AI assistant workspace** powered by **Google Gemini**, **FastAPI**, **Supabase**, and **Tavily** for structured research, coding, writing, document analysis, and data analysis.

[![Repository](https://img.shields.io/badge/GitHub-SakshiMishra--tech%2FYippie-18181b?style=flat-square&logo=github)](https://github.com/SakshiMishra-tech/Yippie)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript)
![FastAPI](https://img.shields.io/badge/FastAPI-0.170-009688?style=flat-square&logo=fastapi)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20DB-3ecf8e?style=flat-square&logo=supabase)

---

## Overview

**Yippie** (formerly titled NEXORA AI during initial scaffolding) is a full-stack Agentic AI workspace featuring a clean obsidian dark theme (with full high-contrast light mode and responsive mobile/tablet layouts), live multi-agent orchestration, web-grounded research with clickable citations, real document extraction and Q&A, persistent Supabase chat history, and email-link authentication.

---

## Key Features

### Live Backend-Powered Features
- **5 Specialized AI Agents** (each with distinct system instructions and temperature):
  - **General Assistant** (`general`) — Everyday reasoning, planning, and Q&A
  - **Research Agent** (`research`) — Live **Tavily Web Search** + Gemini synthesis with clickable source citations
  - **Coding Agent** (`developer`) — Programming, debugging, architecture, and syntax-highlighted code blocks
  - **Writing Agent** (`document`) — Emails, documentation, editing, and document summarization
  - **Data Analysis Agent** (`automation`) — Structured analysis of CSV/XLSX tables and user-provided metrics
- **Conversational Memory & Language Continuity**
  - Sends chronological per-conversation history to FastAPI (capped at `20` messages / `24,000` chars while preserving the user's first question)
  - Preserves context when switching agents or models mid-conversation
  - Automatically replies in the user's language, including persistent Hinglish support
- **Live Gemini Model Switching**
  - Switches between verified Google Gemini models configured on the backend: `gemini-3.5-flash-lite` (default), `gemini-3.1-flash-lite`, and `gemini-3.6-flash`
  - Unsupported or unintegrated models are rejected server-side (`HTTP 400`)
- **File Upload & Document Analysis**
  - Supports **PDF, DOCX, TXT, CSV, and XLSX** (drag-and-drop or file picker, max `10 MB`)
  - Real byte-level upload progress bar, file type/size validation, and remove button
  - Server-side extraction via `pypdf`, `python-docx`, `csv`, and `openpyxl`
  - Authenticated uploads verified via Supabase JWT (`Authorization: Bearer <token>`)
  - Document context stays attached per conversation for follow-up questions across agents
- **Real Supabase Authentication & Persistent Chat History**
  - Email/password signup with **standard email confirmation link** (no OTP mock)
  - Strict login via `signInWithPassword()` (unverified accounts are blocked)
  - Protected routes, session restore on refresh, persistent conversation create/rename/delete/load backed by Supabase Row-Level Security (RLS)
- **Resilient FastAPI + Gemini Integration**
  - Bounded 3-attempt exponential backoff with jitter for transient `429`/`5xx` errors
  - Explicit request timeouts and disabled nested SDK retries
  - Secret redaction in server logs; all API keys stay exclusively server-side

### Workspace UI Modules
- **Research Workspace** (`/research`) — Dedicated topic search powered by live `/research/search` with Markdown/JSON export
- **Agent Monitor Panel** — Collapsible real-time execution monitor showing active agent, steps, tools, and latency
- **Responsive Themes** — Dark (obsidian), Midnight, and high-contrast Light mode with mobile/tablet drawer navigation
- **Automations & Activity** (`/automations`, `/activity`) — Interactive workflow builder (Trigger → AI Processing → Action) and activity log (note: workflow runs are client-side UI simulations; they do not execute external triggers)
- **Documents & Settings** (`/documents`, `/settings`) — Workspace settings, theme controls, and document library UI (live chat file analysis runs through the chat composer attachment flow)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, React Router 7, Lucide React, `react-markdown`, `remark-gfm`, `highlight.js` |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `google-genai`, `httpx`, `python-dotenv` |
| **Document Parsing** | `python-multipart`, `pypdf`, `python-docx`, `openpyxl` |
| **Auth & Database** | Supabase Auth (Email Confirmation Link), Supabase PostgreSQL with RLS, optional Supabase Storage |
| **Web Search** | Tavily Search API |
| **Deployment** | Frontend on **Vercel**, Backend on **Render** |

---

## Project Structure

```text
Yippie/
├── backend/
│   ├── main.py                # FastAPI app, Gemini agents, /chat, /research/search, /files/*
│   ├── file_service.py        # PDF, DOCX, TXT, CSV, XLSX validation & extraction
│   ├── search_service.py      # Tavily web search client & source formatting
│   ├── supabase_client.py     # Supabase client initialization
│   ├── requirements.txt       # Pinned Python dependencies for Render
│   ├── .env.example           # Backend environment variable template
│   └── .gitignore
├── src/
│   ├── components/            # Reusable chat, layout, auth, agent, automation & UI components
│   ├── context/               # AuthContext (Supabase Auth) & AppContext (chat, memory, docs)
│   ├── data/                  # Agent/model definitions & UI presets
│   ├── hooks/                 # Custom React hooks
│   ├── lib/                   # Supabase frontend client
│   ├── pages/                 # Route views (Auth, Chat, Agents, Research, Documents, Automations, Activity, Settings)
│   ├── services/              # apiClient, chatHistoryService, fileUploadService, researchService
│   ├── types/                 # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── vite.config.ts
├── vercel.json                # SPA rewrite config for React Router on Vercel
├── render.yaml                # Render Blueprint config for FastAPI backend
├── .env.example               # Frontend environment variable template
├── .gitignore
└── README.md
```

---

## Local Setup

### Prerequisites
- **Node.js** 18+ and `npm`
- **Python** 3.11+
- A **Supabase** project
- A **Google Gemini** API key
- A **Tavily** API key *(required for live Research Agent web search)*

### 1. Clone the Repository
```bash
git clone https://github.com/SakshiMishra-tech/Yippie.git
cd Yippie
```

### 2. Configure Frontend
```bash
npm install
cp .env.example .env
```
*(On Windows PowerShell, use `Copy-Item .env.example .env`.)*

Fill in `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_BASE_URL=http://localhost:8000
```

### 3. Configure Backend
```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Fill in `backend/.env`:
```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_SECONDS=25
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_KEY=your-supabase-anon-key
SUPABASE_STORAGE_BUCKET=nexora-documents
TAVILY_API_KEY=your-tavily-api-key
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### 4. Configure Supabase Database & Auth
1. In **Supabase → Authentication → Providers → Email**, keep **Confirm Email** enabled.
2. In **Supabase → Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:5173` *(update to your Vercel URL in production)*
   - Redirect URLs:
     - `http://localhost:5173/auth/callback`
     - `https://your-app.vercel.app/auth/callback`
3. In **Supabase → SQL Editor**, ensure these tables exist with RLS enabled:

```sql
-- Core chat persistence (required)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy "Users manage own conversations"
  on public.conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own messages"
  on public.messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Optional durable document persistence across backend restarts
create table if not exists public.documents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid null references public.conversations(id) on delete set null,
  filename text not null,
  file_type text not null,
  size_bytes bigint not null,
  storage_path text null,
  extracted_text text not null,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;

create policy "Users manage own documents"
  on public.documents for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```
4. *(Optional)* In **Supabase → Storage**, create a **private** bucket named `nexora-documents` for durable uploaded file storage.

### 5. Run Locally
**Terminal 1 — FastAPI Backend**
```bash
cd backend
.\venv\Scripts\Activate.ps1   # or source venv/bin/activate
uvicorn main:app --reload --port 8000
```

**Terminal 2 — React + Vite Frontend**
```bash
npm run dev
```

Open `http://localhost:5173`. Backend Swagger docs are available at `http://localhost:8000/docs`.

---

## Backend API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health check for Render |
| `GET` | `/agents` | Public | List registered agents & integration status |
| `GET` | `/models` | Public | List verified Google Gemini models |
| `POST` | `/chat` | Optional* | Run selected agent with history & document context (*JWT required if passing `file_ids`) |
| `POST` | `/research/search` | Public | Live Tavily web search + Gemini synthesis |
| `POST` | `/files/upload` | Bearer JWT | Upload, validate & extract PDF/DOCX/TXT/CSV/XLSX |
| `GET` | `/files` | Bearer JWT | List authenticated user's uploaded files |
| `DELETE` | `/files/{file_id}` | Bearer JWT | Delete authenticated user's uploaded file |

---

## Deployment

### 1. Deploy Backend on Render
This repo includes [render.yaml](render.yaml).
1. Sign in to [Render](https://render.com) and create a **New Web Service** (or Blueprint) connected to `SakshiMishra-tech/Yippie`.
2. Configure:
   - **Root Directory**: `backend`
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/health`
3. Add environment variables in Render Dashboard:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (`gemini-3.5-flash-lite`)
   - `SUPABASE_URL`
   - `SUPABASE_KEY` *(public anon key; do not expose secrets in frontend)*
   - `TAVILY_API_KEY`
   - `ALLOWED_ORIGINS` *(set to your Vercel URL once deployed, e.g., `https://yippie.vercel.app`)*
   - *(Optional)* `ALLOWED_ORIGIN_REGEX` (e.g., `https://yippie-.*\.vercel\.app` for preview deployments)
4. Copy your deployed Render backend URL (e.g., `https://yippie-ai-backend.onrender.com`).

### 2. Deploy Frontend on Vercel
This repo includes [vercel.json](vercel.json) for SPA client-side routing.
1. Sign in to [Vercel](https://vercel.com) and import `SakshiMishra-tech/Yippie`.
2. Framework preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
3. Add environment variables in Vercel Dashboard:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` *(public anon key only)*
   - `VITE_API_BASE_URL` *(your Render backend URL, no trailing slash)*
4. Deploy and copy your Vercel URL.
5. **Finalize cross-origin settings:**
   - Update `ALLOWED_ORIGINS` (or `FRONTEND_URL`) on **Render** to include your Vercel URL, then redeploy Render.
   - Add your Vercel URL and `https://<your-domain>/auth/callback` to **Supabase → Authentication → URL Configuration**.

---

## Security Notes

- **Never commit `.env` files** — `.env`, `.ENV`, `backend/.env`, `backend/venv/`, and `node_modules/` are ignored via `.gitignore`.
- **Never use the Supabase `service_role` key** in frontend code (`VITE_*` variables are bundled publicly into the browser).
- Keep `GEMINI_API_KEY` and `TAVILY_API_KEY` strictly in `backend/.env` / Render environment variables.
- Run `npm run typecheck && npm run build` before deploying frontend updates.

---

## License

Private / personal project. Update this section with your preferred open-source license before public distribution.
