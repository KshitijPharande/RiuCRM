# Content & Client Manager: Build Prompts

How to use this file:

1. Save **Chunk 0** as your project's permanent rules/context file in Antigravity, so the agent sees it in every task.
2. Run **one chunk at a time**, each in its own agent task. Don't paste several chunks together.
3. For every chunk: read the agent's plan before approving it, run the app yourself, tick the "Done when" list, then commit to Git before starting the next chunk.
4. If the agent drifts or adds features that weren't asked for, tell it: "Stick to the scope of this chunk only."
5. Attach `schema.sql` (from earlier) when you run Chunk 2.

Some chunks are marked **WAIT**. Hold them until your friend has answered her questions.

---

## Chunk 0: Project context (permanent rules)

```
PROJECT: A personal work-management web app for ONE freelance social media marketer in India. She manages several clients (mostly Instagram: stories, posts, reels, carousels) on a monthly retainer basis. The app replaces her memory, WhatsApp chats and scattered notes. She uses it on BOTH phone and laptop, phone matters most.

STACK (do not substitute):
- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (Postgres + Auth) with Row Level Security on every table
- Sonner for toast popups
- Deploy target: Vercel

PRODUCT RULES:
- Single user app. No teams, roles, or client logins.
- Mobile-first. Every screen must work well at 375px width first, then scale up. Use a bottom tab bar on phones and a sidebar on laptops.
- Money is in Indian Rupees (INR), formatted like ₹1,25,000 (Indian digit grouping). Dates shown as DD/MM/YYYY. Timezone Asia/Kolkata.
- She is NOT GST registered. Never add tax fields.
- Client approvals happen on WhatsApp, outside the app. She manually sets a content item to "Approved". No client-facing pages.
- Files live in Google Drive and Canva. We only store links. No file uploads.
- Clients are ARCHIVED, not deleted, by default. Permanent delete only from the archived list, with a confirmation, and it is blocked if the client has invoices.
- Overdue invoice status is calculated from the due date, never stored.
- Speed matters more than polish: adding a content item must take as few taps as possible on a phone.

ENGINEERING RULES:
- Use server actions or route handlers for data changes, validate inputs with Zod.
- Never expose the Supabase service-role key to the browser. Secrets go in environment variables, never committed. Provide a `.env.example`.
- Every screen needs loading, empty, and error states. Empty states should tell her what to do next.
- Destructive actions always need a confirmation dialog.
- Keep components small and reusable. Keep the folder structure clean and consistent.
- Do not add features, pages or libraries that are not in the current chunk. If something seems missing, mention it at the end instead of building it.
- After each chunk, write a short summary of what was built and what to test manually.
```

---

## Chunk 1: Project setup and login

```
Set up the project per the project context.

Do:
- Create a Next.js App Router + TypeScript project with Tailwind and shadcn/ui.
- Connect Supabase (browser, server, and middleware helpers) using environment variables. Add `.env.example`.
- Build login and sign-up pages using Supabase email + password auth. Also add a "Continue with Google" option if it is simple.
- Protect all app pages: logged-out users go to login, logged-in users go to the home page.
- Add a logout button.
- Add a placeholder home page that says "Today" and shows the logged-in user's email.
- Set the page title, a simple app name, and a viewport suited for mobile.
- Explain the exact steps I need to do manually in Supabase and Vercel (create project, copy keys, set redirect URLs, deploy).

Out of scope: any database tables, clients, content, or invoices.

Done when:
- I can sign up, log in, log out, and refresh without losing the session.
- Visiting any page while logged out redirects to login.
- The app is deployed to a live Vercel URL and I've logged in from my phone.
```

---

## Chunk 2: Database and security

```
Set up the database using the attached `schema.sql` as the starting point.

Do:
- Review the schema and tell me if you spot any problems before applying it.
- Give me the steps to run it in Supabase.
- Generate TypeScript types from the database so the app is type-safe.
- Verify Row Level Security: show me a way to test that a second test user cannot see the first user's data.
- Add a seed script or SQL snippet with a few fake clients and content items, for development only, clearly marked and easy to remove.

Out of scope: any screens.

Done when:
- All tables, views, and the invoice numbering function exist in Supabase.
- Types are generated and imported without errors.
- I've proven a second account can't read the first account's rows.
```

