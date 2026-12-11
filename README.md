# RiuCRM — Content & Client Manager

Personal work-management web app for a solo freelance social media marketer in India managing monthly retainer clients (Instagram stories, posts, reels, carousels), tasks, and GST-free invoicing in INR (`₹`).

## Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **UI:** Tailwind CSS v4 + shadcn/ui + Lucide Icons + Sonner
- **Database & Auth:** Supabase (Postgres + Auth + Row Level Security)
- **PDF & QR Export:** `jspdf` + `qrcode` (UPI QR codes)
- **Backup Export:** `jszip` (CSV-in-ZIP backup)
- **AI Assistant:** Groq API (`GROQ_API_KEY`) for daily briefs and natural-language Quick Add
- **Hosting:** Vercel

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project values:

| Variable | Required | Exposure | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Client + Server | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Client + Server | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | No (future cron only) | Server-only | Never prefix with `NEXT_PUBLIC_` or expose to browser |
| `GROQ_API_KEY` | Yes (for AI features) | Server-only | Groq API key from console.groq.com |
| `GROQ_MODEL` | No | Server-only | Defaults to `llama-3.3-70b-versatile` |
| `NEXT_PUBLIC_SITE_URL` | Recommended in prod | Client + Server | Live production URL (e.g. `https://your-app.vercel.app`) |

## Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Set up Supabase database**
   - Create a Supabase project (recommended region: Mumbai `ap-south-1`).
   - Run `schema.sql` in **Supabase → SQL Editor** (already includes Chunk 9 and Chunk 11 columns for fresh setups; if upgrading an earlier DB, also run the files in `supabase/migrations/`).
   - In **Authentication → URL Configuration**, set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.
   - *(Optional)* Enable Google OAuth under **Authentication → Sign In / Providers → Google**.
3. **Create `.env.local`** from `.env.example` with your project URL and anon key.
4. **Start the dev server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

### Optional Dev Helpers

- **Verify Row Level Security** with two test accounts:
  - SQL Editor: run `supabase/dev/verify-rls.sql`
  - Live API: set `TEST_USER_A_EMAIL`, `TEST_USER_A_PASSWORD`, `TEST_USER_B_EMAIL`, `TEST_USER_B_PASSWORD` and run `npm run test:rls`
- **Development seed data:** update the email in `supabase/dev/seed.sql` and run in SQL Editor (includes a cleanup block at the bottom).

## Deploying to Vercel

1. Push the repository to a private GitHub repo.
2. Import the project in [vercel.com](https://vercel.com) and add the environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`).
3. Deploy, then copy the `https://...vercel.app` URL into Supabase **Authentication → URL Configuration** (both **Site URL** and **Redirect URLs** with `/auth/callback`).
4. *(Recommended)* Once your account is created, you can disable public email sign-ups in Supabase if you don't want anyone else registering on the public URL.

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run lint` — Run ESLint
- `npm run test:rls` — Verify RLS isolation across two test accounts
- `npm run db:types` — Regenerate `src/types/database.ts` via linked Supabase CLI
