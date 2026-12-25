# Plan

Working name: **Research companion** (a placeholder, set in one place: `src/lib/app-name.ts`).
Source of truth: `SPEC.md`. Reference app: `reference/companion.html`. Both are private and kept out of git, see `reference/README.md`.

## How it fits together

- One Next.js app (App Router, TypeScript) on Vercel serves the site and the connector at `/mcp`.
- Supabase holds accounts and data. Every request runs with the signed-in user's own token, so the database enforces who sees what.
- The service key is not used anywhere in the app. Only the local tests use one, to create and remove test users.
- AI and paper text is always rendered as plain text. Only `https` links are clickable.

## Folder structure

```text
PLAN.md, README.md
docs/SETUP.md              how to put it online
reference/                 the companion page, local only
supabase/
  config.jsonc             local Supabase settings
  templates/               confirmation email
  migrations/              database schema, one file per change
src/
  proxy.ts                 refreshes the session, guards private pages
  lib/                     app name, Supabase clients, generated database types
  schemas/                 the shape of saved AI output, and the checks on it
  components/, views/      parts of pages, and one view per page
  app/
    (auth)/                sign up, sign in, forgotten password
    auth/confirm/          links in emails
    (library)/             the signed-in pages
    mcp/                   the connector
    oauth/consent/         where a user allows Claude
    .well-known/           tells Claude where to sign in
  connector/               the 14 actions and the token check
  prompts/v1/              the instructions for each job
tests/
  unit/                    matching, splitting, export and saved shapes
  isolation/               two-user database test
  e2e/                     every page and the connector, in a real browser
  sample.ts                invented content; never real papers or people
```

## Database migrations

| Migration | Contents |
| --- | --- |
| `..._library_tables.sql` | The ten tables, checks, indexes, `updated_at` trigger |
| `..._row_level_security.sql` | RLS on every table, `auth.uid() = user_id` policies, explicit grants, nothing for signed-out visitors |
| `..._saving_and_upkeep.sql` | One-step saves for guide and theory, request limit, hourly removal of expired text, live updates |
| `..._fix_guide_refresh.sql` | Refreshing an existing guide works; index for paper texts; note on the request counter |
| `..._delete_account.sql` | A user can delete their own account and everything in it |

Migrations that were pushed may be in use on the hosted database. Never edit one: add a new one.

Choices beyond the spec's key fields:

- **Links between tables include `user_id`.** A paper text or theory version cannot point at another user's paper or theory.
- **Existing work is safe.** Errors are kept on the job, never on the paper, theory or profile, so finished work stays visible.
- **Honest labels are a database rule.** A paper that has been read must carry an access label.
- **Duplicates.** One DOI per user is enforced by the database. Titles are compared in the app, because two different DOIs can share a title.
- **Size limits** on every saved text and JSON field. Paper text parts are at most 100,000 characters.
- **Connected apps cannot delete library items,** even if their token is used directly against the database.
- **Extra table:** `request_counts`, for the limit on connector requests.

## Phase 1: Plan and foundation

- [x] `SPEC.md` and the reference page in place
- [x] `PLAN.md`
- [x] Plan approved
- [x] Next.js with TypeScript and Supabase
- [x] All ten tables, with Row Level Security on each
- [x] A new user can sign up, sign in and sign out (real browser, with email confirmation and password reset)
- [x] The isolation test passes, including live updates. The connector side is in Phase 3

## Phase 2: The library without AI

Every "Site" row of the feature table:

- [x] **Research focus:** field name, summary, areas, research questions, keywords, out of scope, scan interval (1 to 90 days, default 7)
- [x] **Guide overview:** progress counts, next steps, field in brief, history
- [x] **Guide tabs:** reading path with ticks, key papers, people, methods, debates, glossary with filter
- [x] **Theories list:** grouped by role, searchable, progress bar, compare at a glance
- [x] **Theory page:** plain explanation, example, use in the thesis, propositions, mechanism, constructs, measures, evidence, limits, critiques, related theories, readings
- [x] **Understanding status:** not started, learning it, confident
- [x] **Add papers:** one by title, DOI, link or reference, or a pasted list, with duplicate check
- [x] **Paper filters:** all, not read, full text read, waiting for full text, still to read myself
- [x] **Paper page:** summary, method, findings, critique, relevance, references to follow, reading status
- [x] **Researchers:** follow people, with papers matched from the library
- [x] **New research:** review, add, dismiss or restore items found by a scan
- [x] **Notes:** on papers, theories, people and the guide, plus general notes, all searchable
- [x] **Global search:** theories, papers, researchers, glossary and notes
- [x] **Copy and export:** reference, paper summary as text, whole library as a table
- [x] **Look and access:** plum and rose design, light and dark, phone layout, keyboard focus, reduced motion

The "Both" row, site half:

- [x] **Read an uploaded PDF or pasted text:** extract the text in the browser, split it, save it and create a job

Also in Phase 2:

