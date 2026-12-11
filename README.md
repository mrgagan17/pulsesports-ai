# PulseSports AI — AI-Powered Live Sports Tracker

A full-stack **AI-Powered Live Sports Tracker** built with **Next.js (App Router, TypeScript)**, **MySQL + Prisma ORM**, **NextAuth.js v5**, **Tailwind CSS + Recharts**, **Server-Sent Events (SSE)**, and a multi-agent **LangGraph.js Sports Intelligence Engine**.

---

## Key Features

- **Live Scoreboard & Match Broadcast Stage:** Real-time score updates pushed over SSE (`/api/stream/scores`), filterable by sport, league (`EPL`, `UCL`, `La Liga`, `NBA`, `NFL`), status (`LIVE` / `UPCOMING` / `FINISHED`), and `"My Teams Only"`.
- **Match Center (`/matches/[id]`):** Live scores, Recharts win-probability trajectory chart, play-by-play timeline, lineups, injury reports, head-to-head history, and AI Scout briefings.
- **Standings & Player Analytics (`/standings`):** Interactive league tables with W/D/L form badges, point/goal differentials, and clickable player profile drawers with Recharts Radar & Bar charts.
- **Role-Based Access Control:**
  - **Public (No Login):** Live scores, public match details, league standings, and player analytics.
  - **Signed-In Members:** Favorite teams & players (`/profile`), saved matches, notification preferences & alert logs, Personalized Game-Day Digest, AI Scout Briefings, and the **Ask the Analyst** chat sidebar.
- **Smart Two-Tier Caching:** L1 in-memory TTL cache + concurrent request coalescing backed by L2 MySQL (`CachedFixture`) so multiple viewers share a single upstream API call.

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
├── docker-compose.yml              # MySQL 8.4 container setup
├── prisma/
│   ├── schema.prisma               # MySQL schema (User, Account, Session, FavoriteTeam, FavoritePlayer, SavedMatch, CachedFixture, AgentReport, AlertPreference, AlertLog)
│   └── seed.ts                     # Idempotent seed script (demo user, favorites, digest, sample alert)
├── src/
│   ├── auth.ts                     # NextAuth v5 (Google, GitHub, Email/Password Credentials + PrismaAdapter)
│   ├── middleware.ts               # Security headers & SSE cache headers
│   ├── app/
│   │   ├── page.tsx                # Live Scoreboard & Match Broadcast Stage
│   │   ├── login/page.tsx          # Email/Password + OAuth Sign In / Registration
│   │   ├── matches/[id]/page.tsx   # Match Center (Win Prob Chart, Timeline, Lineups, H2H, AI Scout)
│   │   ├── standings/page.tsx      # League Standings & Player Radar Drawer
│   │   ├── profile/page.tsx        # Protected User Profile, Favorite Teams/Players & Alert Logs
│   │   └── api/                    # Auth, Health, Sports, Simulator, SSE Stream, Agents, Cron, User routes
│   ├── components/                 # Modular React components + Recharts visualizations
│   └── lib/
│       ├── env.ts                  # Validated environment & provider configuration
│       ├── prisma.ts               # Prisma singleton + fast TCP/DB reachability check
│       ├── rate-limit.ts           # Sliding-window API rate limiter
│       ├── sports/                 # Types, 2-tier Smart Cache, ESPN/API-SPORTS adapters, Mock Live Simulator, SportsDataService
│       └── agents/                 # LLM router (Ollama/OpenAI/Gemini/Fallback), LangChain tools, Scout/Momentum/Query/Digest agents
```

---

## Quick Start

### 1. Configure Environment
```bash
cp .env.example .env
```
- By default, `SPORTS_PROVIDER="espn"` fetches **free real-world live scores, standings, and match details** from ESPN's public API (no key required). To test offline with simulated live clocks and goals, set `SPORTS_PROVIDER="mock"` and `NEXT_PUBLIC_ENABLE_SIMULATOR="true"`.
- For AI reasoning, `AI_PROVIDER="auto"` automatically uses `OPENAI_API_KEY`, `GOOGLE_API_KEY`, or local **Ollama** (`http://localhost:11434`), falling back to the built-in deterministic engine if none are configured.
- **Note on MySQL passwords:** If your `DATABASE_URL` password contains special characters like `@`, URL-encode them (e.g., `@` -> `%40`).

### 2. Start MySQL & Push Schema
Use Docker (`docker compose up -d`) **or** connect to your local MySQL instance (`CREATE DATABASE sportsai;` first):
```bash
docker compose up -d
npm install
npx prisma generate
npx prisma db push
npm run db:seed
```
*(Optional: run `npx prisma studio` to view and edit MySQL tables visually at `http://localhost:5555`.)*

### 3. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.
- Seeded Demo Account (if you ran `npm run db:seed`): `demo@sportsai.dev` / `demo1234`

### 4. Verification Commands
```bash
npm run typecheck
npm test
npm run build
```

---

## Autonomous AI Agents

1. **Scout & Match Analyst Agent (`/api/agents/scout`)**: LangGraph `StateGraph` with tool calling (`getTeamForm`, `getHeadToHead`, `getPlayerStats`, `getInjuries`) generating Pre-Match Tactical Briefings persisted to `AgentReport`.
2. **Live Commentary & Momentum Agent (`/api/agents/commentary` & SSE hook)**: Detects momentum swings (goals, red cards, scoring runs) and logs `AlertLog` entries.
3. **Natural Language Sports Query Agent ("Ask the Analyst" `/api/agents/ask`)**: Conversational RAG + tool-calling agent rendering inline comparison tables and Recharts charts.
4. **Autonomous Game-Day Digest Agent (`/api/cron/digest`)**: Secured by `Authorization: Bearer <CRON_SECRET>`, checks favorite teams each morning, calculates standings stakes, and stores briefings in MySQL.

---

## Hosting & Production Deployment

Host on **Vercel** + a managed **MySQL** database (**Aiven**, **Railway**, or **TiDB Serverless**):

1. Push this repository to GitHub.
2. Create a managed MySQL database and copy its `DATABASE_URL` (`mysql://USER:PASS@HOST:PORT/DB`).
3. Import the repository into **Vercel** and set these Environment Variables:
   - `DATABASE_URL`: your hosted MySQL connection string
   - `AUTH_SECRET`: a strong 32+ character random string (`openssl rand -base64 32`)
   - `AUTH_URL`: your live URL (e.g. `https://your-app.vercel.app`)
   - `SPORTS_PROVIDER`: `espn`
   - `CRON_SECRET`: strong random secret for `/api/cron/digest`
   - Optional: `GOOGLE_API_KEY` or `OPENAI_API_KEY` for cloud LLM reasoning, and `AUTH_GOOGLE_ID` / `AUTH_GITHUB_ID` for OAuth login.
4. Push the Prisma schema to your hosted MySQL database once:
   ```bash
   npx prisma db push
   ```
5. Verify deployment health at `GET /api/health`.
