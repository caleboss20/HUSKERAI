# Husker AI — Backend

Backend for **Husker AI**, an AI-powered platform helping Ghanaian cocoa farmers scan, grade, and
sell cocoa pod husks (CPH) as livestock feed ingredients. This service owns auth, scan/grading
results, the feed-recommendation + market-value engine, and the farmer/aggregator/manufacturer
marketplace. The YOLOv8 / EfficientNet-B0 models themselves are a separate, later phase — this
backend is built with a clean seam (`InferenceClient`) so they can be plugged in without touching
callers.

## Stack

Spring Boot 4.1 (Java 17) · PostgreSQL · Spring Data JPA/Hibernate · Spring Security + JWT ·
Flyway · MinIO (S3-compatible storage) · springdoc-openapi · Docker Compose · JUnit 5 +
Testcontainers.

> The proposal specified Spring Boot 3.x; Spring Initializr no longer generates 3.x projects
> (only 4.0/4.1 are offered), so this was built on **Spring Boot 4.1.0** — confirmed with the
> project owner. Java target stays at 17 as specified.
>
> One consequence worth knowing: Boot 4's own auto-configured `ObjectMapper` is now **Jackson 3**
> (`tools.jackson.core`), a different groupId/package from the Jackson 2 (`com.fasterxml.jackson.core`)
> that springdoc and jjwt still depend on — both sit on the classpath simultaneously. Any code that
> injects `ObjectMapper` directly (see `RestAuthenticationEntryPoint`) needs the `tools.jackson.databind`
> import, not `com.fasterxml.jackson.databind`. Also new in Boot 4: starters were split more granularly
> — Jackson is its own `spring-boot-starter-jackson` rather than bundled into `spring-boot-starter-webmvc`.
> Test-support annotations moved too: `@AutoConfigureMockMvc` is now
> `org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc`, not the Boot 3
> `org.springframework.boot.test.autoconfigure.web.servlet` package.

## Architecture

Modular monolith, package-by-feature — not microservices. Right-sized for the project's scope:

```
com.huskerai.backend
├── config          SecurityConfig, CorsConfig, OpenApiConfig, JpaAuditingConfig
├── common          BaseEntity, ApiResponse<T>, ApiError, GlobalExceptionHandler, exceptions
├── auth            register/login/OTP/JWT/refresh-token rotation
├── user            user profile
├── storage         StorageService abstraction over MinIO/S3
├── scan            scan upload + InferenceClient seam + feed/value guidance assembly
├── valorization    feed recommendation + value estimation engine
└── marketplace     listings + orders (farmer ↔ aggregator/manufacturer)
```

### Auth flow

