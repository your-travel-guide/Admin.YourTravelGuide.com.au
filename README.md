# YourTravelGuide Admin

Admin site for the YourTravelGuide API: feed and job status, bulk refresh, hotel pins, users and the activity log.

- `npm run dev` runs it on http://localhost:3100.
- `API_BASE_URL` (in `.env.local`, see `.env.example`) points it at the API. The browser never calls the API directly;
  pages and server actions call it from the server with the signed-in user's token.
- Sign-in, lockout and permissions are enforced by the API (`/api/admin/*`, see the API's `Auth/AdminAuth.cs`).
  The first account comes from the API's `Admin:Bootstrap*` settings; add more on the Users page.
