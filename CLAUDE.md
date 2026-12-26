# CLAUDE.md

SmartExpense Tracker: a React 19 + TypeScript + Vite 6 + Tailwind 4 personal finance app. Static site on GitHub Pages; Supabase provides authentication and the database. Setup and deployment steps are in [README.md](README.md).

## Commands

- `npm run dev`: dev server at http://localhost:3000/SmartExpense-Tracker/
- `npm run lint`: type check (`tsc --noEmit`)
- `npm run build`: production build into `dist/`

There are no tests. After a change, run `lint` and `build`, and say what was not tried in a browser.

## Environment

`.env.local` (ignored by Git) holds `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The deploy workflow reads repository secrets with the same names.

- Never write real keys or URLs into tracked files, docs or output.
- Never use the secret or `service_role` key in this project: `VITE_` values are public.
- `.env.example` lists the variable names with no values. The Gemini, Express and dotenv dependencies are unused, left over from the AI Studio template.

## Structure

- `src/App.tsx`: `AuthProvider` → sign-in gate → `AppProvider` → pages. Pages are switched by `activeTab` state; there is no router.
- `src/context/AuthContext.tsx`: session, password recovery, sign-out.
- `src/context/AppContext.tsx`: all app data and actions. Components use `useApp()` and never call Supabase for data.
- `src/lib/database.ts`: the only place that queries tables. Maps camelCase fields to snake_case columns.
- `src/lib/browserData.ts`: reads old `smart_expense_*` localStorage keys for the one-time import.
- `src/components/`: one `*View.tsx` per page, plus `Sidebar`, `AuthScreen`, `ImportBanner`, `TransactionsTable`.
- `supabase/schema.sql`: tables, Row Level Security and grants.

## Data flow rules

- State updates first, then the write is queued through `save()` in `AppContext`, so writes run in order. On failure it shows a message and reloads from the database.
- Do not write app data to localStorage.
- IDs are client-generated strings (`tx_`, `sg_`, `br_`). The primary key is `(user_id, id)`.
- Supabase returns at most 1000 rows per request by default; `fetchRows` paginates.
- Restore writes the new rows before deleting old ones, so a partial failure does not lose data.
- A new stored field needs changes in `types.ts`, `schema.sql`, and both `toRow` and `fromRow` in `database.ts`.

## Supabase rules

Table columns, auth settings and troubleshooting are in [docs/SUPABASE.md](docs/SUPABASE.md). Update it when the schema changes.

- Every table has `user_id` referencing `auth.users` with `on delete cascade`.
- Every table has Row Level Security enabled, with a policy limiting `authenticated` users to `auth.uid() = user_id`.
- Grant access to `authenticated` only; revoke it from `anon`.
- `schema.sql` is run by hand in the SQL Editor. It uses `create table if not exists`, so rerunning it does not change existing tables: give the user an `alter table` statement for column changes.
- Do not run or suggest destructive SQL without saying which data is lost.

## Deployment

- `.github/workflows/deploy.yml` deploys on every push to `main` or `master`, so pushing to `main` publishes the site.
- `base` in `vite.config.ts` is `/SmartExpense-Tracker/` and must match the repository name.
- Auth redirects use `window.location.origin + pathname`; that address must be in Supabase's redirect URLs.
- The workflow uses Node 22, the minimum `@supabase/supabase-js` declares.

## Known issues

- The budget is monthly, but spending is totalled across all time (`App.tsx`, `BudgetView.tsx`, `Sidebar.tsx`).
- The About page links to `/SmartExpenseTracker.zip`, which is not in the repository.
- Default dates come from `toISOString()` (UTC), so they can be a day off near midnight.
