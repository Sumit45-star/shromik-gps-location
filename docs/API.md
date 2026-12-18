# Shromik API

This API uses JSON, MongoDB/Mongoose, and bearer JWT access tokens. The server listens on port `5000` by default. Routes below are relative to `/api`.

## Setup

1. If `server/.env` does not exist, copy `server/.env.example` to `server/.env`; otherwise merge only missing keys without overwriting current values. Set `MONGO_URI` and a long random `JWT_SECRET` locally. Never commit `.env`.
2. Set `CLIENT_ORIGINS` to a comma-separated allowlist of the deployed frontend origins. The default allows only `http://localhost:5173`.
3. In `server/`, run `npm install` then `npm run dev`.
4. In `client/`, set `VITE_API_URL` if the API is not at `http://localhost:5000/api`, then run `npm install` and `npm run dev`.

`MONGO_URI` connects to the configured MongoDB Atlas database. The application does not seed or delete records. Added Mongoose models may create their collections/indexes when used. MongoDB-backed flows were not run in this verification; review required indexes and existing-record compatibility before deployment.

## Authentication

Protected requests require `Authorization: Bearer <access-token>`. Login issues a one-day access token. There is no refresh-token or server-side revocation store; logout tells the client to discard the token, and password changes do not currently revoke already-issued tokens. The frontend persists the bearer token in local storage.

Every successful endpoint returns JSON with `success: true`. Errors use `success: false` and a `message`; common statuses are `400` invalid input, `401` missing/invalid/expired authentication, `403` forbidden, `404` missing resource, `409` duplicate/concurrent change, `429` rate limit, and `500` server error.

## Endpoint inventory

| Method and URL | Authentication / role | Request | Result |
|---|---|---|---|
| `POST /auth/register` | Public; CUSTOMER or WORKER only | `{ "name", "phone", "password", "email?", "role?" }`; password at least 8 chars and at most 72 UTF-8 bytes | `201 { success, user }`; password hashed with bcrypt |
| `POST /auth/login` | Public; rate limited | `{ "phone", "password" }` | `200 { success, token, user }` |
| `GET /auth/me` | Any authenticated user | — | Current public user |
| `PATCH /auth/profile` | Any authenticated user | Any of `{ "name", "email", "phone" }`; role is never writable | Updated public user |
| `PATCH /auth/password` | Any authenticated user | `{ "currentPassword", "newPassword" }` | Password changed |
| `POST /auth/logout` | Any authenticated user | — | Stateless logout acknowledgement; client must discard token |
| `GET /workers` | Public | Optional `search`, `profession`, `category`, `location`, `latitude`, `longitude`, `availability` (`AVAILABLE`, `BUSY`, `UNAVAILABLE`), `minWage`, `maxWage`, `agentManaged` (`true`/`false`), `page`, `limit` (max 100), `sort` (`newest`, `wage-asc`, `wage-desc`, `rating-desc`) | Worker list with pagination; public projection excludes phone, email, agent ID, and exact coordinates; when `latitude` and `longitude` are supplied, results are nearest-first within 30 km |
| `GET /workers/geocode?q=Panchlaish` | Public | Place name; resolved using OpenStreetMap Nominatim, restricted to Chattogram | Latitude/longitude and display label; cached by the API |
| `GET /workers/:id` | Public | Worker document ID | Public worker profile |
| `GET /workers/:id/reviews` | Public | Worker document ID | Latest 100 approved reviews |
| `GET /workers/me/profile` | WORKER | — | Own worker profile; creates a default blank profile when one does not exist |
| `PUT /workers/me/profile` | WORKER | Profile fields `category`, `profession`, `skills`, `expectedWage`, `workingAreas`, `locationPoint` (`{ type: 'Point', coordinates: [longitude, latitude] }`), `availability`, `profileImage`, `bio`, `experienceYears` | Creates or updates own profile; image accepts a compact JPEG/PNG/WebP data URL or HTTP(S) URL |
| `POST /workers/me/agent` | WORKER | `{ "agentId", "consent": true }` | Assigns an approved agent with worker-authenticated consent |
| `DELETE /workers/me/agent` | WORKER | — | Removes own agent assignment |
| `POST /bookings` | CUSTOMER | `{ "workerId", "hiringMethod": "DIRECT"\|"AGENT_ASSISTED", "requestedDate?", "message?" }` | `201` PENDING booking; agent-assisted requests require the worker's approved assigned agent |
| `GET /bookings/mine` | CUSTOMER, WORKER, AGENT | — | Own bookings / incoming worker bookings / assigned-agent bookings |
| `GET /bookings/:id` | Booking customer, worker, or assigned agent | — | Booking and status history; others are forbidden |
| `PATCH /bookings/:id/status` | CUSTOMER, WORKER, AGENT | `{ "status" }` | Validates ownership and state transition; agents can only set `WORKER_CONTACTED`, workers must explicitly accept |
| `POST /reviews` | CUSTOMER | `{ "bookingId", "rating": 1..5, "comment?" }` | `201` pending moderation; only the customer of a completed booking; one review per booking |
| `POST /agents/profile` | AGENT | `{ "organizationName?", "area", "address?" }` | Creates own pending agent profile |
| `GET /agents/profile` | AGENT | — | Own agent profile |
| `GET /agents/workers` | Approved AGENT | — | Assigned workers with contact details for agent operations |
| `PATCH /agents/workers/:workerId` | Approved AGENT assigned to worker | Worker profile fields | Updates only assigned worker |
| `GET /categories` | Public | — | Active categories (empty until admin creates them) |
| `GET /locations` | Public | — | Active locations (empty until admin creates them) |
| `GET /admin/stats` | ADMIN | — | Basic counts for users, workers, bookings, pending reviews, and unapproved agents |
| `GET /admin/users` | ADMIN | Optional `role`, `page`, `limit` | Paginated user list without password hashes |
| `PATCH /admin/users/:id/status` | ADMIN | `{ "isActive?": boolean, "isVerified?": boolean }` | Changes account status/verification |
| `GET /admin/agents` | ADMIN | Optional `isApproved` (`true`/`false`) | Agent approval queue/list |
| `PATCH /admin/agents/:id/approval` | ADMIN | `{ "isApproved": boolean }` | Approves or revokes an agent profile |
| `GET /admin/workers` | ADMIN | — | Latest 100 worker profiles with contact details |
| `PATCH /admin/workers/:id/verification` | ADMIN | `{ "isVerified": boolean }` | Changes worker verification |
| `GET /admin/bookings` | ADMIN | Optional booking `status` | Latest 100 bookings |
| `GET /admin/reviews/pending` | ADMIN | — | Pending review queue |
| `PATCH /admin/reviews/:id/moderation` | ADMIN | `{ "status": "APPROVED"\|"REJECTED" }` | Moderates review and recalculates worker rating |
| `POST /admin/categories` | ADMIN | `{ "name", "nameEn?" }` | Creates a category |
| `PATCH /admin/categories/:id/status` | ADMIN | `{ "isActive": boolean }` | Activates/deactivates a category without deleting it |
| `POST /admin/locations` | ADMIN | `{ "name", "city?" }` | Creates a location |
| `PATCH /admin/locations/:id/status` | ADMIN | `{ "isActive": boolean }` | Activates/deactivates a location without deleting it |
| `GET /test/customer` | CUSTOMER | — | Existing role-check smoke endpoint |
| `GET /test/worker` | WORKER | — | Existing role-check smoke endpoint |

