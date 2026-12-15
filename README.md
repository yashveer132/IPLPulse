<h1 align="center">IPLPulse</h1>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-blue" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-purple" alt="Vite 8" />
  <img src="https://img.shields.io/badge/MUI-v9-blue" alt="Material UI v9" />
  <img src="https://img.shields.io/badge/React_Query-v5-red" alt="TanStack React Query v5" />
  <img src="https://img.shields.io/badge/Express-5-black" alt="Express 5" />
  <img src="https://img.shields.io/badge/Prisma-5-purple" alt="Prisma ORM" />
  <img src="https://img.shields.io/badge/Supabase-Postgres-green" alt="Supabase PostgreSQL" />
  <img src="https://img.shields.io/badge/Node.js-ESM-green" alt="Node.js" />
</p>

<p align="center">
  <b>Live Application</b>: <a href="https://ipl-pulse.netlify.app/" target="_blank" rel="noopener noreferrer">ipl-pulse.netlify.app</a>
</p>

<p align="center">
  IPLPulse is a full-stack IPL analytics and franchise intelligence platform for exploring auction datasets, evaluating player ROI and value rankings, analyzing venue mastery, inspecting batter-vs-bowler head-to-head matchups, browsing season-on-season statistics, tracing historical flashpoints, and checking all-time tournament records.
</p>

---

<h2 align="center">Screenshots</h2>

<p align="center">
  <img src="screenshots/dashboard.png" width="90%" alt="Dashboard Overview" /><br/><br/>
  <img src="screenshots/auction.png" width="90%" alt="Auction Explorer" /><br/><br/>
  <img src="screenshots/flashpoints.png" width="90%" alt="Historical Archive" /><br/><br/>
  <img src="screenshots/venue.png" width="90%" alt="Venue Mastery" /><br/><br/>
  <img src="screenshots/seasons.png" width="90%" alt="Season Intelligence" />
</p>

---

<h2 align="center">Dataset Scale & Metrics</h2>

IPLPulse is backed by a relational PostgreSQL dataset compiled from IPL auction registers, Cricsheet ball-by-ball match records, and curated historical flashpoints:

* **19 IPL Seasons** (2008 – 2026 match records; 10 auction seasons from 2013 – 2022)
* **15 Franchises** (current and historical IPL teams)
* **1,243 Matches** (ingested match summaries and toss/margin metadata)
* **1,453 Players** (with **1,025** mapped player name aliases)
* **968 Auction Entries** (historical bids, base/sold prices, retention flags, and unsold registers)
* **27,068 Player Match-Performance Logs** (per-match batting, bowling, and fielding records)
* **3,349 Player Season Stat Records** & **163 Franchise Season Stat Records**
* **30,499 Head-to-Head Records** (batter-vs-bowler matchups with phase and dismissal breakdowns)
* **7,919 Venue Mastery Records** (stadium-specific batting, bowling, fielding, and match logs)
* **799 Situational ("Crazy") Stat Profiles** (chases, death overs, and powerplay splits)
* **47 Historical Flashpoints** (linked to **17** archive entities and **21** causal relationships)

---

<h2 align="center">Tech Stack</h2>

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19 (`^19.1.0`), Vite 8 (`^8.0.12`), Material UI v9 (`^9.1.0`), Emotion, Framer Motion (`^12.40.0`), React Router v7 |
| **State & Data** | TanStack React Query v5 (`^5.101.0`), Axios (`^1.17.0`) |
| **Visualizations & Export** | Recharts (`^3.8.1`), `react-force-graph-2d` (`^1.29.1`), custom SVG/MUI causal timelines, SheetJS (`xlsx` `^0.18.5`) |
| **Backend** | Node.js (ESM), Express 5 (`^5.2.1`), `node-cache` (`^5.1.2`), Helmet, CORS, `express-rate-limit`, `compression`, Morgan |
| **Database & ORM** | Supabase (PostgreSQL with PgBouncer pooling), Prisma ORM (`^5.22.0`), `@supabase/supabase-js` |
| **ETL Tooling** | `csv-parse`, `glob`, `string-similarity` |

---

<h2 align="center">System Architecture & Data Flow</h2>

```mermaid
graph TD
    User([User]) -->|Interacts| RC[React Components]
    RC -->|Uses Query Hook| RQ[TanStack React Query]
    RQ -->|Cache Miss| ASL[Axios API Client]
    ASL -->|HTTP GET /api/v1/*| EX[Express 5 Backend]

    EX -->|1. Check Cache| NC{Node Cache - 6h TTL}
    NC -->|Cache Hit| EX

    NC -->|Cache Miss| EX
    EX -->|2. Query DB| PR[Prisma Client]
    PR -->|SQL Query| SB[(Supabase PostgreSQL)]
    SB -->|Returns Records| PR
    PR -->|Return Data| EX
    EX -->|3. Store in Cache| NC

    EX -->|HTTP Response| ASL
    ASL -->|Response Data| RQ
    RQ -->|Cached Data| RC
```

