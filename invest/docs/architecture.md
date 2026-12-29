# Architecture

One Next.js app and one Postgres database. The browser talks only to the app. The app talks to the database, and from Phase 2 to the data providers. The [README](../README.md#how-it-fits-together) has the diagram.

## Folders

| Folder | What it holds | May import |
|---|---|---|
| `packages/core` | Data labels, exact decimals, the market calendar, number formats | nothing |
| `packages/finance` | Calculations. No network and no screen code | core |
| `packages/providers` | The interface every price source implements, the stale fallback, the simulated market | core |
| `packages/db` | Schema, migrations, access rules, the seed and setup scripts | core |
| `apps/web` | Screens, sign-in, JSON routes | all of them |
| `supabase` | Settings for a local Supabase, and the sign-in email | |

The app lives in its own folder because the rest of this repository is another project. It has its own packages, lint rules and CI workflow.

## How a number reaches the screen

1. A provider returns a price with its source, its time and how the feed works: real-time, delayed or end of day.
2. `labelQuote` turns that into a status and a deadline after which the price is stale.
3. If the provider fails, `resolveQuotes` returns the last good price marked STALE with the reason, or "not available". It has no other fallback.
4. `packages/finance` multiplies and adds. A total takes the weakest status of its inputs and remembers all of them.
5. The browser checks the shape again with Zod. A number without a valid label is refused.
6. `<Price>`, `<Money>` and the other figure components accept only a labeled reading. Passing them plain text or a number does not compile.
7. The status is worked out again every 15 seconds on screen, so a page left open turns stale without asking the server.

Live code is typed to `RealStatus`, which leaves SIMULATED out. Passing the simulated market to the live path does not compile either.

## Decisions

| Decision | Reason |
|---|---|
| Your suggested stack, unchanged: Next.js, Supabase, Drizzle, Zod, TanStack, Tailwind | It fits. Base UI supplies the accessible popovers and tabs |
| The browser never talks to Supabase | No key and no session token is readable by scripts on the page |
| The app logs in to the database as `app_server`, which has no rights of its own | A query that forgets to say who it is for is refused. It cannot return everyone's rows |
| The app connects through Supabase's transaction pooler | A host such as Vercel starts many servers, and Postgres allows few connections. The sign-in tests go through the same pooler |
| Demo mode runs the real app on an in-memory Postgres | Same migrations, same access rules, same queries. There is no second code path to drift |
| Demo mode starts only when nothing is configured | A half-finished setup stops the server. Invented prices must never stand in for yours |
| A six-digit code in the sign-in email, as well as a link | An app on the iPhone Home Screen keeps its own cookies. A link opens in Safari and would sign in Safari |
| Alerts and refreshes will run on Supabase's scheduled jobs | Vercel's free plan runs a scheduled job once a day |
| Tables are created in the phase that first uses them | [database.md](database.md) lists all of them |

## Phases

| Phase | What it adds | State |
|---|---|---|
| 1. Foundation | Labels, calendar, database, sign-in, design, Demo mode, CI. Home, Portfolio, Markets and Settings | Done |
| 2. Data and portfolio | Provider adapters, Data Health, checked tickers and names, manual prices, transactions, CSV import, returns, drift and "off plan" labels, contribution planner, core or speculative tags, export and delete | Next |
| 3. Research | Charts, stock page, thesis and notes, financials, insiders, earnings, command palette, resizable panels | |
| 4. Analysis | Valuation models, historical multiples, screener, ranked ideas, exposure, correlation, stress tests | |
| 5. Planning and alerts | Monte Carlo, goals, watchlist editing, alerts by app, email and push | |
| 6. Hardening | Lighthouse budgets, full accessibility pass, deployment, backups | |

Navigation shows only screens that exist. Screener and More join the tab bar when there is something in them.
