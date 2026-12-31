# Green Diamond

Unified application shell for the supplied Marketing and Executive offline pilots, plus an **Operation One role catalog** for five operations roles. Operation One exposes role definitions only; no workflows are enabled, and it is not mapped to the Executive Operations & Systems advisor.

## Local setup

1. Install Python 3.10+ and Node.js 20.9+.
2. Install backend dependencies and start FastAPI:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
   # Set SUPABASE_URL and SUPABASE_ANON_KEY in backend\.env before using authenticated data routes.
   .\scripts\start-backend.ps1
   ```

3. In a second terminal, start Next.js:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

4. Add your Supabase project URL and anon or publishable key to `frontend\.env.local`, then restart Next.js. See `docs\supabase-auth.md` for sign-in and `docs\database-setup.md` for migrations and protected data APIs. The committed env examples contain placeholders only.
5. Open `http://localhost:3000` and sign in with a Supabase email/password account. Product modules are at `/marketing`, `/executive`, and `/operation-one`; shared tier metadata is at `/entitlements`. The sample buttons run only bundled offline/synthetic outputs; the API does not expose live-model or external-action execution.

Apply the database migration with the Supabase CLI as documented in `docs\database-setup.md`. Run the preserved Python suites with `.\scripts\test.ps1`. See `docs\architecture.md`, `docs\product-entitlements.md`, `docs\supabase-auth.md`, `docs\database-setup.md`, and `docs\consolidation-inventory.md`.