- [x] Every "Claude" button creates a job and shows the prompt to copy
- [x] Overdue scan shows a reminder and can queue the job (nothing runs by itself in version 1)
- [x] Two clicks to delete notes, papers and researchers
- [x] A PDF with under 300 words of text is refused with a clear message
- [x] Paper text is deleted once read, or after 7 days (hourly clean-up in the database)
- [x] Live updates through Supabase Realtime, with the isolation test extended to cover them
- [x] Notes, statuses and reading path ticks survive a reload and appear on a second device
- [x] Every page checked at phone and desktop width, in light and dark, with invented sample data

Checked by `tests/unit` and `tests/e2e` in a real browser against a real local Supabase.

## Phase 3: "Claude" rows, through the connector

- [x] **Build or refresh guide:** keeps theories and notes, saves the previous version for undo
- [x] **Add or rewrite a theory:** full study page, with a copy of the old one kept
- [x] **Read a paper online:** "full" needs the https link where the full text was read
- [x] **Read an uploaded PDF or pasted text:** "full" only after every part was fetched; the text is then deleted
- [x] **Similar papers**
- [x] **Researcher profile**
- [x] **Scan for new research:** since the last scan, skipping known titles
- [x] **Ask Claude:** one paper, one theory or the whole field, with answers saved as notes
- [x] Prompts moved to `src/prompts/v1`, with the user's own focus in place of anything about one field
- [x] Every save is checked against a schema. Invalid work is refused with the fields to correct, and the old work stays
- [x] Sign-in through Supabase (OAuth with PKCE), a consent page that only accepts Claude or the user's own computer, and token refresh
- [x] Connector side of the isolation test, including the connector's token used straight against the database
- [x] Limit of 120 connector requests a minute per user, and a size limit on every request and saved item
- [x] Tested with the official MCP client and the MCP Inspector
- [ ] **Not tested yet, because it needs the site online:** adding the connector in the real Claude, on the web and on a phone, and real papers read by Claude

## What the companion does, and where it is now

| In the companion | Here |
| --- | --- |
| Focus form, guide with eight tabs, progress counts, next steps | The same pages |
| Build, refresh and undo the guide | Refresh queues a job; undo works at once |
| Theories: groups, search, compare, study page, understanding, add, rewrite | The same, plus one-click adding of suggested theories, and removing a theory |
| Papers: add one or many, filters, search, read, read all, read again, my status, delete | The same; reading is a job for Claude |
| PDF or pasted text | The same. Text up to 1.8 million characters is read whole; the companion cut it at 150,000 |
| Similar papers, references to follow, "Add and read" everywhere | The same |
| Researchers: follow, profile, profile all, update, unfollow | The same |
| New research: scan, add, dismiss, restore | The same |
| Notes, global search, copy reference, copy summary, copy library as a table | The same |
| Ask about a paper, a theory or the field | A question is queued, answered in Claude, and saved here |

Differences:

- **Nothing runs by itself.** An overdue scan shows a reminder. The user pastes a prompt in Claude.
- **No writing live on the page.** Work appears once it is saved. Until then the page says "Waiting for Claude" or that Claude is working on it.
- **Follow-up questions** happen in the chat with Claude. The "Also search the web" tick box is gone, because web search is switched on in Claude itself.
- **"Stop"** is now "Remove" next to each waiting job.
- **A better summary is protected.** A new online reading that finds only the abstract does not replace a summary based on the full text.
- **Theory groups and suggested questions** come from the user's own guide and focus.

## Privacy items, built early because other researchers will use the site

- [x] **Download everything:** one JSON file with every row the site keeps about the user
- [x] **Delete account:** a tick, the password, and one button. It removes the account and the whole library at once
- [x] Tested: another user's data is untouched, a connected app cannot delete an account, and an old session is not enough
- [ ] **Privacy notice:** a draft is at `/privacy`. The owner has to fill in the parts in brackets and have it checked by a legal expert

## Later

- Private trial (phase 4 of the spec): invite list, guided setup, error logging without private content, feedback form
- AI inside the site (phase 6), only if users ask for it

There is no payments phase. The site is free for other researchers.


## Decisions made while the owner was away

- **Free plans only.** Nothing here needs a paid plan. A page fetches only what changed since it last looked, and only checks repeatedly when live updates are blocked, to keep data use low.
- **Paused database.** Free Supabase projects pause after about a week without use. The site then says so and offers "Try again".
- **The request counter runs with raised rights on purpose** (`register_request`). Users must not be able to change their own counter. It takes no input and only touches the caller's own row.
- **Sign-in is by email and password,** with email confirmation and a way to choose a new password.
- **Only Claude, or a program on the user's own computer, can be connected.** Any other app is stopped on the consent page.
- **Prompts start from the general wording** made for any field, not from the version tied to one thesis.
- **Deleting an account runs inside the database** (`delete_account`), with raised rights and no input. It can only remove the person who is signed in, and only within 5 minutes of entering the password. This keeps the secret key out of the app.
- **A theory can be removed,** with two clicks, because suggested theories are added with one.
- **Names of private files** (`SPEC.md`, the reference page) stay out of git because the repository is public.

## Decisions waiting for the owner

- **Product name.** A placeholder is used. It affects the email wording and the domain.
- **Target field.** Nothing is hard-coded: theory groups and suggested questions come from each user's own focus.
