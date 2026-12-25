# research-companion

A private research library for each user. The user's own Claude does the reading and writing through a connector. The site stores and shows the work.

It works with Claude. It is not made or endorsed by Anthropic.

## Run it on a computer

You need Node.js 22 and Docker.

```sh
npm install
npm run db:start      # local Supabase; downloads it the first time
npm run env:local     # writes the local settings
npm run dev           # http://localhost:3000
```

Emails sent by the local copy, such as sign-up confirmations, appear at http://127.0.0.1:54324.

## Check it

```sh
npm run typecheck && npm run lint
npm run test:unit
npm run test:isolation            # two users, neither can reach the other's rows
npm run build && npm run test:e2e # real browser
```

`PLAN.md` lists what is built and what is left. `docs/SETUP.md` explains how to put it online.