Two-step, OTP-gated auth matching the frontend's existing `VerifyCodeScreen`: register/login never
issue a JWT directly - they validate credentials, send a 4-digit OTP by email, and only
`POST /auth/otp/verify` issues tokens. Access tokens are short-lived JWTs (15 min default);
refresh tokens are opaque random strings, stored server-side as a SHA-256 hash (not a JWT, so they
can be individually revoked) and rotated on every use. Password reset follows the same OTP
challenge but verifying a RESET-purpose code returns a short-lived reset token instead of signing
the user in - matching the frontend's current behavior of returning to the login screen after
verification.

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /api/v1/auth/register` | public | role must be FARMER/AGGREGATOR/MANUFACTURER, not ADMIN |
| `POST /api/v1/auth/login` | public | email + password → OTP challenge |
| `POST /api/v1/auth/otp/verify` | public | REGISTER/LOGIN → tokens; RESET → reset token |
| `POST /api/v1/auth/otp/resend` | public | per user+purpose resend cooldown |
| `POST /api/v1/auth/refresh` | public | rotates the refresh token |
| `POST /api/v1/auth/logout` | **JWT required** | revokes the given refresh token |
| `POST /api/v1/auth/forgot-password` | public | always responds identically (no email enumeration) |
| `POST /api/v1/auth/reset-password` | public | takes the reset token from otp/verify |
| `GET/PATCH /api/v1/users/me` | **JWT required** | profile read/update |

AI inference is called through an `InferenceClient` interface. Today (and until the model is
trained) a `MockInferenceClient` implementation stands in, so the whole backend is runnable and
demoable end-to-end without the Python/YOLO model existing yet. Swapping in the real model later
means adding an `HttpInferenceClient` that calls a separate Python inference microservice — no
change to any controller or service that depends on `InferenceClient`.

### Scan & valorization flow

`POST /scans` uploads a husk photo (multipart), runs it through `InferenceClient`, stores the
image in MinIO, and returns grade/confidence/husk-count/moisture **plus** feed guidance and (if a
weight was supplied) a value estimate, all in one response - the mobile app's scan screen needs
exactly one round trip. Farmers typically don't have a batch weight at scan time (that needs a
scale), so `freshWeightKg` is optional on create and settable later via `PATCH /scans/{id}`, which
recomputes the value estimate from the stored grade. A scan can only be read/updated by the farmer
who created it (404, not 403, on someone else's scan - existence isn't revealed either).

Feed recommendations come from the `feed_inclusion_rules` table (CRIG max inclusion rates: poultry
≤10%, pigs ≤20%, sheep ≤60%), seeded by Flyway and intentionally data-driven rather than
hardcoded, so they stay updatable as CRIG research evolves. **Grade C has no seeded rows at all** -
per the proposal, degraded husks are compost-only, not a feed input; `FeedRecommendationService`
returns an empty recommendation list with a summary explaining why. Value estimation follows the
proposal's own formula (driedWeight = freshWeight × ~20% yield; value = driedWeight × reference
price × grade multiplier, A=100%/B=65%/C=25%) against `market_prices` reference data - seeded with
**illustrative placeholder GHS/kg figures**, not verified live MoFA prices; update them via
`PATCH /api/v1/admin/market-prices/{id}` once real data is available (see Admin below).

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /api/v1/scans` | **JWT required** | multipart `image` + optional `freshWeightKg` |
| `GET /api/v1/scans/{id}` | **JWT required** | full detail incl. feed guidance + value estimate |
| `GET /api/v1/scans` | **JWT required** | paginated history, newest first |
| `PATCH /api/v1/scans/{id}` | **JWT required** | set/update `freshWeightKg` |

### Marketplace flow

A farmer lists a graded, weighed batch (`POST /listings`, from a `Scan` that already has
`freshWeightKg` set); `quantityKg`, `grade`, and `estimatedValue` are **snapshotted** from that
scan at listing-creation time - not live-recomputed - so an active listing (and any order against
it) can't silently drift if the farmer edits an old scan or reference market prices change later.
`quantityKg` is the scan's dried weight; the farmer's own `pricePerKgGhs` is a separate, independent
asking price buyers can compare against the system's `estimatedValue`.

Orders are whole-listing only (no partial fulfillment, deliberately - avoids tracking partial
inventory for this phase). Creating an order immediately reserves the listing so a second buyer
can't also order it:

```
PENDING --accept--> ACCEPTED --complete--> COMPLETED    (listing: LISTED -> RESERVED -> SOLD)
        --reject--> REJECTED                             (listing back to LISTED)
        --cancel--> CANCELLED   (buyer only while PENDING; either party while ACCEPTED)
```