### Request & Caching Pipeline
1. **Client Layer**: React components fetch data through TanStack React Query hooks (`frontend/src/hooks/`), which provide request deduplication and client-side caching.
2. **API Client**: On a client cache miss, Axios (`frontend/src/api/apiClient.js`) sends requests to `/api/v1`.
3. **Security & Compression**: Express applies `helmet`, `cors`, `compression`, and `express-rate-limit` on `/api`.
4. **Server Cache**: All `/api/v1` routes except `/health` pass through `cacheMiddleware(21600)` (6-hour in-memory `node-cache` TTL).
5. **Database Layer**: On a server cache miss, Prisma executes queries against Supabase PostgreSQL via PgBouncer connection pooling.

---

<h2 align="center">Application Pages & Features</h2>

Navigation is organized in `frontend/src/components/common/Sidebar.jsx` and `frontend/src/routes.jsx`:

### 1. Explore
* **Home (`/` & `/franchises`)**: Central dashboard with global search autocomplete, discovery insights, trivia, and record highlights.
* **Season Intelligence (`/seasons/intelligence`)**: Season-by-season tournament trends, champions, award winners, and comparisons.
* **All-Time Records (`/rankings/leaderboards`)**: Global leaderboards for career runs, wickets, strike rates, and economy rates.

### 2. Player & Matchup Lab
* **Player Intelligence (`/analytics/player-intelligence`, `/analytics/player-intelligence/:id`, `/players/:id`)**: Career trajectories, Player DNA, legacy scores, impact differentials, historical rankings, similar players, and situational ("crazy") stats.
* **Head-to-Head (`/analytics/head-to-head`)**: Batter-vs-bowler matchup analyzer with phase, season, and dismissal breakdowns.
* **Venue Mastery (`/analytics/venue-mastery`)**: Stadium-specific batting/bowling dominance, win ratios, and match logs.
* **Milestone Explorer (`/analytics/milestone-explorer`)**: Fastest milestone curves and career landmark tracking backed by precomputed milestone data.

### 3. Auctions & Value
* **Auction Explorer (`/players`)**: Historical auction browser with filters by season, franchise, role, and sold price, plus `.xlsx` spreadsheet export.
* **Player Value & ROI (`/analytics/player-value`, `/analytics/player-value/:id`)**: Value rankings and per-player ROI diagnostics comparing auction cost against on-field output.
* **Best Purchases (`/rankings/best-purchases`)**: Most cost-efficient signings ranked by cost-per-run, cost-per-wicket, and Franchise Auction IQ.

### 4. History & Rivalries
* **IPL Flashpoints (`/flashpoints`, `/flashpoints/:id`, `/entities/:id`)**: Chronological archive of 47 pivotal IPL moments with connected entity profiles and a `CausalHistoryEngine` / `react-force-graph-2d` relationship graph.
* **Compare Franchises (`/franchises/compare`)**: Side-by-side comparison of franchise titles, win-loss records, and head-to-head history.

### 5. Franchises
* **Franchise Dashboards (`/franchises/:id`)**: Per-franchise intelligence views featuring season-by-season squads, franchise legends, rivalries, home fortress records, and auction intelligence.

---

<h2 align="center">Repository Structure</h2>

```text
IPLPulse/
├── backend/
│   ├── data/
│   │   ├── etl/                    # Multi-stage data ingestion & analytics scripts (01–09 + precompute)
│   │   ├── entities.json           # Archive entity definitions
│   │   ├── flashpoints.json        # Historical flashpoint events
│   │   └── flashpoint_entity_connections.json
│   ├── prisma/
│   │   └── schema.prisma           # 17 PostgreSQL models
│   ├── src/
│   │   ├── config/                 # env, db, supabase configuration
│   │   ├── controllers/            # Route handlers
│   │   ├── data/                   # milestones_cache.json
│   │   ├── middleware/             # cacheMiddleware (6h), errorHandler, notFound
│   │   ├── routes/                 # /api/v1 route definitions
│   │   ├── services/               # Business logic & Prisma queries
│   │   ├── utils/                  # ApiError, ApiResponse, asyncHandler, math, searchHelpers
│   │   ├── app.js                  # Express app configuration
│   │   └── server.js               # Entry point
│   ├── package.json
│   └── vercel.json                 # Vercel deployment config
├── frontend/
│   ├── public/                     # Static assets & Netlify _redirects
│   ├── src/
│   │   ├── api/                    # Axios client & domain API modules
│   │   ├── components/             # charts, common, flashpoints, franchise, player
│   │   ├── config/                 # appConfig.js
│   │   ├── constants/              # Franchise metadata & manual player aliases
│   │   ├── hooks/                  # React Query hooks
│   │   ├── layouts/                # MainLayout.jsx
│   │   ├── pages/                  # Route page components
│   │   ├── theme/                  # MUI theme configuration
│   │   ├── utils/                  # Helper utilities
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── routes.jsx
│   ├── package.json
│   └── vite.config.js              # Vite + Brotli compression config
├── screenshots/                    # UI screenshots
└── README.md
```

