# Nirvoy Protocol

Nirvoy is a student-first classroom justice and safety platform. It brings six focused missions into one web application: anonymous reporting, accessible seating, evidence-backed study planning, incident analytics, realtime emergency response, and rulebook-based fact checking.

The repository is organized as an npm workspace with a React client and a Node.js/Express server. MongoDB stores operational data, WebSockets deliver live SOS events, IndexedDB supports offline emergency submission, and optional Groq and local embedding models power the AI-assisted features.

## Table of contents

- [Mission overview](#mission-overview)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment configuration](#environment-configuration)
- [MongoDB setup](#mongodb-setup)
- [Running the project](#running-the-project)
- [Feature implementation](#feature-implementation)
- [API reference](#api-reference)
- [Database design](#database-design)
- [Security and privacy](#security-and-privacy)
- [Testing and quality checks](#testing-and-quality-checks)
- [Production deployment](#production-deployment)
- [Current implementation boundaries](#current-implementation-boundaries)
- [Project structure](#project-structure)

## Mission overview

| Mission | Purpose | Main implementation |
|---|---|---|
| **ShadowStrike** | Submit and review encrypted, identity-detached complaints | React, Express, MongoDB, bcrypt, HMAC, AES-256-GCM, Multer |
| **ClearSight** | Generate accessible classroom seating arrangements | React, browser-side heuristic optimization, drag and drop, LocalStorage |
| **StudyShield AI** | Validate syllabus topics and build an exam countdown | React, Express, Groq or local fallback, 128D retrieval, calendar export |
| **JusticeLedger** | Turn repeated anonymous incidents into aggregate evidence | React/SVG analytics, Express, MongoDB, duplicate fingerprints, CSV export |
| **RescueFlare** | Send realtime and offline-ready school SOS signals | React, IndexedDB, Express, MongoDB, WebSockets, retry backoff |
| **TruthLens** | Check claims against authoritative school rules | Hybrid lexical/vector retrieval, MongoDB, MiniLM embeddings, optional Groq |

## Architecture

```mermaid
flowchart LR
    Browser[React + Vite client]
    API[Express REST API]
    WS[WebSocket server]
    DB[(MongoDB)]
    Vector[Vector retrieval]
    AI[Groq or local fallback]
    Storage[LocalStorage + IndexedDB]

    Browser -->|HTTPS /api| API
    Browser <-->|wss /ws/rescue| WS
    Browser --> Storage
    API --> DB
    API --> Vector
    Vector --> DB
    API --> AI
```

### Request flow

1. `client/src/main.jsx` mounts the React portal.
2. `client/src/Portal.jsx` selects a mission using hash routes such as `#/shadowstrike` and `#/truthlens`.
3. Axios sends REST requests to `/api`.
4. During development, Vite proxies `/api` to `http://127.0.0.1:5000`.
5. Express validates the request and delegates it to a mission controller or service.
6. Mongoose reads or writes MongoDB records.
7. RescueFlare additionally broadcasts updates over `/ws/rescue`.
8. AI features use Groq when configured and deterministic local fallbacks when it is unavailable.

## Technology stack

### Frontend

- React 19 and React DOM
- Vite 8
- Axios
- React Hot Toast
- React Icons
- Tailwind CSS packages and the Vite plugin
- Mission-specific CSS and responsive layouts
- Browser LocalStorage, IndexedDB, FileReader, Web Audio, vibration, and printing APIs

### Backend

- Node.js with CommonJS modules
- Express 5
- MongoDB and Mongoose
- `ws` for WebSocket communication
- Multer for memory-buffered uploads
- bcrypt for slow secret hashing
- Node.js `crypto` for HMAC, SHA-256, random IDs, and AES-256-GCM
- `pdf-parse` for text extraction
- Cloudinary SDK configuration for the extended evidence model

### AI and retrieval

- Groq SDK for optional LLM extraction and grounded answers
- `@xenova/transformers`
- `Xenova/all-MiniLM-L6-v2` for 384-dimensional local embeddings
- MongoDB Atlas Vector Search when available
- In-process cosine and lexical ranking as a fallback
- Deterministic 96D and 128D hash embeddings for lightweight mission-specific matching

## Prerequisites

- **Node.js:** `^20.19.0` or `>=22.12.0`
- **npm:** included with Node.js
- **MongoDB:** MongoDB Atlas is recommended; a local replica set can also be used
- **Git:** recommended for cloning and development
- **Groq API key:** optional; local deterministic fallbacks are available
- **Cloudinary account:** required by the complete database initialization configuration, although the current complaint upload flow keeps sanitized evidence in server memory

## Installation

Clone the repository and install all workspace dependencies from the root:

```bash
git clone <repository-url>
cd project-nirvoy
npm install
```

The root `package.json` uses npm workspaces, so one `npm install` installs the root, client, and server dependencies.

Create the server environment file:

```powershell
Copy-Item server/.env.example server/.env
```

On macOS or Linux:

```bash
cp server/.env.example server/.env
```

Fill the environment variables before initializing the database or using protected features.

## Environment configuration

### Required server variables

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime mode, normally `development` or `production` |
| `PORT` | Express port; defaults to `5000` |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB_NAME` | Database name; defaults to `nirvoy` |
| `JWT_ACCESS_SECRET` | Access-token secret reserved by the database/auth layer |
| `JWT_REFRESH_SECRET` | Refresh-token HMAC secret |
| `ROLL_HASH_PEPPER` | Pepper added before bcrypt-hashing student credentials |
| `ROLL_FINGERPRINT_SECRET` | HMAC key for roll and secret-roll lookup fingerprints |
| `ANONYMOUS_CREDENTIAL_SECRET` | HMAC key for anonymous eligibility credentials |
| `ANONYMOUS_REPORTER_SECRET` | HMAC key for mission-specific reporter pseudonyms |
| `IP_HASH_SECRET` | HMAC key for privacy-preserving IP fingerprints |
| `DUPLICATE_FINGERPRINT_SECRET` | HMAC key for complaint and incident duplicate detection |
| `DATA_ENCRYPTION_KEY` | Base64 value decoding to exactly 32 bytes for AES-256-GCM |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud identifier |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

### Optional server variables

| Variable | Purpose / default |
|---|---|
| `BCRYPT_SALT_ROUNDS` | bcrypt cost; defaults to `12` |
| `GROQ_API_KEY` | Enables Groq topic extraction and grounded RAG answers |
| `GROQ_MODEL` | StudyShield extraction model |
| `GROQ_RAG_MODEL` | RAG answer model |
| `MONGODB_VECTOR_INDEX` | TruthLens chunk index name; defaults to `truthlens_vector_index` |
| `VERIFIER_CODE` | ShadowStrike reviewer code; development fallback is `RASHID-SIR` |
| `ROLL_ACCESS_MAP` | JSON map of development demo credentials |
| `IDENTITY_SECRET` | HMAC key used to pseudonymize login identities |
| `CREDENTIAL_SECRET` | HMAC key used by the current signed session-token implementation |
| `CONTENT_KEY` | Legacy in-memory content-encryption key |
| `RESCUE_CAPTAIN_TOKEN` | Shared token used to authorize captain WebSocket connections |
| `SHADOWSTRIKE_CLASS_CODE` | Class code written during anonymous signup |
| `SHADOWSTRIKE_DEPARTMENT` | Department written during anonymous signup |
| `SHADOWSTRIKE_ACADEMIC_SESSION` | Academic session written during anonymous signup |
| `ALLOW_DATABASE_RESET` | Must be `true` with `NODE_ENV=development` to permit a reset |

Production deployments should explicitly configure `IDENTITY_SECRET`, `CREDENTIAL_SECRET`, `CONTENT_KEY`, `VERIFIER_CODE`, and `RESCUE_CAPTAIN_TOKEN` instead of relying on development fallbacks.

### Client variables

Create `client/.env.local` only when overriding the defaults:

```env
VITE_API_URL=https://api.example.com/api
VITE_WS_URL=wss://api.example.com/ws/rescue
VITE_RESCUE_CAPTAIN_TOKEN=replace-with-the-server-captain-token
```

Vite exposes variables prefixed with `VITE_` to browser code. A captain token placed here is therefore visible to the client and should not be treated as a high-assurance production secret.

### Generating secrets

Generate the AES encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Generate independent HMAC, token, and pepper values:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run the second command separately for every secret. Do not reuse values, commit `.env`, or use the development fallback secrets in production.

## MongoDB setup

### MongoDB Atlas

1. Create an Atlas project and cluster.
2. Create a database user with the minimum required database privileges.
3. Allow only the development or deployment IP under Network Access.
4. Copy the driver connection string into `MONGODB_URI`.
5. Set `MONGODB_DB_NAME=nirvoy`.
6. Fill all required secrets and seed-account passwords in `server/.env`.
7. Initialize, seed, and verify the database:

```bash
npm run db:init --workspace server
npm run db:seed --workspace server
npm run db:verify --workspace server
```

These commands are designed to be re-runnable. Stable seed records are upserted instead of duplicated.

### Vector indexes

The extended `document_chunks` vector-index definitions are stored in:

```text
server/mongodb-atlas/vector-indexes.json
```

Create those Atlas Search indexes from the checked-in definitions when using the complete StudyShield/TruthLens database model. They are configured for 768-dimensional document vectors.

The active PDF RAG path stores 384-dimensional MiniLM vectors in `truthlens_chunks`. It attempts to create its own Atlas vector index and falls back to in-process ranking if Atlas Vector Search is unavailable.

## Running the project

### Start client and server together

```bash
npm run dev
```

Default development addresses:

- Client: `http://localhost:5173`
- Server: `http://localhost:5000`
- Health endpoint: `http://localhost:5000/api/health`
- Rescue WebSocket: `ws://localhost:5000/ws/rescue`

### Start one workspace

```bash
npm run dev:client
npm run dev:server
```

### Start the server without the watcher

```bash
npm start --workspace server
```

A MongoDB connection is required for the full application. The server can start without `MONGODB_URI`, but most active mission controllers use Mongoose and will not provide a complete experience without a database.

## Feature implementation

### ShadowStrike: anonymous accountability

ShadowStrike separates student eligibility from complaint data.

#### Secure signup and login

1. A student signs up using a numeric class roll.
2. The server stores a deterministic HMAC fingerprint for duplicate prevention and a slow bcrypt hash for secret verification.
3. It generates a random secret roll and one-time private access code.
4. Only fingerprints and slow hashes are persisted; the readable credentials are returned once.
5. Login locates the identity using the secret-roll fingerprint and verifies the access code with bcrypt.
6. The server returns an eight-hour HMAC-signed bearer token containing a pseudonymous subject.

#### Complaint submission

- Accepts a category, date, 20–3,000 character description, and optional JPEG/PNG evidence.
- Limits evidence to one 5 MB file.
- Removes JPEG APP/COM metadata and nonessential PNG chunks.
- Encrypts complaint descriptions with AES-256-GCM.
- Creates keyed duplicate fingerprints without storing normalized plaintext.
- Enforces three submissions per anonymous reporter in a rolling 24-hour window.
- Calculates a SHA-256 integrity hash for sanitized evidence.

#### Review and strikes

Verifier-only endpoints decrypt descriptions for review and allow `review`, `verify`, `reject`, or `duplicate` decisions. Verified complaints count as strikes, and the dashboard considers the third verified strike the impeachment point.

### ClearSight: accessible seating

ClearSight is a browser-side seating planner that:

- Manages a classroom roster and accessibility needs.
- Imports simple CSV student lists.
- Supports configurable row/column grids and blocked desks.
- Prioritizes students with vision or hearing needs in the front rows.
- Orders other students to reduce height obstruction.
- Preserves locked assignments during recalculation.
- Supports drag-and-drop manual corrections.
- Generates multiple rotated candidates for fairness.
- Compares baseline and optimized scores.
- Saves classroom templates to LocalStorage.
- Exports a printable seating plan.

The score weights height ordering at 58%, accessibility placement at 34%, and usable capacity at 8%. The current “optimal” mode is a deterministic heuristic rather than a mathematical exhaustive solver.

### StudyShield AI: evidence-backed study planning

StudyShield accepts a syllabus, curriculum, textbook material, past questions, weak topics, a test date, and daily availability.

#### Analysis pipeline

1. Groq extracts strict JSON topics and a summary when configured.
2. One repair request is attempted for invalid model output.
3. A deterministic local extractor is used when Groq is unavailable.
4. Official materials are chunked into sentence-level evidence.
5. A 128-dimensional local embedding and lexical overlap rank relevant textbook chunks.
6. Administrative, optional, enrichment, and unsupported items are rejected.
7. Accepted topics receive citations, confidence values, past-question frequency, and weak-topic priority.
8. The final structure is schema-checked before being returned.

#### Planning pipeline

- Creates learning, practice, and revision work for each accepted topic.
- Allocates more time to weak and frequently examined topics.
- Distributes sessions within the daily availability limit.
- Reserves the day before the test as a protected buffer.
- Requires human approval before activation.
- Tracks completion and reschedules missed work.
- Exports an iCalendar (`.ics`) file.

#### PDF RAG assistant

StudyShield also exposes the shared policy RAG assistant. Uploaded PDFs are validated, parsed, chunked, embedded, and stored in MongoDB. Questions retrieve the closest chunks using Atlas Vector Search or local ranking, then use Groq or a source-passage fallback to answer.

### JusticeLedger: collective evidence

JusticeLedger records anonymous cash extortion, washroom toll, and stolen-food incidents.

- Validates location and incident time.
- Applies a fixed BDT 2 value to washroom toll incidents.
- Uses the MongoDB food catalog to estimate calories.
- Flags duplicate events using type, place, value, food, quantity, and incident hour.
- Displays aggregate cash, food, calorie, category, location, and time-series analytics.
- Calculates weekly change and projected monthly corruption.
- Converts totals into locally configured cricket-bat and jhalmuri equivalents.
- Exports the filtered public ledger as CSV.

The client stores only conversion-display settings in LocalStorage; incident records remain in MongoDB.

### RescueFlare: realtime and offline SOS

RescueFlare is designed for unreliable connectivity.

1. The browser creates a UUID for every alert and displays it immediately.
2. Online alerts are posted to Express.
3. Failed or offline alerts are written to an IndexedDB outbox.
4. The outbox retries with exponential backoff and jitter when connectivity returns.
5. MongoDB enforces event-ID idempotency so retries do not duplicate alerts.
6. The WebSocket server broadcasts create, acknowledge, resolve, and conversion events.
7. Captain devices can play a tone, vibrate, acknowledge, and resolve an alert.
8. A resolved SOS can be converted into an encrypted ShadowStrike complaint.

The five-minute escalation timer currently provides a client-side warning; automatic server-side escalation is not yet scheduled.

### TruthLens: citation-first fact checking

TruthLens validates natural-language claims against school rules.

#### Verdict pipeline

1. Normalize and decompose the claim.
2. Compare it with seeded rule assertions using lexical overlap and 96-dimensional deterministic embeddings.
3. Require both a minimum score and a lead over the second-best rule.
4. Return `TRUE`, `FALSE`, or `INSUFFICIENT_EVIDENCE`.
5. Retrieve uploaded rulebook chunks for additional grounded context.
6. Store the fact check, confidence, quotation, section, page, and rulebook version in MongoDB.

#### Supporting features

- Fact-check history
- Exact rulebook quotations
- Shareable validation links
- Attachment to the authenticated student’s own complaint
- Verifier-only rulebook ingestion
- Generic grounded question-answering through `/api/truthlens/ask`

Binary verdicts currently come primarily from the seeded assertion rules. Ingested PDF chunks strengthen grounded explanations and question answering.

## API reference

All REST endpoints are prefixed with `/api`.

### Shared

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Server and database health |
| `GET` | `/dashboard` | Public | ShadowStrike aggregate dashboard |

### Authentication and ShadowStrike

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/signup` | Public | Issue one-time anonymous student credentials |
| `POST` | `/auth/login` | Public | Create a student bearer session |
| `POST` | `/auth/verifier` | Verifier code | Create a verifier session |
| `GET` | `/complaints/mine` | Student | List the current anonymous reporter’s complaints |
| `POST` | `/complaints` | Student | Submit an encrypted complaint |
| `GET` | `/verifier/complaints` | Verifier | Load the review queue |
| `PATCH` | `/verifier/complaints/:id` | Verifier | Record a review decision |
| `GET` | `/evidence/:id` | Verifier | Read sanitized in-memory complaint evidence |

### JusticeLedger

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/ledger/incidents` | Public | List incident records |
| `POST` | `/ledger/incidents` | Public | Add an anonymous incident |
| `GET` | `/ledger/catalog` | Public | Load active food/calorie entries |

### RescueFlare

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/rescue` | Public | List SOS history |
| `POST` | `/rescue` | Public | Create or deduplicate an SOS alert |
| `PATCH` | `/rescue/:eventId` | Captain workflow | Acknowledge or resolve an alert |
| `POST` | `/rescue/:eventId/complaint` | Captain workflow | Convert an SOS into a complaint |
| WebSocket | `/ws/rescue` | Observer/captain | Receive live alert updates |

### StudyShield

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/studyshield/curricula` | Public | List curriculum versions |
| `POST` | `/studyshield/analyze` | Public | Analyze and cross-reference a syllabus |
| `GET` | `/studyshield/analyses/:id` | Public | Read an in-memory analysis |
| `POST` | `/studyshield/analyses/:id/plan` | Public | Generate a countdown plan |
| `POST` | `/studyshield/plans/:id/approve` | Public | Activate a draft plan |
| `PATCH` | `/studyshield/plans/:id/sessions/:sessionId` | Public | Update or reschedule a session |
| `GET` | `/studyshield/plans/:id/calendar` | Public | Download an iCalendar file |
| `POST` | `/rag/ingest-pdfs` | Public | Parse and index a PDF |

### TruthLens

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/truthlens/check` | Public | Validate a claim and persist the result |
| `POST` | `/truthlens/ask` | Public | Ask a grounded RAG question |
| `GET` | `/truthlens/history` | Public | List recent fact checks |
| `GET` | `/truthlens/rules` | Public | List active stored relational rules |
| `POST` | `/truthlens/history/:id/share` | Public | Create a temporary share token |
| `GET` | `/truthlens/share/:token` | Public | Read a shared validation |
| `POST` | `/truthlens/history/:id/attach` | Student | Attach a fact check to the student’s complaint |
| `POST` | `/truthlens/admin/ingest` | Verifier | Ingest rulebook text and regenerate chunks |

## Database design

The Mongoose layer defines collections for authentication and all six missions. Important collection groups include:

- `users`, `student_identity_mappings`, `refresh_tokens`, `audit_logs`
- `complaints`, `complaint_evidence`, `complaint_reviews`, `strikes`
- `students`, `classroom_templates`, `seating_projects`, `seating_arrangements`
- `curricula`, `document_chunks`, `syllabus_analysis_runs`, `study_plans`, `study_sessions`
- `ledger_entries`, `food_catalog`, `conversion_rates`
- `sos_alerts`, `sos_acknowledgements`, `sos_sync_records`, `captain_devices`
- `relational_rules`, `rulebooks`, `fact_checks`, `truthlens_chunks`

Indexes enforce unique credentials, event IDs, complaint strikes, document chunks, and stable configuration records. TTL indexes automatically expire refresh tokens and anonymous credentials.

See [`server/README.md`](server/README.md) for the complete collection reference and database threat model.

## Security and privacy

### Implemented controls

- AES-256-GCM authenticated encryption for complaint descriptions
- bcrypt with configurable cost for human-entered secrets
- Keyed HMAC fingerprints instead of reversible roll-number storage
- Separate student-identity and complaint records
- Stable pseudonymous reporter keys scoped away from readable rolls
- Constant-time signature comparison for bearer tokens
- Strict file size, MIME-type, and extension checks
- JPEG and PNG metadata stripping before evidence hashing
- SHA-256 evidence integrity hashes
- Duplicate detection through keyed normalized fingerprints
- Role middleware for student and verifier operations
- MongoDB unique indexes for idempotency and race-condition barriers
- Development database reset guard

### Operational recommendations

- Use HTTPS and WSS in production.
- Keep MongoDB and Cloudinary credentials outside the repository.
- Use independent high-entropy secrets.
- Restrict Atlas network access and database roles.
- Replace shared verifier/captain codes with individual authenticated staff accounts.
- Add server-side rate limiting to public routes.
- Define evidence, SOS, audit, and analytics retention policies.
- Move in-memory evidence and share tokens to durable protected storage.
- Never log plaintext complaints, credentials, or uploaded document content.

## Testing and quality checks

Run the complete root verification command:

```bash
npm test
```

This runs:

1. Server security and feature tests
2. Client ESLint
3. Client production build

Run checks individually:

```bash
npm test --workspace server
npm run lint --workspace client
npm run build --workspace client
```

The server suite covers security primitives, upload middleware, TruthLens RAG, StudyShield analysis/planning, and database model validation. A RescueFlare integration test also exists at `server/test/rescue.test.js`, but it is not currently included in the server `test` script.

Database integration tests require a reachable MongoDB instance and correctly populated `server/.env`.

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Run client and server together |
| `npm run dev:client` | Run only Vite |
| `npm run dev:server` | Run only Express with Nodemon |
| `npm test` | Run server tests, client lint, and client build |
| `npm run build --workspace client` | Build the frontend into `client/dist` |
| `npm start --workspace server` | Start the production Node server process |
| `npm run db:init --workspace server` | Create collections and indexes |
| `npm run db:seed --workspace server` | Seed settings, catalogs, curricula, rules, and accounts |
| `npm run db:verify --workspace server` | Verify database structure and seed data |
| `npm run rag:ingest --workspace server` | Ingest PDFs from `server/data` |
| `npm run db:reset:dev --workspace server` | Reset the database with development safeguards |

To reset a development database in PowerShell:

```powershell
$env:NODE_ENV='development'
$env:ALLOW_DATABASE_RESET='true'
npm run db:reset:dev --workspace server
```

## Production deployment

### Client

```bash
npm run build --workspace client
```

Deploy `client/dist` to a static host or CDN. Configure `VITE_API_URL` and `VITE_WS_URL` before building when the API uses another origin.

### Server

```bash
NODE_ENV=production npm start --workspace server
```

The Express server does not currently serve `client/dist`, so the client and API should be hosted separately or placed behind a reverse proxy. The proxy must support WebSocket upgrades for `/ws/rescue`.

Recommended production topology:

```text
Browser
  ├── HTTPS ──> static frontend / CDN
  └── HTTPS/WSS ──> reverse proxy ──> Express + WebSocket server
                                      ├── MongoDB Atlas
                                      ├── Groq API (optional)
                                      └── Cloudinary (extended evidence pipeline)
```

## Current implementation boundaries

The database layer intentionally models more capabilities than the current controllers expose. Keep these boundaries in mind when extending or deploying the project:

- **ClearSight** is currently browser-only; its Mongoose seating models are not connected to the UI.
- **StudyShield analyses and plans** are stored in server memory and are lost on restart.
- **Complaint evidence** is sanitized and hashed but kept in an in-process cache by the active flow.
- **TruthLens share links** are stored in memory and are not durable.
- **TruthLens verdicts** primarily use seeded assertion rules; uploaded chunks support RAG context.
- **Rescue escalation** is a client countdown, not a server scheduler.
- **Several public mission routes** still require production authentication and rate-limiting policies.
- **Refresh-token, Cloudinary, audit, snapshot, and advanced transaction models** exist but are not fully wired into the active controllers.

These are implementation boundaries, not recommended production security guarantees.

## Project structure

```text
project-nirvoy/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/        # Shared navigation, layout, dashboard, verifier UI
│   │   ├── pages/             # Mission pages
│   │   ├── rescue/            # RescueFlare UI and IndexedDB outbox
│   │   ├── services/          # Axios and RAG API clients
│   │   ├── App.jsx            # ClearSight implementation
│   │   ├── Portal.jsx         # Mission control and hash routing
│   │   └── main.jsx           # React entry point
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── data/                  # Local PDFs for scripted ingestion
│   ├── mongodb-atlas/         # Atlas vector-index definitions
│   ├── src/
│   │   ├── config/            # Environment, MongoDB, Cloudinary
│   │   ├── controllers/       # HTTP request handlers
│   │   ├── lib/               # Stores, sanitizers, security helpers
│   │   ├── middleware/        # Authentication, uploads, errors
│   │   ├── models/            # Mission-based Mongoose models
│   │   ├── realtime/          # RescueFlare WebSocket server
│   │   ├── routes/            # REST route definitions
│   │   ├── scripts/           # Database and ingestion scripts
│   │   ├── services/          # Security, AI, RAG, planning, domain logic
│   │   └── app.js             # Express application
│   ├── test/
│   ├── .env.example
│   ├── package.json
│   └── server.js              # Server process entry point
├── scripts/dev.js             # Starts both workspaces
├── package.json               # Root workspace scripts
└── README.md
```

## License

This project is configured under the ISC license in the server package metadata.
