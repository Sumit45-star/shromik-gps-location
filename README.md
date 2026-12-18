# Shromik

Shromik is a React/Vite frontend with an Express/Mongoose backend.

## Project structure

- `client/` React + Vite frontend
- `server/` Express API and MongoDB models/routes
- `postman/` API collection
- `docs/` API notes

## Requirements

- Node.js 20.19+ or 22.12+ (Node.js 24 is also suitable)
- MongoDB Atlas cluster and a database user
- Firebase project (the current frontend contains Firebase SDK initialization; the current login/register flow still uses the existing backend JWT API)

## Setup

### 1. Backend

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` locally and set:

- `PORT=5000`
- `MONGO_URI` to the Atlas connection string
- `JWT_SECRET` to a new long random secret
- `CLIENT_ORIGINS=http://localhost:5173`

Never commit or share `.env`.

Start backend:

```powershell
npm run dev
```

Health endpoint: `http://localhost:5000/api/health`

### 2. Frontend

Open a second terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

If the backend is hosted elsewhere, create `client/.env` with:

```env
VITE_API_URL=http://localhost:5000/api
```

## MongoDB TLS troubleshooting

If the backend reports `ECONNRESET` before TLS is established, this is a network/TLS transport failure occurring before MongoDB authentication. Check Atlas Network Access, the cluster state, Windows security/network filtering, and test from another trusted network. Do not disable TLS certificate verification and do not put credentials in source code.

On Windows PowerShell, if Node.js does not use the Windows certificate store correctly, you can test in that terminal with:

```powershell
$env:NODE_OPTIONS="--use-system-ca"
npm run dev
```

This setting applies only to that PowerShell session.

## Security notes

- The distributed project intentionally does not include `.env` files or `node_modules`.
- Rotate any MongoDB database password or JWT secret that was previously shared in a chat, screenshot, ZIP, or repository.
- Firebase web configuration is client-side configuration, but authentication providers and authorized domains must be configured in Firebase Console.


## Location search and GPS

- Customers can search by area name or use browser GPS from the homepage.
- Worker profiles can store a GPS point using the worker dashboard.
- Coordinates use MongoDB GeoJSON Point format: `[longitude, latitude]`.
- Nearby search returns workers within 30 km when GPS coordinates are supplied.
- Place-name lookup uses OpenStreetMap Nominatim from the backend; it needs outbound internet access and is subject to the provider's usage policy.
- Browser GPS requires user permission and a secure context (HTTPS, or localhost during development). Manual area search remains available when GPS is denied.

## In-app messaging

Sending a booking opens a chat thread in the dashboard: customer and worker
talk directly for direct bookings, and customer and agent talk (labelled as
on behalf of the worker) for agent-assisted bookings. Messages are stored in
MongoDB, delivered in real time with Socket.IO, and booking status changes
appear as system messages. Only the two participants can read or send;
admins cannot read chats, and phone numbers stay hidden.

## Agents and workers without phones

Many workers have no phone/smartphone, so an **agent** (a trusted local
person or organization) can register from the normal registration form by
choosing the Agent account type and giving their area. An admin must
approve the agent in the admin dashboard before the agent can add workers.
From the agent dashboard, an approved agent adds worker profiles (name,
work, wage, area; phone optional; the worker's consent is required),
updates availability, and handles their bookings end to end
(contacted → accepted → in progress → completed). Customers see these
workers in search with an "agent managed" label and must book them
through the agent; direct booking is rejected by the server.

## Creating the first admin

Public registration can never create an ADMIN. Create the first admin
once from the `server` folder (with `server/.env` already filled in), in
Windows PowerShell:

```powershell
cd server
$env:ADMIN_NAME="Your Name"
$env:ADMIN_PHONE="01XXXXXXXXX"
$env:ADMIN_EMAIL="you@example.com"
$env:ADMIN_PASSWORD="a-long-strong-password"
npm run create-admin
```

`ADMIN_EMAIL` is optional. The password is read from the environment,
hashed, and never printed. If an account with that phone already exists
it is promoted to ADMIN and its password is reset to `ADMIN_PASSWORD`.
Then log in on the website with that phone number and password, and open
the dashboard. On Render, run the same command in the service Shell with
the same environment variables set.

> Existing database note: older databases have a non-sparse unique index
> named `user_1` on the `workers` collection. Account-less workers need
> the new sparse version. In Atlas → Browse Collections → `workers` →
> Indexes, drop `user_1`, then restart the server once; Mongoose recreates
> it as sparse. Fresh databases need nothing.

## Optional captcha (Cloudflare Turnstile)

Captcha is **off by default**; local/demo use needs no keys. To enable:

1. Create a free Cloudflare account → Turnstile → Add widget, with your
   site's domain (and `localhost` for local testing). You get a **site
   key** and a **secret key**.
2. Client (Vercel → Project → Settings → Environment Variables, then
   redeploy): `VITE_TURNSTILE_SITE_KEY=<site key>`
3. Server (Render → Service → Environment): `TURNSTILE_SECRET_KEY=<secret key>`
4. For local testing put the same values in `client/.env` and
   `server/.env` instead.

When enabled, register/login show the Turnstile widget and the server
verifies the token before accepting the request. Turnstile tokens are
single-use, so after registering the user is asked to log in separately.

## Security and scale notes

- Security headers on every response, `X-Powered-By` removed, HSTS in
  production, NoSQL-operator keys (`$...`, dotted keys) rejected in body
  and query, 1 MB JSON body limit, paginated lists.
- Auth rate limiting: 20 attempts per 15 minutes per IP+phone and 300
  per IP. Counters are in-memory, so with multiple server instances each
  counts separately; use a shared store (e.g. Redis) before scaling out.
- These app-level measures slow down abuse but cannot absorb a volumetric
  DDoS; put the site behind Cloudflare (or the host's protection) for
  that. There are no executable file uploads: profile photos are resized
  in the browser (max 512px JPEG) and stored as a validated data URL or
  an http(s) image URL only.
- Indexes cover agent/worker/booking lookups and admin counts. The real
  capacity bottleneck on free tiers is hosting (Render free sleeps and
  has little RAM; Atlas M0 has 512 MB storage), not the app code.
