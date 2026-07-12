# Nirvoy database layer

This CommonJS backend contains the production-oriented MongoDB database layer for all six Nirvoy missions. It coexists with the project's existing in-memory demo stores; setting `MONGODB_URI` enables MongoDB for server startup, while the database scripts always require it.

## Architecture decisions

Collections are divided by mission and exported centrally from `src/models/index.js`. `student_identity_mappings` is the only anonymous-eligibility identity boundary. `anonymous_credentials` references eligibility mappings, but complaints and ledger entries contain only keyed pseudonyms and never reference users, roll mappings, or plaintext rolls. ClearSight students are intentionally identified because seating requires roll data; their roll values are access-controlled and never shared with ShadowStrike.

A password hash is a deliberately slow bcrypt value used to verify a human secret. A roll fingerprint is a deterministic HMAC used for equality lookup without exposing the roll. Encryption is reversible and is therefore reserved for data that must later be recovered, such as complaint text; it is not used as the primary roll protection. Roll hashes use bcrypt plus a server pepper, while deterministic fingerprints use an independent HMAC key.

Complaint descriptions use AES-256-GCM, providing confidentiality and tamper detection. Evidence collections contain only sanitized Cloudinary metadata; clients must remove EXIF before upload and calculate SHA-256 after sanitization. Binary originals are not persisted by this layer.

StudyShield and TruthLens share `document_chunks`. A `sourceDocumentType` discriminator plus `curriculumId` or `rulebookId` keeps retrieval scoped and avoids duplicate ingestion/vector infrastructure. Regular compound indexes serve exact chunk lookup. Atlas Vector Search definitions live in `mongodb-atlas/vector-indexes.json`; Mongoose's normal `createIndex()` cannot create Atlas Search indexes in every Atlas environment.

Strike issuance and impeachment updates should run through `databaseService.withTransaction`. Transactions require an Atlas replica set/sharded cluster. A development-only fallback exists only when callers explicitly opt in; it loses multi-document atomicity and must not be enabled in production. Complaint/strike unique keys still provide a final idempotency barrier. SOS `eventId` and sync compound keys make offline retries idempotent.

## Folder structure