---

<h2 align="center">Backend API Overview (`/api/v1`)</h2>

| Route Prefix | Purpose |
| :--- | :--- |
| `/api/v1/health` | Service health check (uncached) |
| `/api/v1/players` | Player search, profiles, career stats, and auction history |
| `/api/v1/franchises` | Franchise directory, comparison, season squads, legends, rivalries, home fortress, and auction intelligence |
| `/api/v1/auctions` | Auction entries, search suggestions, and available auction seasons |
| `/api/v1/rankings` | Greatest purchases, biggest bargains, biggest disasters, and Franchise Auction IQ |
| `/api/v1/seasons` | Season list and per-year season intelligence |
| `/api/v1/records` | Tournament record categories and leaderboards |
| `/api/v1/flashpoints` | Historical flashpoints, analytics, collections, search, and causal graphs |
| `/api/v1/entities` | Archive entity directory and detail profiles |
| `/api/v1/analytics` | Team development, retentions, franchise intelligence/trends, player value, fastest milestones, H2H, venue mastery, crazy stats, similar players, legacy score, player DNA, and career trajectory |

---

<h2 align="center">Database Schema</h2>

The PostgreSQL database is managed via Prisma (`backend/prisma/schema.prisma`) across **17 relational models** covering:
* **Core Entities**: Franchises, players, player name aliases, and match records
* **Auction & Performance Stats**: Historical auction entries, per-match logs, and player/franchise season aggregations
* **Derived Intelligence**: Franchise analytics, player value/ROI profiles, head-to-head matchups, venue mastery, and situational splits
* **Historical Archive**: Flashpoints, archive entities, and causal relationship mappings

---

<h2 align="center">Custom ETL & Data Ingestion Pipeline</h2>

Located in `backend/data/etl/`, the pipeline processes raw Cricsheet match data and auction CSVs into PostgreSQL:

1. `01-import-franchises.js` — Seeds franchise metadata, colors, titles, and home grounds.
2. `02-import-auctions.js` — Parses auction CSVs (`utils/parseAuctionCsv.js`) for bid prices, status, and retention metadata.
3. `03-import-matches.js` — Ingests Cricsheet match and ball-by-ball records (`utils/parseCricsheet.js`).
4. `04-compute-season-stats.js` — Aggregates player season stats.
5. `05-compute-franchise-stats.js` — Aggregates franchise season stats.
6. `06-compute-roi-scores.js` — Computes auction ROI, value scores, and player/franchise analytics.
7. `07-compute-advanced-analytics.js` — Generates head-to-head and venue mastery records.
8. `08-compute-crazy-stats.js` — Computes situational stats (chases, death overs, powerplay).
9. `08-map-player-aliases.js` & `09-manual-alias-patch.js` — Maps player name variations using `string-similarity` and `config/manual-aliases.json`.
10. `09-validation-report.js` — Validates ingested and computed dataset integrity.
11. `precompute-milestones.js` — Generates `backend/src/data/milestones_cache.json` for fast milestone curve queries.

---

<h2 align="center">Local Development Setup</h2>

### Prerequisites
* **Node.js** (v18+ recommended; tested on Node.js v24)
* **PostgreSQL** / **Supabase** database instance

### 1. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` with:
```env
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:5173
DATABASE_URL="postgresql://..."
SUPABASE_URL="https://..."
SUPABASE_ANON_KEY="..."
SUPABASE_SERVICE_ROLE_KEY="..."
```

Generate the Prisma client, push the schema, and start the dev server:
```bash
npm run db:generate
npm run db:push
npm run dev
```

To run the core ETL pipeline (steps `01`–`07`):
```bash
npm run etl
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

Create `frontend/.env` (optional for local proxy, required for standalone API host):
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

Start the Vite dev server:
```bash
npm run dev
```

### Linting & Formatting
Both `backend/` and `frontend/` include ESLint and Prettier scripts:
```bash
npm run lint
npm run format:check
```

---

<h2 align="center">Deployment & Hosting</h2>

* **Frontend**: Deployed on **Netlify** (`frontend/public/_redirects` for SPA routing, Vite Brotli compression).
* **Backend**: Deployed on **Vercel** (`backend/vercel.json`).
* **Database**: Hosted on **Supabase (PostgreSQL)** with PgBouncer connection pooling.