### Booking transition rules

* New requests start at `PENDING`.
* An assigned approved agent may change `PENDING` to `WORKER_CONTACTED`; agents cannot accept or confirm work.
* The assigned worker may accept or reject a `PENDING` or `WORKER_CONTACTED` request, then move `ACCEPTED` to `IN_PROGRESS` and `IN_PROGRESS` to `COMPLETED`.
* The booking customer may cancel only `PENDING`, `WORKER_CONTACTED`, or `ACCEPTED` requests.
* Concurrent state changes return `409`; unauthorized actions return `403`.

## Postman

Import `postman/Shromik.postman_collection.json`. Set the collection's `baseUrl`, then register a customer and log in; the Login request stores the returned token in the collection variable. Set `workerId` and `bookingId` from responses to run the booking/review flow. Administrative and agent requests require accounts created through authorized administrative operations.

## Scope and known limitations

Implemented workflows are the public worker directory, registration/login/profile/password, worker profile and agent consent/assignment, customer bookings, worker/agent booking transitions, reviews with admin moderation, basic agent worker management, basic admin user/agent/review/catalog operations, and role-protected endpoints.

Not implemented: stakeholder organization model/dashboards and isolation, admin audit logs/complaints/announcements/reports/suspicious-account dashboard, admin booking-management UI, agent earnings/incentives, worker/customer dashboard screens, customer review edit flow, file uploads, email/phone verification, refresh tokens, token revocation, notification delivery, and complete client-side integration of every API. A new admin/agent/stakeholder account provisioning workflow is not exposed publicly; a trusted operator must provision the initial authorized accounts. These limitations must be addressed before representing the full master-prompt scope as complete.