```text
server/
|-- mongodb-atlas/vector-indexes.json
|-- src/
|   |-- config/{cloudinary.js,db.js,env.js}
|   |-- constants/{complaintCategories.js,complaintStatuses.js,missionTypes.js,roles.js,sosLocations.js}
|   |-- models/
|   |   |-- auth/index.js
|   |   |-- clearSight/index.js
|   |   |-- justiceLedger/index.js
|   |   |-- rescueFlare/index.js
|   |   |-- shadowStrike/index.js
|   |   |-- studyShield/index.js
|   |   |-- truthLens/index.js
|   |   |-- index.js
|   |   `-- schemaHelpers.js
|   |-- scripts/{initializeDatabase.js,resetDevelopmentDatabase.js,seedDatabase.js,verifyDatabase.js}
|   |-- services/{anonymousCredentialService.js,databaseService.js,encryptionService.js,hashingService.js,strikeService.js}
|   `-- utils/{ApiError.js,crypto.js,generateEventId.js,normalizeText.js}
|-- test/databaseModels.test.js
|-- .env.example
|-- package.json
`-- README.md
```

## Installation and environment

From the repository root:

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Generate independent secrets; never reuse one value:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Use the first command for `DATA_ENCRYPTION_KEY`: its Base64 value must decode to exactly 32 bytes. Use independently generated output from the second command for each JWT, pepper, HMAC, reporter, IP, and duplicate-fingerprint secret. Seed passwords should be long, unique development passwords supplied through the account variables. Never commit `.env`.

## MongoDB Atlas setup

1. In Atlas, create a project and an M0 free cluster for development.
2. Under Database Access, create a least-privilege database user. Initialization needs collection/index management plus read/write access; use a narrower runtime user after initialization when operationally possible.
3. Under Network Access, allow only the developer or deployment IP. Avoid `0.0.0.0/0`; if temporarily required, use short-lived credentials and remove the rule promptly.
4. Copy the Drivers connection string into `MONGODB_URI`, URL-encoding special characters in the password. Set `MONGODB_DB_NAME=nirvoy`.
5. Fill every secret and development account password in `server/.env`.
6. Run:

```powershell
npm run db:init --workspace server
npm run db:seed --workspace server
npm run db:verify --workspace server
```

Atlas Data Explorer should show all model collections without placeholder documents. Initialization uses explicit `createCollection`, creates Mongoose indexes, and upserts real defaults. Re-running initialization or seeding does not duplicate stable records.

### Vector indexes

Open Atlas Data Services > Search & Vector Search, choose `document_chunks`, and create each index described in `mongodb-atlas/vector-indexes.json`. The checked-in definitions use cosine similarity and 768 dimensions. If the embedding provider uses another dimension, change both `numDimensions` values before creation and set `EMBEDDING_DIMENSIONS` consistently in deployment configuration. Filter fields include curriculum/source type/version for StudyShield and rulebook/source type/version for TruthLens. Atlas CLI/API users can submit each `definition` object as the Search index definition for the listed collection and name.

## Collection reference

| Collection | Purpose and relationships | Important indexes / sensitivity / retention |
|---|---|---|
| users | Authorized operators and students | Unique email; password hash hidden; retain/deactivate per account policy |
| student_identity_mappings | Anonymous eligibility source | Unique fingerprint/class/session; hashes and encrypted reference hidden; revoke rather than expose |
| refresh_tokens | Refresh revocation chain | Unique token hash, expiry TTL; hashes hidden |
| audit_logs | Administrative audit trail | Actor/date and target indexes; never add anonymous identity; long controlled retention |
| system_settings | Versionable application configuration | Unique key; public flag controls disclosure |
| anonymous_credentials | Quota-limited eligibility capability | Unique credential HMAC, expiry TTL; mapping reference never copied to reports |
| complaints | Encrypted anonymous reports | Category/status/date, fingerprint, strike indexes; ciphertext fields hidden; soft-delete important records |
| complaint_evidence | Sanitized evidence metadata | Unique Cloudinary ID, complaint/date; delete cloud asset and mark deletedAt by policy |
| complaint_reviews | Private reviewer decisions | Complaint/date; reviewer and notes private |
| strikes | One atomic strike per verified complaint | Unique complaint, transaction, and number; audit retention |
| impeachment_states | Aggregate warning state | Unique target and optimistic versioning |
| complaint_analytics_snapshots | Identity-free daily metrics | Unique date; aggregate retention |
| students | ClearSight seating inputs | Unique classroom/normalized roll; roll hidden by default and access-controlled |
| classroom_templates | Validated room geometry | Unique creator/name |
| seating_projects | Student/template optimization request | Creator/status/date; identified, restricted |
| seating_arrangements | Candidate seat plans | Unique project/version; multiple candidates retained for comparison |
| seating_rotation_history | Fairness history | Project/rotation date; identified, restricted |
| classroom_import_jobs | Sanitized import status | Unique Cloudinary ID; remove source file per import policy |
| curricula | Curriculum versions | Unique subject/department/level/version |
| syllabus_documents | Extracted syllabus source | Unique curriculum/title and Cloudinary ID; raw text hidden |
| textbook_documents | Textbook structure/source | Unique curriculum/title/edition and Cloudinary ID |
| past_question_documents | Exam source material | Unique curriculum/year/type; raw text hidden |
| document_chunks | Study and rulebook retrieval vectors | Unique source/chunk and source/hash/chunk; vector content may inherit document copyright retention |
| syllabus_analysis_runs | Model result and approval | Syllabus/date; raw responses hidden; retain prompt/model provenance |
| retrieval_traces | RAG evidence trace | Analysis/date; restrict queries if user-derived |
| study_plans | User learning schedule | User/status/test date; personal education data |
| study_sessions | Scheduled plan units | Plan/start and status/start; archive completed schedules by policy |
| ledger_entries | Anonymous corruption/food incidents | Status/date, fingerprint, location/type/date; no roll or user reference |
| food_catalog | Calorie conversion reference | Unique name and aliases; source notes preserve transparency |
| conversion_rates | Monetary equivalents | Unique currency/effective date; never overwrite historical rates |
| ledger_analytics_snapshots | Identity-free period metrics | Unique period; kinetic expenditure defaults to zero |
| ledger_evidence | Sanitized ledger evidence metadata | Unique Cloudinary ID and entry; evidence retention policy applies |
| sos_alerts | Idempotent emergency events | Unique UUID, active queue, location/date; promptly restrict resolved-event access |
| sos_acknowledgements | Captain response stages | Unique alert/captain/type; device HMAC only |
| sos_sync_records | Offline retry deduplication | Unique event/client and request hash; short operational retention recommended |
| captain_devices | Captain delivery endpoints | Unique captain/device; push subscription hidden; delete inactive devices |
| sos_escalations | Escalation audit | Unique alert/level; incident retention |
| sos_history_snapshots | Identity-free response metrics | Unique date; aggregate retention |
| relational_rules | Deterministic fact-check rules | Unique code/version, normalized title, keywords; preserve historical versions |
| rulebooks | Authoritative source versions | Unique title/version and Cloudinary ID; keep versions cited by fact checks |
| fact_checks | Evidence-gated verdicts | Claim, result/date, rulebook/date; exact quote/page required for TRUE/FALSE |
| rule_ingestion_jobs | Rulebook processing status | Rulebook/date; error text should be scrubbed before display |
| embedding_regeneration_jobs | Vector migration progress | Unique rulebook/new version; operational retention |

## Tests and expected output

```powershell
npm test --workspace server
npm run db:verify --workspace server
```

The unit suite ends with `database model, index, encryption, enum, and serialization checks passed`. Verification prints JSON with `failed: 0` after initialization and seeding. A nonzero failure count produces exit code 1.

Development reset is intentionally guarded:

```powershell
$env:NODE_ENV='development'
$env:ALLOW_DATABASE_RESET='true'
npm run db:reset:dev --workspace server
```

## Security review

| Threat | Affected data | Mitigation | Remaining risk |
|---|---|---|---|
| Credential/database breach | Users, mappings, tokens | bcrypt, keyed HMACs, hidden fields, Atlas TLS/RBAC | Weak seeded/user passwords remain guessable |
| Anonymous identity linking | Complaints, ledger | Separate mapping/credential/report collections and independent pseudonyms | Timing and rare-content correlation requires operational controls |
| Complaint tampering | Complaints | AES-GCM authentication plus audit/review records | Compromised application key can decrypt/forge data |
| Duplicate strike or SOS | Strikes, SOS | Transactions, unique complaint/transaction/event/sync keys | Development transaction fallback lacks full atomicity |
| Malicious evidence metadata | Evidence | Server-side sanitization requirement, HTTPS URLs, post-sanitize SHA-256 | This layer cannot prove the upload pipeline actually stripped EXIF |
| Overconfident fact checks | Fact checks | Enum validation and mandatory exact quote for TRUE/FALSE | Application retrieval thresholds still require testing and monitoring |
| Vector data leakage | Chunks/traces | Mission filters and authorization | Atlas roles must prevent unscoped direct queries |
| Excessive retention | Audit, SOS, evidence | Explicit dates, soft deletion, TTL only for credentials/tokens | Organization must define and execute legal retention schedules |
