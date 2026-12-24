# HelpDesk Pro — Frontend

Next.js (App Router) + React + TypeScript + Tailwind CSS 4. shadcn-style
components are built locally in `src/components/ui/`; charts are hand-rolled
CSS bars / SVG donut. No automated testing frameworks (manual QA only).

## Run
```bash
npm install
npm run dev        # http://localhost:3001
```
Copy `.env.example` to `.env.local` if needed. The API client
(`src/lib/api.ts`) targets `NEXT_PUBLIC_API_URL` (default
`http://localhost:5001`, contract in `../docs/api-contract.md`) with
`credentials: "include"` + Bearer token from localStorage.

## Demo mode
`NEXT_PUBLIC_DEMO_MODE=true` forces the in-browser mock (`src/lib/demo.ts`);
it also activates automatically if the backend is unreachable. The mock
implements the same contract and business rules (role visibility, internal
comments hidden from employees, SLA deadlines, dashboard aggregates, CSV
export) with seeded data in localStorage. Demo accounts are listed on the
login page (admin/agent/employee @helpdesk.local).
