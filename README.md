# Green Diamond

Unified application shell for the supplied Marketing and Executive offline pilots. **Operation One is intentionally a placeholder** until its definition and source materials are supplied; it is not mapped to the Operations & Systems advisor.

## Local setup

1. Install Python 3.10+ and Node.js 20.9+.
2. Install backend dependencies and start FastAPI:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   .\scripts\start-backend.ps1
   ```

3. In a second terminal, start Next.js:

   ```powershell
   Copy-Item frontend\.env.example frontend\.env.local
   Set-Location frontend
   npm install
   npm run dev
   ```

4. Open `http://localhost:3000`. The sample buttons run only bundled synthetic fixtures; the API does not expose live-model or external-action execution.

Run the preserved Python suites with `.\scripts\test.ps1`. See `docs\architecture.md`, `docs\product-entitlements.md`, and `docs\consolidation-inventory.md`.