---

## Chunk 3: App layout and business profile

```
Build the app shell and first-time setup.

Do:
- Navigation: bottom tab bar on mobile, left sidebar on laptop. Tabs: Today, Calendar, Clients, Money, Settings. Add a floating "+" quick-add button on mobile (it will open content quick-add later; for now just a placeholder menu with "Content", "Task", "Invoice").
- Settings page with a Business Profile form: business name, owner name, logo (accept a URL for now), phone, email, address, UPI ID, bank details, invoice prefix (default INV).
- On first login, if no business profile exists, send her to a short onboarding screen to fill it in before using the app. The invoice numbering depends on this existing.
- Light and dark mode following the system setting.
- Pick a calm, clean, professional visual style with one accent colour. Large tap targets (min 44px) on mobile.

Out of scope: clients, content, invoices.

Done when:
- A new account is guided through business setup once, then lands on Today.
- Navigation works on phone and laptop, and the layout doesn't break at 375px.
- Profile can be edited later from Settings.
```

---

## Chunk 4: Clients

```
Build the Clients feature.

Do:
- Clients list page: cards showing the client's colour, name, Instagram handle, and monthly fee. Search box. A toggle to show archived clients.
- Add / edit client form (a slide-over or full-screen sheet on mobile). Fields: name, colour (picker with preset colours), Instagram handle, phone, Drive folder link, Canva link, notes, monthly retainer amount, billing day (1 to 28), monthly deliverables (free text like "12 reels, 8 posts, 20 stories").
- Archive and restore a client. Archived clients vanish from all normal lists but their data is kept.
- Permanent delete only from the archived list, with a clear confirmation. Block it if the client has invoices and explain why.
- Client detail page: shows their info and quick buttons to open Drive, open Canva, call, and open WhatsApp chat (wa.me link). Leave sections for "Content" and "Invoices" as empty placeholders for now.
- Validate inputs (e.g. phone, links, billing day).

Out of scope: content items, invoices.

Done when:
- I can add, edit, archive, restore, and permanently delete clients with the right protections.
- WhatsApp, Drive and Canva buttons open correctly on my phone.
- Everything works with zero clients (nice empty state) and with 20 clients.
```

---

## Chunk 5: Content items

```
Build content items: the core of the app.

Do:
- A content item has: client, title, type (story, post, reel, carousel), status, due date (when she must finish it), post date (when it goes live), caption, asset link (Drive or Canva), and "sent for approval on" date.
- Statuses in order: Idea, In progress, Ready, Sent for approval, Approved, Scheduled, Posted. Show each status as a coloured badge. Keep the list of statuses in ONE place in the code so it's easy to rename or change later.
- When she sets the status to "Sent for approval", automatically record today's date as the sent date. If she moves it back, clear it.
- QUICK ADD: the "+" button opens a fast form with only client, title, type, and due date visible. A "More details" section expands the rest. Remember the last client used. Target: adding an item in under 5 taps on a phone.
- Content list page per client (inside Client detail) with filters by status and type.
- Edit and delete a content item (delete needs confirmation).
- Quick status change: swipe or tap a badge to move to the next status without opening the full form.
- Duplicate a content item.

Out of scope: calendar, Today screen, reminders.

Done when:
- I can add an item from my phone in a few taps and change its status in one tap.
- Items appear on the correct client's page, filtered correctly.
- Dates and statuses save correctly and survive a refresh.
```

---

## Chunk 6: Today screen (home)

```
Build the Today screen: the most important page. She opens this every morning.

Sections, in this order:
1. A short greeting with today's date and a one-line summary ("2 overdue, 3 due today").
2. OVERDUE (red): content items and tasks past their due date and not done or posted.
3. DUE TODAY.
4. COMING UP THIS WEEK: grouped by client, each group using the client's colour.
5. WAITING ON CLIENT APPROVAL: items in "Sent for approval", showing how many days they've been waiting. Highlight ones waiting 3+ days. Each has a one-tap "Nudge on WhatsApp" button that opens a pre-written message to that client.
6. GOING LIVE SOON: items with a post date in the next 3 days.
7. A money strip is coming in a later chunk. Leave a clearly marked spot for it at the top.

Details:
- Each row shows client colour, title, type icon, status badge, and due date. Tapping opens the item. A quick action marks it as done or moves its status.
- Hide empty sections. If everything is clear, show a friendly "You're all caught up" state.
- Must be fast: load in one trip, no layout jumping.

Done when:
- With the test data, each section shows the right items.
- Marking things done updates the page immediately.
- The page is comfortable to use with one thumb on a phone.
```

