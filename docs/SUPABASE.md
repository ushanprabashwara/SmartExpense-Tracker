# Supabase

SmartExpense Tracker uses Supabase for sign-in and data storage. The browser talks to Supabase directly, so the database security rules are what keep each user's data private.

## Setup

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/schema.sql`](../supabase/schema.sql).
3. Put the project URL and publishable (or `anon`) key in `.env.local`:

   ```bash
   VITE_SUPABASE_URL=
   VITE_SUPABASE_ANON_KEY=
   ```

4. For the live site, add both as GitHub Actions repository secrets with the same names.

## Keys

| Key | Use in this project |
|---|---|
| Publishable or `anon` | Yes. It is visible to anyone using the site, and Row Level Security limits what it can do. |
| Secret or `service_role` | Never. It bypasses Row Level Security. |
| Database password or connection string | Never. The app does not connect to Postgres directly. |

## Authentication

| Method | Dashboard setting |
|---|---|
| Email and password | **Authentication → Sign In / Providers → Email** |
| Google | **Authentication → Sign In / Providers → Google**, with OAuth credentials from Google Cloud Console |

### Password rules

The app requires at least 10 characters with uppercase, lowercase, a number and a symbol. The check in the browser can be bypassed, so set the same rules in Supabase under **Authentication → Sign In / Providers → Email**:

- **Minimum password length:** 10
- **Password requirements:** lowercase, uppercase letters, digits and symbols

If you change the rules, update [`src/lib/password.ts`](../src/lib/password.ts) too.

### Redirect URLs

Under **Authentication → URL Configuration**, add each address the app runs on to the redirect URLs:

- `http://localhost:3000/**`
- your GitHub Pages address, for example `https://<username>.github.io/SmartExpense-Tracker/**`

Supabase's built-in email service is only for testing: it sends to members of your Supabase organisation, at a low rate. Set up your own SMTP service before other people sign up.

## Database

Every table has a `user_id` column that references `auth.users`. Deleting a user deletes their rows.

### `transactions`

Primary key: `(user_id, id)`.

| Column | Type | Notes |
|---|---|---|
| `id` | text | Created by the app, starts with `tx_` |
| `title` | text | |
| `amount` | numeric(14,2) | Zero or more |
| `category` | text | |
| `date` | date | |
| `notes` | text | Empty by default |
| `type` | text | `income` or `expense` |
| `payment_method` | text | Optional |
| `created_at` | timestamptz | Sets the list order |

### `savings_goals`

Primary key: `(user_id, id)`.

| Column | Type | Notes |
|---|---|---|
| `id` | text | Starts with `sg_` |
| `name` | text | |
| `target_amount` | numeric(14,2) | Zero or more |
| `current_savings` | numeric(14,2) | |
| `completed` | boolean | |
| `date_created` | date | |
| `created_at` | timestamptz | Sets the list order |

### `bill_reminders`

Primary key: `(user_id, id)`.

| Column | Type | Notes |
|---|---|---|
| `id` | text | Starts with `br_` |
| `name` | text | |
| `due_date` | date | |
| `amount` | numeric(14,2) | Zero or more |
| `category` | text | |
| `is_paid` | boolean | |
| `created_at` | timestamptz | Sets the list order |

### `user_settings`

One row per user. Primary key: `user_id`.

| Column | Type | Notes |
|---|---|---|
| `budget` | numeric(14,2) | Zero or more, default 0 |
| `currency` | text | Default `USD` |
| `theme` | text | `light` or `dark` |

## Security rules

- Row Level Security is enabled on all four tables.
- Each table has one policy, `Own rows only`: a signed-in user can read and change only rows where `user_id` matches their own ID.
- The `anon` role (not signed in) has no access.

A new table needs all of the following:

```sql
alter table public.example enable row level security;

create policy "Own rows only" on public.example
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.example from anon;
grant select, insert, update, delete on public.example to authenticated;
```

## How the app uses the database

- [`src/lib/database.ts`](../src/lib/database.ts) holds all table queries and converts between app fields (`paymentMethod`) and columns (`payment_method`).
- The screen updates first, then changes are saved one at a time. If a save fails, the app shows an error and reloads the stored data.
- Data is reloaded when you return to the tab. There are no live (Realtime) updates.
- Rows are read in pages of 1000.

## Changing the schema

`schema.sql` uses `create table if not exists`, so running it again does **not** change a table that already exists. To change one:

1. Write an `alter table` statement and run it in **SQL Editor**.
2. Make the same change in `schema.sql`, for new setups.
3. Update `src/types.ts` and both `toRow` and `fromRow` in `database.ts`.

## Deleting data

These cannot be undone. Download a backup from **Settings & Backups** first; each backup covers only the signed-in account.

| Goal | How |
|---|---|
| Clear your own data | In the app: **Settings & Backups → Delete all my data** |
| Remove one user and their data | **Authentication → Users**, then delete the user |
| Clear **every user's** data | Run the SQL below |

```sql
truncate table
  public.transactions,
  public.savings_goals,
  public.bill_reminders,
  public.user_settings;
```

## Troubleshooting

| Problem | Check |
|---|---|
| Blank page | Both environment variables are set. Restart `npm run dev` after editing `.env.local`. |
| "Could not load your data" | Your internet connection, that the project is not paused, and that `schema.sql` has been run |
| `permission denied for table` | You are signed in, and the `grant` statements were run |
| Confirmation or reset email does not arrive | Spam folder, the email limits above, and SMTP settings |
| Email link opens the wrong page | The redirect URLs |
| Google sign-in shows an error | The Google provider settings and OAuth credentials |
