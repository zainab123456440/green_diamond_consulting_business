# Green Diamond

Unified application shell for Marketing and Executive role definitions and **Operation One** with five role-specific advisory draft workflows. Marketing and Executive live client workflows are not implemented yet; Operation One remains separate from the Executive Operations & Systems advisor.

## Local setup

1. Install Python 3.10+ and Node.js 20.9+.
2. Install backend dependencies and start FastAPI:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
   # Set SUPABASE_URL and the public anon/publishable key in backend\.env.
   # Set OPENAI_API_KEY to enable Operation One draft generation.
   .\scripts\start-backend.ps1
   ```

3. In a second terminal, start Next.js:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

4. Add your Supabase project URL and anon or publishable key to `frontend\.env.local`, then restart Next.js. See `docs\supabase-auth.md` for sign-in and `docs\database-setup.md` for migrations and protected data APIs. The committed env examples contain placeholders only.
5. Open `http://localhost:3000` and sign in with a Supabase email/password account. Product modules are at `/marketing`, `/executive`, and `/operation-one`; each has its own unconfigured Essential, Growth, and Enterprise Kajabi membership cards at the bottom. Marketing and Executive show setup requirements only: their authenticated agent runtime has no module-specific input, persistence, or result workflow. Operation One workflows require a signed-in organization member plus configured Supabase and OpenAI access; they save advisory drafts for human review and do not perform external actions. Local test fixtures are not exposed as product demos.

Apply both database migrations with the Supabase CLI as documented in `docs\database-setup.md`. Run the preserved Python suites with `.\scripts\test.ps1`. See `docs\architecture.md`, `docs\production-readiness.md`, `docs\product-entitlements.md`, `docs\supabase-auth.md`, `docs\database-setup.md`, and `docs\consolidation-inventory.md`.