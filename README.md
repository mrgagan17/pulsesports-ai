# PulseSports AI — AI-Powered Live Sports Tracker

A production-ready full-stack **AI-Powered Live Sports Tracker** built with **Next.js (App Router, TypeScript)**, **MySQL + Prisma ORM**, **NextAuth.js v5**, **Tailwind CSS + Recharts**, **Server-Sent Events (SSE)**, and a multi-agent **LangGraph.js Sports Intelligence Engine**.

---

## Architecture Overview

```mermaid
flowchart LR
    Client["Next.js App Router UI<br/>(Dashboard, Match Center, Standings, Ask Analyst)"]
    SSE["/api/stream/scores<br/>Server-Sent Events (5s push)"]
    API["Next.js Route Handlers<br/>(/api/sports/*, /api/agents/*, /api/user/*)"]
    Cache["Smart 2-Tier TTL Cache<br/>L1 Memory + Coalescing -> L2 MySQL CachedFixture"]
    Provider["SportsDataService Adapters<br/>ESPN (Free Real) | Mock Simulator | API-SPORTS | football-data.org"]
    Agents["LangGraph.js Agentic Engine<br/>Scout | Live Momentum | RAG Query | Game-Day Digest"]
    LLM["Configurable LLM Router<br/>Ollama (Local) | OpenAI | Google Gemini | Deterministic Fallback"]
    DB[("MySQL 8 (Prisma ORM)<br/>Users, FavoriteTeams, SavedMatches,<br/>CachedFixtures, AgentReports, AlertLogs")]

    Client <-->|SSE Live Stream| SSE
    Client <-->|REST / JSON| API
    SSE --> Cache
    API --> Cache
    API --> Agents
    Cache <--> Provider
    Cache <--> DB
    Agents <--> Provider
    Agents <--> DB
    Agents <--> LLM
```

---

## Folder Structure

```text
├── docker-compose.yml              # MySQL 8.4 service
├── prisma/
│   ├── schema.prisma               # Users, Auth, FavoriteTeams, FavoritePlayers, SavedMatches, CachedFixtures, AgentReports, AlertPreferences, AlertLogs
│   └── seed.ts                     # Idempotent demo user, favorites, digest, and alerts
├── src/
│   ├── auth.ts                     # NextAuth v5 (Google, GitHub, Email/Password Credentials + PrismaAdapter)
│   ├── middleware.ts               # Security headers & SSE cache headers
│   ├── app/
│   │   ├── page.tsx                # Live Dashboard & Morning Digest Banner
│   │   ├── login/page.tsx          # Email/Password + OAuth login/registration
│   │   ├── matches/[id]/page.tsx   # Match Center (Win Prob Chart, Timeline, Lineups, H2H, AI Scout)
│   │   ├── standings/page.tsx      # Interactive Standings & Player Radar Profile Drawer
│   │   ├── profile/page.tsx        # Favorite Teams/Players & Notification Preferences
│   │   └── api/                    # Auth, Sports, Simulator, SSE Stream, Agents, Cron, User routes
│   ├── components/                 # Modular React components + Recharts visualizations
│   └── lib/
│       ├── prisma.ts               # Prisma singleton + safe availability check
│       ├── rate-limit.ts           # Sliding-window API rate-limit protector
│       ├── sports/                 # Types, 2-tier Smart Cache, Mock Live Simulator, ESPN/API-SPORTS adapters, SportsDataService
│       └── agents/                 # LLM router (Ollama/OpenAI/Gemini/Fallback), LangChain tools, Scout/Momentum/Query/Digest agents
```

---

## Quick Start

### 1. Configure Environment
```bash
cp .env.example .env
```
By default, `SPORTS_PROVIDER="mock"` runs the **Mock Live Game Simulator** so live ticking clocks, goals, red cards, scoring runs, and momentum shifts work immediately offline or in demo mode. Switch `SPORTS_PROVIDER="espn"` for live ESPN public endpoints (or `"api-sports"` / `"football-data"` with keys).

For the AI layer, `AI_PROVIDER="auto"` automatically detects `OPENAI_API_KEY`, `GOOGLE_API_KEY`, or a running local **Ollama** instance (`http://localhost:11434`), falling back seamlessly to the deterministic tactical engine if none are configured.

### 2. Start MySQL & Migrate
Use Docker (`docker compose up -d`) OR point `DATABASE_URL` in `.env` to your local MySQL / XAMPP / MySQL Workbench instance (`mysql://root:yourpassword@localhost:3306/sportsai`):
```bash
docker compose up -d
npm install
npx prisma generate
npx prisma db push
npm run db:seed
```

### 3. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.
- Demo Credentials: `demo@sportsai.dev` / `demo1234`

### 4. Verification Commands
```bash
npm run typecheck
npm test
npm run build
```

---

## Hosting & Production Deployment

You can host this app for free or low cost on **Vercel** + a managed **MySQL** database (**Aiven**, **Railway**, **PlanetScale**, or **TiDB Serverless**):

1. Push this repository to GitHub.
2. Create a managed MySQL database and copy its `DATABASE_URL` (`mysql://USER:PASS@HOST:PORT/DB`).
3. Import the repo into **Vercel** and configure environment variables:
   - `DATABASE_URL`: your hosted MySQL connection string
   - `AUTH_SECRET`: a strong 32+ character random string (`openssl rand -base64 32`)
   - `AUTH_URL`: your live site URL (e.g. `https://your-app.vercel.app`)
   - `SPORTS_PROVIDER`: `espn`
   - `CRON_SECRET`: random secret for `/api/cron/digest`
   - Optional: `GOOGLE_API_KEY` or `OPENAI_API_KEY` for cloud LLM reasoning, and `AUTH_GOOGLE_ID` / `AUTH_GITHUB_ID` for OAuth.
4. Push the Prisma schema to your hosted MySQL database once:
   ```bash
   npx prisma db push
   ```
5. Verify deployment health at `GET /api/health`.

---

## Autonomous AI Agents

1. **Scout & Match Analyst Agent (`/api/agents/scout`)**: LangGraph `StateGraph` with tool calling (`getTeamForm`, `getHeadToHead`, `getPlayerStats`, `getInjuries`) generating Pre-Match Tactical Briefings persisted to `AgentReport`.
2. **Live Commentary & Momentum Agent (`/api/agents/commentary` & SSE hook)**: Detects red cards, scoring runs, goals, and comebacks in real time, pushing tactical commentary via SSE and logging `AlertLog` entries.
3. **Natural Language Sports Query Agent ("Ask the Analyst" `/api/agents/ask`)**: Conversational RAG + tool-calling agent rendering inline comparison tables and Recharts charts.
4. **Autonomous Game-Day Digest Agent (`/api/cron/digest`)**: Secured by `Authorization: Bearer <CRON_SECRET>`, checks favorite teams each morning, computes standings stakes, and saves briefings to MySQL.
