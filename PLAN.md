# Plan

Working name: **Research companion** (a placeholder, set in one place: `src/lib/app-name.ts`).
Source of truth: `SPEC.md`. Reference app: `reference/companion.html`. Both are private and kept out of git, see `reference/README.md`.

## How it fits together

- One Next.js app (App Router, TypeScript) on Vercel serves the site and, from Phase 3, the connector at `/mcp`.
- Supabase holds accounts and data. Every request runs with the signed-in user's own token, so the database enforces who sees what.
- The service key is not used anywhere in the app in Phase 1. Only the local tests use one, to create and remove test users.
- AI and paper text is always rendered as plain text. Only `https` links are clickable.

## Folder structure

```text
PLAN.md, README.md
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
    mcp/                   Phase 3
  prompts/                 Phase 3: versioned prompts
tests/
  unit/                    matching, splitting, export and saved shapes
  isolation/               two-user database test
  e2e/                     every page in a real browser
  sample.ts                invented content; never real papers or people
```

## Database migrations

| Migration | Contents |
| --- | --- |
| `..._library_tables.sql` | The ten tables, checks, indexes, `updated_at` trigger |
| `..._row_level_security.sql` | RLS on every table, `auth.uid() = user_id` policies, explicit grants, nothing for signed-out visitors |
| `..._saving_and_upkeep.sql` | One-step saves for guide and theory, request limit, hourly removal of expired text, live updates |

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
- [x] The isolation test passes: 82 checks, including live updates. The connector side comes with Phase 3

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
- [x] Paper text is deleted after 7 days (hourly clean-up in the database). Deleting it once read comes with the connector
- [x] Live updates through Supabase Realtime, with the isolation test extended to cover them
- [x] Notes, statuses and reading path ticks survive a reload and appear on a second device
- [x] Every page checked at phone and desktop width, in light and dark, with invented sample data

Checked by `tests/unit` and `tests/e2e` in a real browser against a real local Supabase.

## Phase 3: "Claude" rows, through the connector

- [ ] Build or refresh guide
- [ ] Add or rewrite a theory
- [ ] Read a paper online
- [ ] Read an uploaded PDF or pasted text (the summary)
- [ ] Similar papers
- [ ] Researcher profile
- [ ] Scan for new research
- [ ] Ask Claude, with answers saved as notes
- [ ] Connector side of the isolation test

Phases 4 to 6 follow `SPEC.md`: private trial, payments, AI inside the site.

## Decisions waiting for the owner

- **Product name.** A placeholder is used. It affects the email wording and the domain.
- **Target field.** Nothing is hard-coded: theory groups and suggested questions come from each user's own focus.
