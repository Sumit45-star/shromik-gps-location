# Shromik Dashboard Notes

The client now includes role-based dashboards:

- CUSTOMER: booking overview, booking cancellation where allowed, and review submission for completed bookings.
- WORKER: editable personal details, compressed profile-photo upload, profession, category, skills, daily wage, working areas, availability, experience, public bio, and job request history. Customers can see the worker name, photo, profession, skills, bio, experience, availability, and wage; phone and email remain private.
- AGENT: assigned booking overview and worker-contact relay action.
- ADMIN: platform metrics, user activation, worker verification, agent approval, pending-review moderation, and recent bookings.

The client dashboard uses the existing `/api/bookings` and `/api/admin` routes in the server. Admin routes are protected by the server's `ADMIN` role middleware.

The homepage displays three clearly labelled demo reviews only when no approved customer reviews are available. These are frontend sample content and are not saved to MongoDB or counted in worker ratings.

To open a dashboard, sign in and select your account name in the header. An admin account must already have the `ADMIN` role in the database; normal registration should not be used to create an admin account.

Worker photos are resized in the browser and stored as a compact image data URL in the worker profile. The API accepts JPEG, PNG, and WebP data URLs or an HTTP(S) image URL. The JSON request limit is 1 MB.
