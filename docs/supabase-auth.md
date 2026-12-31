# Supabase sign-in setup

The Next.js frontend uses Supabase Auth for email/password sign-in. FastAPI independently verifies asymmetric access JWTs using Supabase's published JWKS and forwards the user bearer token to PostgREST. Database Row Level Security remains the final tenant-isolation layer.

1. In the Supabase project dashboard, find the project URL and the public anon key (or publishable key) under **Project Settings → API**.
2. In **Authentication → Sign In / Providers**, enable **Email** and configure email/password sign-in for the project.
3. Put the URL and one public key in `frontend/.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   # Or use NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY instead.
   ```

4. Restart the Next.js development server after changing the env file, then sign in with an account enabled in that Supabase project. For deployed builds, set the public variables before building and rebuild/redeploy after changing them.

5. Configure auth redirect URLs in **Authentication → URL Configuration**:

   - Local sign-up and recovery: `http://localhost:3000/` and `http://localhost:3000/reset-password`
   - Production: your deployed site URL and `https://your-domain/reset-password`

   Add each exact URL to the Supabase allowed redirect URL list. Password recovery links use `/reset-password`; sign-up confirmation uses `/`.

The frontend also provides `/sign-up` and `/forgot-password`. Supabase may require email confirmation before a new account can sign in. The reset screen requires a valid recovery session from the emailed link and validates that both passwords match and contain at least 8 characters.

`frontend/.env.local` is ignored by Git. `frontend/.env.example` contains placeholders only. Never put a Supabase service-role key or any secret key in a `NEXT_PUBLIC_` variable or browser code. For the backend data API, configure `SUPABASE_URL` and the same public anon/publishable key in `backend/.env` from `backend/.env.example`; the backend uses the caller's access token, not a service-role key.

For a local UI preview only, you may set `NEXT_PUBLIC_ENABLE_LOCAL_PREVIEW=true` in the ignored `frontend/.env.local`. This bypasses the frontend login gate only when Next.js is not running in production and displays a persistent warning banner. It does not grant an access token or weaken FastAPI JWT, organization-membership, or database RLS checks; protected data and agent-run routes remain unavailable without valid authentication. To restore compulsory frontend authentication, set the flag to `false` or remove it, then restart Next.js. The committed `.env.example` keeps the flag disabled by default. Never enable this option for a deployed or production environment.

The synthetic/demo endpoints and public catalogs remain unauthenticated and contain no production tenant data. Only the authenticated data routes are protected by JWT verification plus membership checks and RLS. See `docs/database-setup.md` for applying the schema and the current deployment limitations.
