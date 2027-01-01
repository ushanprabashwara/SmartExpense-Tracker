# SmartExpense Tracker

A personal finance web app for tracking income, expenses, budgets, savings goals and bill reminders. You sign in to an account, so your data is available on every device you use.

## Features

- Income and expense tracking with categories, payment methods and a quick-add popup
- Monthly budget limit with an over-budget warning
- Savings goals and bill reminders
- Charts and reports
- Multiple currencies (including LKR)
- JSON backup and restore, with a confirmation before your data is replaced
- Email and password or Google sign-in, with password rules and password reset

## Tech stack

React 19, TypeScript, Vite 6, Tailwind CSS 4, Recharts and Supabase (authentication and Postgres database). The app is a static site with no server of its own.

## Setup

You need Node.js 22 or later (required by `@supabase/supabase-js`) and a [Supabase](https://supabase.com) project.

### 1. Install

```bash
npm install
```

### 2. Create the database

In the Supabase dashboard, open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.

### 3. Set the environment variables

Create a file named `.env.local` in the project root:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your project's publishable (or `anon`) key |

Never use the secret or `service_role` key here. Everything prefixed with `VITE_` ends up in the public JavaScript bundle. Git ignores `.env.local`.

### 4. Configure sign-in

In the Supabase dashboard:

- **Authentication → URL Configuration:** add `http://localhost:3000/**` and your live site address to the redirect URLs.
- **Authentication → Sign In / Providers:** enable Email. For the Google button, also enable Google with OAuth credentials from Google Cloud Console.
- **Password rules:** under the Email provider, set the minimum length to 10 and require lowercase and uppercase letters, digits and symbols. The app asks for the same rules. If you change them, update [`src/lib/password.ts`](src/lib/password.ts) too.
- **Email delivery:** Supabase's built-in email service is only for testing. It sends to members of your Supabase organisation, at a low rate. Set up your own SMTP service before other people sign up.

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000/SmartExpense-Tracker/>.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server on port 3000 |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Type-check with TypeScript |
| `npm run clean` | Delete build output (needs a Unix-style shell such as Git Bash) |

There are no automated tests yet.

## Folder structure

```
.github/workflows/deploy.yml   GitHub Pages deployment
supabase/schema.sql            Database tables and security rules
src/
  main.tsx                     Entry point
  App.tsx                      Sign-in gate, page switching, quick-add popup
  types.ts                     Shared types, categories and currencies
  index.css                    Tailwind theme and global styles
  components/                  Pages (*View.tsx), sidebar, sign-in screen, banners, restore dialog
    auth/                      Parts of the sign-in screen
  context/
    AuthContext.tsx            Sign-in session
    AppContext.tsx             App data and every action that changes it
  lib/
    supabase.ts                Supabase client
    database.ts                Database reads and writes
    backup.ts                  Checks a backup file before it is restored
    browserData.ts             Data left over from the earlier browser-only version
    budget.ts                  Monthly budget calculations
    date.ts                    Today's date in local time
    password.ts                Password rules
```

## Data and security

Full details are in [docs/SUPABASE.md](docs/SUPABASE.md).

| Table | Holds |
|---|---|
| `transactions` | Income and expenses |
| `savings_goals` | Savings goals |
| `bill_reminders` | Bill reminders |
| `user_settings` | Budget, currency and theme (one row per user) |

- Row Level Security is enabled on all four tables. A signed-in user can read and change only their own rows.
- Visitors who are not signed in have no access to the tables.
- Deleting a user in Supabase also deletes their data.
- The app needs an internet connection. Changes made on another device appear when you return to the tab or refresh.
- If you used the earlier browser-only version, the app offers to import that data after you sign in.
- Supabase pauses free-plan projects after a period of inactivity. Resume the project from the dashboard if the app cannot load data.

## Deploying to GitHub Pages

Every push to `main` or `master` builds and publishes the site. You can also run the workflow manually from the **Actions** tab.

One-time setup:

1. In GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions** and add the repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. In Supabase, add your site address to the redirect URLs, for example `https://<username>.github.io/SmartExpense-Tracker/**`.

The `base` setting in [`vite.config.ts`](vite.config.ts) must match the repository name (`/SmartExpense-Tracker/`). Change it if you rename or fork the repository under another name.

If the live site is blank, check that both secrets are set, then run the workflow again.