---

## Chunk 7: Calendar

```
Build the Calendar page.

Do:
- Month view and week view, with a toggle. Default to month on laptop and week (or agenda list) on phone, since month grids are cramped on small screens.
- Show each content item on its due date and post date, colour-coded by client, with a small marker to tell "due" from "going live".
- Filter by client (multi-select) and by type.
- Tap an item to open it. Tap an empty day to quick-add an item with that date prefilled.
- Show a "today" marker and jump-to-today button.
- Choose a calendar approach that works well on mobile. Briefly explain your choice before building (a library vs. custom) and keep it lightweight.

Done when:
- Items appear on the right dates with the right colours.
- Filters work and the page is usable at 375px width.
- Adding from a tapped day prefills the date.
```

---

## Chunk 8: Tasks

```
Build simple Tasks for non-content to-dos (for example, "send monthly report to X").

Do:
- A task has: title, optional client, optional due date, done or not.
- Add tasks via the "+" quick-add menu and from a Tasks section on the Today screen.
- Tasks appear on the Today screen in Overdue, Due today, and This week alongside content items, with a distinct icon. Checking a task off is one tap.
- A simple Tasks list page or sheet showing open and completed tasks.
- Show tasks on the Calendar as well, in a neutral style.

Done when:
- Tasks flow into the Today screen sections correctly and can be completed in one tap.
```

---

## Chunk 9: Invoices (WAIT for her answers on per-project payments, advances, and TDS)

```
Build the Invoices feature. Remember she is not GST registered and mostly bills a monthly retainer.

Do:
- Invoices list inside the Money area: number, client, period, total, status (Draft, Sent, Partially paid, Paid, Overdue), due date. Filter by status and client.
- Create invoice: pick a client (auto-fill details), issue date, due date (default: 7 days after issue, make this configurable in settings), period label (e.g. "March 2026"), line items (description, quantity, rate), optional discount, notes.
- When creating for a client with a retainer, prefill one line item with their monthly fee and the current month.
- Invoice numbers come from the database function, in the format INV-001. Never reuse or skip numbers.
- Show subtotal, discount, and total live as she edits.
- Invoice detail page: full preview, edit while in Draft, "Mark as sent", duplicate, delete draft (sent invoices can't be deleted, only marked void or left as is; explain your choice).
- PDF export: a clean, professional PDF with her business name, logo, address, invoice number, dates, client details, line items, total, and payment details (UPI ID and bank details). Also include a UPI QR code for the total amount.
- "Send on WhatsApp" button: opens WhatsApp to the client's number with a prewritten message including the invoice number and total. She attaches the downloaded PDF herself.
- Test PDF output on a phone.

Out of scope: payments (next chunk), automatic monthly drafts.

Done when:
- I can create, edit, preview, download, and "send" an invoice end to end.
- Totals are always right, including with a discount and decimal quantities.
- The PDF looks professional and the numbering is sequential.
```

---

## Chunk 10: Payments, Money page, and the home money strip

```
Build payment tracking and the money overview.

Do:
- On an invoice, "Record payment": amount, date, method (UPI, bank, cash, other), optional note. Support partial payments and show the remaining balance. Allow editing or deleting a payment mistake.
- Invoice status updates automatically from payments and the due date: Draft, Sent, Partially paid, Paid, Overdue (calculated, never stored).
- Money page: received this month, pending, overdue, and expected retainers this month vs. received so far. A list of unpaid invoices sorted by most overdue, showing days overdue. Per-client payment history.
- Money strip on the Today screen (in the spot reserved earlier): received this month, pending, overdue in red. Tapping it opens the Money page.
- A "Waiting on payment" list on Today with a one-tap "Remind on WhatsApp" button using a polite prewritten message with invoice number and balance.
- Add the Invoices and payment history sections to each Client detail page.

Done when:
- Recording a partial payment, then the remainder, moves the invoice through the right statuses.
- Overdue appears automatically after the due date passes (test by setting a past due date).
- The Today money strip numbers match the Money page exactly.
```

