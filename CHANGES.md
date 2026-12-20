# Shromik — changes in this fixed version

UI/design was NOT changed. All fixes are functional and reuse the existing
layout, colours and component styles.

## Latest: mobile responsive view (2026-12-20)
- Desktop layout/design unchanged; all changes apply below the existing
  sm/md/lg breakpoints and reuse the current styles and colours.
- Header: hamburger menu on mobile (nav links, login, my bookings, logout);
  logged-in header no longer overflows the phone width, which previously
  widened the whole page and cut off the dashboard on the right.
- Hero/search, worker/featured/review cards, filters and chips stack and
  wrap at phone width; wage/availability/sort controls go full width.
- Dashboard (customer/worker/agent/admin): metric cards in 2-3 columns,
  panels/forms full width, submit buttons full width, long emails wrap.
- Chat: conversation list scrolls above the thread, bubbles and send box
  fit a 375px screen. Modals fit small screens with dvh height.
- Form text is 16px on mobile so phone browsers do not auto-zoom on focus;
  horizontal overflow is clipped.

## In-app messaging (2026-12-18)
- A chat thread opens as soon as a booking is sent — customer <-> worker
  for direct bookings, customer <-> agent (labelled "on behalf of the
  worker") for agent-assisted bookings, so phoneless workers are reached
  through their agent. No booking means no chat.
- Real-time delivery via Socket.IO (JWT-authenticated, participant-checked
  on join/send/read) with REST fallback: conversation list, history,
  send, mark-read, unread count. Unread badge in the dashboard.
- Booking status changes post system messages rendered in the viewer's
  language. Admins cannot read chats. Phone numbers stay hidden.
- Fixed: a new worker's first profile load could fail against the 2dsphere
  index because an empty locationPoint subdocument was created.

## Option-based profiles + Bangladesh phone validation (2026-12-18)
- Phone fields show a fixed +880 prefix and accept only the 11-digit local
  mobile number (01XXXXXXXXX). The server validates and normalizes the same
  way (+880/880 input is stored in the existing local form); foreign or
  malformed numbers are rejected. No SMS/OTP verification.
- Worker work type is a dropdown from the canonical profession list;
  profession/services, skills and working areas are multi-select chips from
  the same canonical lists (15 Chattogram areas). Nothing outside the lists
  can be entered, and the server rejects non-list values. The detailed
  address stays free text and private; search matching uses the chosen
  canonical working areas only.
- Customer area filter is multi-select chips from the canonical area list;
  the hero search area is a canonical dropdown.
- Agent add-worker and agent area use the same option controls/validation.
- Existing profiles keep displaying/searching; known legacy spellings map
  to canonical values when the profile is next saved.

## 1. GPS
- Worker dashboard: "Turn on GPS sharing" asks for browser location
  permission and then shares the live location (updated while the dashboard
  is open, saved to the database at most every 20 seconds).
  Coordinates + `locationUpdatedAt` are stored on the worker only while
  sharing is enabled. "Turn off GPS sharing" stops it and removes the
  stored location. If permission is denied, the worker can still type
  address/working areas manually.
- Employer side: "Use GPS" / "আমার বর্তমান অবস্থান ব্যবহার করুন" sorts
  workers nearest first and shows the distance (km) on worker cards.
  "Clear GPS" turns it off. Exact coordinates and the worker's typed
  address are never shown publicly — only distance and area.

## 2. Loading text
- Login now shows "লগইন হচ্ছে…" (English: "Logging in…").
- Registration now shows "নিবন্ধন হচ্ছে…" (English: "Registering…").
- Worker search keeps "কর্মী খোঁজা হচ্ছে…" / "Finding workers…".

## 3. Search by area and by amount
- Area search now works with Bangla names, English names and misspellings
  (e.g. পাঁচলাইশ, Panchlaish, Panchlaishh all find the same workers).
  Previously, typed area search geocoded the name and then only showed
  workers who had GPS coordinates, and Bangla names never matched English
  stored areas.
- Typing a money amount in search (800, ৳৮০০, 1,000 taka) now shows workers
  whose expected wage is within that amount. The min/max wage filters and
  `?budget=` / `?maxWage=` API parameters do the same.

## 4. Worker dashboard address
- There is now an address field in the worker dashboard. It saves to the
  database (`address` on the Worker model) and is still there after reload.
  Previously there was no address field at all, so a typed address had
  nowhere to be stored.
- The typed address/working areas are fuzzy-matched to the included
  Chattogram area list (15 areas, Bangla + English + spelling variants),
  even with misspellings. The canonical area is stored as `canonicalArea`,
  suggestions appear while typing, and the matched area is shown under the
  field. The free-text address stays private; only the area is public.

## 5. About Us story
- The existing About section now includes "শ্রমিকের পেছনের গল্প" /
  "The story behind Shromik" — why the project exists (informal workers
  waiting for work while households search for trusted help, fair wage and
  dignity of labour), in both Bangla and English following the language
  toggle. No statistics or claims were invented.

## Registration error fix
- "Request body must be a JSON object" came from logout: the client sent a
  POST with no body and the server's body-validation middleware rejected
  empty bodies. Empty-body requests are now treated as `{}`, and the client
  logout sends an empty JSON object. Bodies that are present but not a JSON
  object are still rejected.

## How to run
1. Server: copy `server/.env.example` to `server/.env`, fill in your own
   `MONGO_URI` and `JWT_SECRET`, then `cd server && npm install && npm run dev`
   (http://localhost:5000).
2. Client: `cd client && npm install && npm run dev`
   (http://localhost:5173). `client/.env.example` shows `VITE_API_URL`.
3. MongoDB Atlas: add your own current IP in Atlas → Network Access,
   otherwise the server cannot connect from your laptop.
4. GPS needs a secure context: it works on `localhost` and on HTTPS sites.
   On a plain-HTTP deployed site the browser will block geolocation.

## Tests run
- Server unit tests: 20/20 pass (`cd server && npm test`, with a
  `JWT_SECRET` set in the environment).
- API integration test against an in-memory MongoDB: register, login,
  empty-body logout, address save + fuzzy match + persistence after reload,
  area search (Bangla/English/misspelled), amount/budget search, GPS
  distance sort, GPS off clearing the stored location — all passed.
- Client production build (`npm run build`) succeeds.

## 6. Section order (second round)
- Home page order is now: header/hero → Available Workers
  (চট্টগ্রামের উপলব্ধ কর্মী) → Featured Workers → Customer Reviews →
  About → FAQ → footer. Only the section order changed; design unchanged.

## 7. Language purity (second round)
- Bangla mode shows Bangla only, English mode English only, across the
  home page, worker cards, dashboard (worker/customer/agent/admin), FAQ,
  footer and info pages.
- Area names always display in the current language whatever spelling is
  stored: "Pachlaish" shows as পাঁচলাইশ in Bangla mode and Panchlaish in
  English mode (same for Agrabad/আগ্রাবাদ and every included area).
- Professions/categories translate both ways (Plumber = প্লাম্বার,
  Worker = কর্মী, Home Cleaner = পরিচ্ছন্নতাকর্মী, all categories covered),
  including in booking history, reviews and admin lists.
- "4 years experience" is now "৪ বছরের অভিজ্ঞতা" in Bangla mode; counts,
  wages, ratings and distances use Bangla digits in Bangla mode and Latin
  digits in English mode. Dates follow the language too.
- Mixed strings fixed, e.g. "সব Filter Reset করুন" → "সব ছাঁকনি মুছুন",
  "GPS ব্যবহার করুন" → "জিপিএস ব্যবহার করুন", dashboard labels, GPS
  messages, demo reviews and server error messages are localized
  (unmapped server errors show a generic Bangla message in Bangla mode).
- Names, bio and free-typed skills written by the worker are shown exactly
  as entered (they cannot be auto-translated); known skill/category values
  are translated.

## 8. Agent stakeholder, admin overview, security & scale (third round)

UI/design unchanged; new panels reuse the existing dashboard styles.
Bangla mode shows Bangla only, English mode English only, including all
new agent/admin/captcha strings.

### Agents and phoneless workers
- Registration now offers the **Agent** account type. Choosing it shows
  area (required), organization name and address (optional), plus a note
  that admin approval is needed before managing workers. The server
  creates the agent profile as pending (`isApproved: false`).
- Workers no longer require an account: `Worker.user` is optional
  (sparse unique index; the field is left absent, not null, for
  account-less workers). New fields: `displayName`, `contactPhone`
  (optional, private), `agentConsent`.
  - Existing Atlas databases: drop the old non-sparse `user_1` index on
    `workers` (Atlas → Browse Collections → workers → Indexes) and
    restart the server once so it is recreated as sparse.
- Agent dashboard: profile status panel (create-profile form if none,
  pending-approval notice, approved state), **Add a Worker** form for
  workers without phones (consent checkbox required, phone optional,
  fuzzy canonical-area matching from address/working areas), and a
  my-workers list with availability toggle and deactivate/reactivate.
  Server: `POST /api/agents/workers`, extended `GET/PATCH
  /api/agents/workers[/:id]` (approved + active agents only, own workers
  only).
- Public search/profile/reviews include account-less workers with their
  display name and the existing agent-managed label (`hasAccount: false`
  in the API). Direct booking of an account-less worker is rejected;
  booking must be agent-assisted, and the booking dialog no longer
  offers direct hiring for them.
- Booking policy: an approved active assigned agent may move a booking
  PENDING → WORKER_CONTACTED/ACCEPTED/REJECTED, WORKER_CONTACTED →
  ACCEPTED/REJECTED, ACCEPTED → IN_PROGRESS, IN_PROGRESS → COMPLETED,
  from both the dashboard and booking history.

### Admin overview
- Stats keep the old fields and add breakdowns: users by role
  (customer/worker/agent), workers direct vs agent-managed vs offline
  (no account), bookings by status — shown as three panels.
- Agent panel shows organization, area and managed-worker count; worker
  panel shows display-name fallback, agent-managed label with the
  agent's name, active/inactive state and an activate/deactivate toggle
  (`PATCH /api/admin/workers/:id/status`); bookings panel shows customer,
  worker (display-name fallback), hiring method, agent name when
  agent-assisted, and status.
- First admin: `npm run create-admin` in `server/` creates/promotes an
  admin from `ADMIN_NAME`, `ADMIN_PHONE`, optional `ADMIN_EMAIL`,
  `ADMIN_PASSWORD` environment variables (password hashed, never
  printed). Exact PowerShell steps are in README.md. Public registration
  still cannot create an ADMIN.

### Security
- Security headers middleware (nosniff, frame DENY, referrer policy,
  permissions policy with geolocation for this origin, HSTS only in
  production) and `X-Powered-By` removed.
- NoSQL-injection guard: body/query keys containing `$` or `.` (or
  `__proto__`/`constructor`/`prototype`) are rejected with 400, e.g.
  `{"phone":{"$gt":""}}` and `?search[$gt]=x`.
- `/api/test` routes removed entirely (they were unused).
- Optional Cloudflare Turnstile captcha, **off by default**: set
  `TURNSTILE_SECRET_KEY` on the server (Render) and
  `VITE_TURNSTILE_SITE_KEY` on the client (Vercel) to require a verified
  captcha token on register/login. How to get keys is in README.md.
- Profile photos are resized/compressed in the browser before storage
  (max 512px, JPEG quality 0.78) and the server only accepts
  `data:image/jpeg|png|webp` or http(s) image URLs — no executable
  uploads.
- Honest limits: app-level DoS mitigation is rate limiting + 1 MB body
  limit + pagination. Volumetric DDoS protection needs Cloudflare or
  the hosting layer in front; malware protection is dependency hygiene
  plus the no-executable-upload rule above.

### Scale (1000 users)
- Indexes added: `Worker.agent`, `Worker {isActive, createdAt}`,
  `Booking {agent, status}`, `Booking {customer/worker, createdAt}`,
  `User.role`.
- Auth rate limiting is now generous for shared IPs: 20 attempts per
  15 minutes per IP+phone, 300 per IP (in-memory; multi-instance
  deployments count per instance — use Redis before scaling out).
- Load sanity check in the integration suite: 1000 extra workers
  (400 direct / 300 agent-managed / 300 offline) on top of the flow
  data; public search by area and by profession and admin stats each
  answered in roughly 10–45 ms locally. That shows the queries/indexes
  are fine at this size; it is not a production capacity guarantee. On
  free tiers the real bottleneck is hosting: Render free sleeps after
  inactivity and has little RAM, Atlas M0 storage is 512 MB.

### Tests run (third round)
- Server unit tests pass (`cd server && npm test`); the booking-policy
  test now covers the agent transition matrix.
- Integration suite `server/test/agentFlow.integration.test.js` against
  a local MongoDB (skipped unless `SHROMIK_TEST_MONGO_URI` is set):
  agent registration pending → unapproved cannot add → admin approval →
  phoneless worker added and found by area/profession/name search →
  direct booking rejected → agent-assisted booking completed by the
  agent → admin stats breakdowns/agent worker count → admin status
  toggle hides/restores → security checks (headers, NoSQL operator
  rejection, oversized payload 413, bad profile-image rejection,
  cross-agent edit/transition denied, non-admin blocked) → 1000-worker
  load sanity with timings.
- Client production build succeeds.
- `npm audit` could not run in the build environment (registry audit
  endpoint blocked); safe in-range patch updates were applied instead
  (mongoose, tailwind, vite). Run `npm audit` on your laptop for the
  full report; do not use `npm audit fix --force`.