Role is enforced at the endpoint (`@PreAuthorize`): only FARMER accounts can create listings, only
AGGREGATOR/MANUFACTURER accounts can place orders. Listings are public marketplace data (browsable
by anyone authenticated), so a non-owner editing/cancelling one gets 403; orders are private
between the two parties, so a non-party gets 404 (existence not revealed) - the same asymmetry
already used for Scan (private, 404) vs. the public GET endpoints elsewhere.

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /api/v1/listings` | FARMER only | from an owned, weighed scan |
| `GET /api/v1/listings` | **JWT required** | filter by `region`/`grade`/`status` |
| `GET /api/v1/listings/mine` | **JWT required** | farmer's own listings, any status |
| `GET /api/v1/listings/{id}` | **JWT required** | |
| `PATCH /api/v1/listings/{id}` | owner only | update asking price |
| `POST /api/v1/listings/{id}/cancel` | owner only | |
| `POST /api/v1/listings/{id}/orders` | AGGREGATOR/MANUFACTURER only | reserves the listing |
| `GET /api/v1/orders` | **JWT required** | mine, as buyer or seller |
| `GET/POST /api/v1/orders/{id}[/accept\|/reject\|/cancel\|/complete]` | buyer/seller only | see state machine above |

### Admin

Update-only (no create/delete) endpoints for the two valorization reference tables - both are
keyed off fixed enum combinations seeded by Flyway (animal type × grade; feed ingredient), so a
genuinely new row would mean a new enum value, i.e. a code change anyway.

| Endpoint | Auth | Notes |
|---|---|---|
| `GET /api/v1/admin/feed-rules` | ADMIN only | |
| `PATCH /api/v1/admin/feed-rules/{id}` | ADMIN only | update rate/processing method/notes |
| `GET /api/v1/admin/market-prices` | ADMIN only | |
| `PATCH /api/v1/admin/market-prices/{id}` | ADMIN only | update price (effective date auto-set to today) |

Registration always refuses the ADMIN role (see the auth table above), so there'd be no way to
ever get an admin account without a bootstrap path: `AdminSeeder` creates one ADMIN account on
startup if none exists yet, from `ADMIN_SEED_EMAIL`/`ADMIN_SEED_PASSWORD` (defaults:
`admin@huskerai.app` / `ChangeMe123!` - a **public, well-known placeholder**; override both for
any real deployment). It's a normal account otherwise - log in through the same
`/auth/login` → OTP → `/auth/otp/verify` flow as anyone else.

## Running locally

### Option A — full stack in Docker

```bash
docker compose up --build
```

Brings up Postgres, MinIO (+ bucket auto-created), pgAdmin, and the backend itself.

- API: http://localhost:8080
- Swagger UI: http://localhost:8080/swagger-ui.html
- MinIO console: http://localhost:9001 (huskerai / huskerai123)
- pgAdmin: http://localhost:5050 (admin@huskerai.app / huskerai)

### Option B — app on host, infra in Docker (faster edit/reload loop)

```bash
docker compose up postgres minio minio-init
./mvnw spring-boot:run
```

Uses the default `application.yml` values, which already point at `localhost:5433` (Postgres,
deliberately not 5432 - see the comment in `docker-compose.yml`) / `localhost:9000` (MinIO) with
the same credentials Compose provisions.

## Khaya voice assistant (Twi / Ghanaian languages)

The farmer chat mic records audio and posts it to the backend. The backend proxies **Khaya AI**
(GhanaNLP) for ASR → translate → assistant reply → translate back → TTS. The API key stays on
the server only.

```bash
# PowerShell
$env:KHAYA_API_KEY="your-subscription-key-from-translation.ghananlp.org"
.\mvnw.cmd spring-boot:run
```

```bash
# bash
export KHAYA_API_KEY=your-subscription-key-from-translation.ghananlp.org
./mvnw spring-boot:run
```

| Endpoint | Auth | Notes |
|---|---|---|
| `GET /api/v1/voice/languages` | public (demo) | Proxies `GET /asr/v3/languages` |
| `POST /api/v1/voice/turn` | public (demo) | multipart `audio` + optional `language` (default `tw`) |

Response includes `transcript`, `englishText`, `replyText`, `replyTextLocal`, and
`replyAudioBase64` for playback.

### Expo app → backend

Set the API base URL before starting Expo (required on a physical phone — use your PC's LAN IP):

```bash
# PowerShell
$env:EXPO_PUBLIC_API_URL="http://192.168.x.x:8080"
npx expo start --lan
```

Default if unset: `http://127.0.0.1:8080` (simulator / same machine only).