---

## Chunk 11: In-app popups and reminders

```
Add in-app reminders (no push notifications yet).

Do:
- When she opens the app (once per session), show a popup or toast summarising: overdue items, due today, content waiting on approval for 3+ days, and overdue payments. Make it tappable to jump to the relevant section. Don't show it if there's nothing to report.
- Add badge counts to the navigation (e.g. overdue count on Today, overdue payments on Money).
- Settings: let her turn each reminder type on or off, and set how many days of waiting before an approval counts as "stale" and how many days after the due date before payments get nudged. (Use sensible defaults until she tells us her preferences.)
- Keep popups unobtrusive. Never block the screen.

Done when:
- Opening the app with overdue test data shows one clear summary popup, and not on every page change.
- Settings changes take effect.
```

---

## Chunk 12: Install on phone (PWA)

```
Make the app installable on a phone's home screen.

Do:
- Add a web app manifest: app name, short name, theme colour, standalone display, icons in all required sizes (generate simple placeholder icons from the first letter of the app name, I'll replace them later).
- Add a service worker for basic offline support: the app shell loads offline and shows a friendly "You're offline" message for data pages. Do not cache private data insecurely.
- Add an "Install app" prompt or hint in Settings, with short instructions for Android and iPhone.
- Make sure it looks right in standalone mode: safe areas, no browser bar issues, status bar colour.

Done when:
- I can install it on my phone from the live URL, and it opens full screen with its own icon.
```

---

## Chunk 13: Push notifications and monthly auto-invoices (WAIT: after she's used the app for a few weeks and answered reminder questions)

```
Add background features that work when the app is closed.

Do:
- Push notifications: ask permission in Settings, store her device subscription securely, and send a daily morning summary at a time she chooses (default 9:00 AM IST), plus alerts for content due today and overdue payments. Use a scheduled job (Supabase or Vercel cron). Explain the setup steps clearly and note iPhone requirements (the app must be installed to the home screen).
- Monthly invoice drafts: on each client's billing day, automatically create a DRAFT invoice from their retainer (never auto-send), and notify her to review it. Make sure it can never create duplicates if the job runs twice. Also add a manual "Generate this month's invoices" button for clients that don't have one yet.
- Keep everything idempotent and log what the job did.

Done when:
- A test notification arrives on my phone with the app closed.
- Running the monthly job twice creates only one draft per client.
```

---

## Chunk 14: Hardening and polish

```
Review and harden the whole app. Do not add new features.

Do:
- Audit security: confirm Row Level Security on every table, no secrets in client code, all inputs validated on the server.
- Add a "Download my data" export in Settings (clients, content, tasks, invoices, payments as CSV files in a zip) so she always has a backup.
- Check performance on a slow mobile connection and fix obvious slowness.
- Check every screen for loading, empty, and error states, and for layouts at 360px, 375px, and laptop widths.
- Accessibility pass: colour contrast, focus states, button labels.
- Fix inconsistent wording, spacing, and styling.
- Write a short README: how to run locally, environment variables, how to deploy.
- Give me a list of anything risky, unfinished, or worth a second look.

Done when:
- I can export all my data, and every screen behaves on a small phone.
- I have a punch list of known issues, if any.
```

---

## Optional later (only if she asks)

- Progress per client ("9 of 12 reels done this month")
- Repeating tasks
- Content templates
- Income charts and a yearly summary for tax time
- Per-client earnings ranking
- Time tracking
- Link content items to invoice lines

## Tips for working with the agent

- **Review the plan first.** If it proposes extra libraries or pages, say no.
- **One chunk, one commit.** If a chunk goes wrong, you can roll back cleanly.
- **Test with real-looking data.** Ask the agent to create 5 clients and 40 content items so you see how screens cope.
- **Test on her phone, not just yours.** Ask her to open the live link as early as Chunk 1.
- **Don't skip Chunk 14.** It catches the problems that only show up after weeks of use.