Get a free-trial key at https://translation.ghananlp.org (header: `Ocp-Apim-Subscription-Key`).

## Configuration

All runtime config lives in `application.yml` with environment-variable overrides (see the file
for the full list: `DB_URL`, `JWT_SECRET`, `STORAGE_*`, `MAIL_*`, `INFERENCE_MODE`,
`KHAYA_API_KEY`, `KHAYA_BASE_URL`, ...). Nothing is hardcoded that would need a code change to
run against different infra.

Notable default: `MAIL_DEV_LOG_OTP=true` — until a real SMTP provider is configured, OTP codes
are logged rather than emailed, so the auth flow is fully testable without external mail infra.

## Testing

```bash
./mvnw test
```

Unit tests use JUnit 5 + Mockito (`JwtServiceTest`, `OtpServiceTest`, `ValueEstimationServiceTest`
verifies the exact proposal numbers, `FeedRecommendationServiceTest` verifies grade C yields zero
feed recommendations). The auth flow is covered end-to-end in `AuthFlowIntegrationTest` and the
scan flow in `ScanFlowIntegrationTest`, both via MockMvc against a real Postgres (Testcontainers)
and the real Spring Security filter chain - register → verify → refresh (including rotation
invalidating the old token) → logout, login, password reset, scan upload → feed guidance → value
estimate → weight update, and cross-user access rejection are all exercised as actual HTTP
requests, not mocked service calls. `ScanFlowIntegrationTest` also runs a **real MinIO container**
(a plain `GenericContainer`, not the dedicated `testcontainers-minio` module - that module hasn't
been released against Testcontainers 2.x yet) so the storage code path is genuinely exercised, not
mocked; OTP codes and the AI grade are both captured/fixed via test doubles (`CapturingMailSender`,
`FixedInferenceClient`) so assertions are exact rather than probabilistic. `MarketplaceFlowIntegrationTest`
covers the full listing/order lifecycle (list → order → reserve → accept → complete → sold, plus
reject/cancel reverting the listing, double-ordering a reserved listing, and role/ownership
rejections) the same way. `AdminFlowIntegrationTest` logs in as the seeded default admin (see
Admin above) and covers the feed-rule/market-price update endpoints plus the 403 a non-admin gets.

One real bug this approach caught: `ListingService`/`OrderService`'s read methods (`search`,
`get`, `mine`) weren't `@Transactional`, so `ListingResponse.from()`/`OrderResponse.from()` lazily
reading `listing.getFarmer().getFullName()` (etc.) threw `LazyInitializationException` once the
Hibernate session had already closed - `open-in-view` is deliberately disabled (see Configuration
above), so nothing was silently papering over it. Fixed with `@Transactional(readOnly = true)` on
those methods; a unit test mocking the repository would never have caught this, since it never
touches a real Hibernate session.

## Known scope cuts (deliberate, for this competition timeframe)

- No payments/escrow in the marketplace — order flow stops at accept/reject/complete. Mobile
  Money (MTN MoMo) is the realistic payment rail for Ghana and is a natural next integration.
- No Redis — not needed yet (no caching/rate-limiting hot path at this scale).
- No chat/negotiation system between buyers and sellers beyond structured order status.

## Frontend integration note

The existing `HUSKERAI` Expo app currently has **zero network calls** — all "AI" results are
client-side mock data. Its `LoginScreen` also collects `fullName` + `password` with no email
field, while `RegisterScreen` collects `fullName` + `email` + `password`. This API is built around
`email` + `password` for login (the correct, standard shape) — the frontend's login form will need
an email field added when it's wired up to this backend.
