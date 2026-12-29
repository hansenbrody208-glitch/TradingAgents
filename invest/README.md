# Basis

A private investing research app for one person. It reads and calculates. It never places a trade and never asks for a brokerage login.

"Basis" is a working name. It is set in one place: `apps/web/src/lib/brand.ts`.

**Phase 1 of 6 is done.** You can sign in and see your accounts, positions and watchlists, or run the whole app on invented data. No price provider is connected yet, so with your own portfolio every price reads "n/a" until Phase 2. [docs/architecture.md](docs/architecture.md) has the plan.

## Try it

You need Node 24.15 or newer. The last releases of Node 22, from 22.22.2, work too. With nvm, run `nvm install` in this folder first.

```sh
git clone https://github.com/hansenbrody208-glitch/TradingAgents.git
cd TradingAgents/invest
npm ci
npm run dev
```

Open http://localhost:3000. With no settings, the app starts in Demo mode: invented companies, simulated prices, and a banner that says so. On a 4-core Linux machine with a fast connection, installing took 13 seconds and the first page 7.

## Use your own portfolio

The commands below were tested against Supabase running on a computer. The dashboard steps have not been tried on a hosted project, so a menu may have a different name.

1. **Create a project** at https://supabase.com/dashboard and keep its database password.
2. **Close sign-ups.** Under Authentication, turn off "Allow new users to sign up". The database also refuses every address but yours, in case this is ever switched back on.
3. **Set the addresses.** Under Authentication, URL configuration, set the site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the redirect URLs.
4. **Set up the sign-in email.** Without this step you get a link that works in the browser you asked from. With a mail service such as Resend in the SMTP settings under Authentication, you can paste `supabase/templates/sign-in.html` as the "Magic link" template and get a six-digit code. The app on an iPhone Home Screen needs the code. [docs/keys.md](docs/keys.md) says how to do this without a domain.
5. **Fill in the settings.** [docs/keys.md](docs/keys.md) says where each value comes from.
   ```sh
   cp apps/web/.env.example apps/web/.env.local
   cp .env.setup.example .env.setup
   ```
6. **Prepare the database.** This creates the tables, the app's own login and your account. It is safe to run again, for example after an update. It names the setting to fix if something does not work.
   ```sh
   npm run db:setup
   ```
7. **Load your positions.** Copy `seed/portfolio.example.json` to `seed/portfolio.local.json` and put your own numbers in it. Git ignores that file.
   ```sh
   npm run db:seed
   ```
8. **Start it** with `npm run dev` and sign in.

If a setting is missing, the app names it and stops. It never falls back to the demo.

For a stock no provider covers, add a price to the seed file: `"manualPrices": [{ "symbol": "ABCD", "price": "0.21", "asOf": "2026-12-28T21:00:00Z" }]`. It is marked Manual. Phase 2 adds a form for this.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development. For another port: `npm run dev -- -p 3001`. With your own portfolio, `SITE_URL` and the redirect URL in Supabase need the same port |
| `npm run build`, `npm start` | Builds it, and runs the result |
| `npm test` | Unit, type and database tests. The database is in memory |
| `npm run e2e` | Opens every screen at iPhone and desktop size. Build first. Needs `npx playwright install chromium` once |
| `npm run e2e:live` | Starts Supabase in Docker, with its connection pooler, and tests sign-in. Build first |
| `npm run lint`, `npm run format` | Checks the code, or fixes it |
| `npm run typecheck` | Checks types in every package |
| `npm run db:generate` | Writes a migration after a schema change |
| `npm run db:setup`, `npm run db:seed` | Above |

To run the database tests on a real Postgres too, set `TEST_DATABASE_URL` to a server you do not mind them using:

```sh
docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17-alpine
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm test
```

CI runs all of it on every push to this folder, with the iPhone tests in WebKit, and once a week.

## How it fits together

```mermaid
flowchart LR
  subgraph You
    phone["iPhone, installed from Safari"]
    desk["Desktop browser"]
  end
  subgraph Server["Next.js server (Vercel)"]
    proxy["proxy.ts<br>session, CSP nonce"]
    pages["Pages and JSON routes<br>check the session again"]
    finance["packages/finance<br>pure math, no network"]
  end
  subgraph Supabase
    auth["Auth<br>one allowed address"]
    db[("Postgres<br>row-level security")]
    jobs["Scheduled jobs<br>Phase 2"]
  end
  providers["SEC, Finnhub, Tiingo,<br>Twelve Data, FMP<br>Phase 2"]

  phone --> proxy
  desk --> proxy
  proxy --> pages
  pages --> finance
  proxy --> auth
  pages -->|"role app_server, acting as you"| db
  jobs -.->|"calls a protected route"| pages
  pages -.-> providers
```

Dotted lines arrive in Phase 2. [docs/architecture.md](docs/architecture.md) explains the parts and the decisions behind them.

## Known limits

- Prices, charts, filings and everything built on them arrive from Phase 2 on.
- Free data will not cover real-time prices for every name, intraday history, extended hours, forward estimates, over-the-counter stocks or a whole-market screener. [docs/data-sources.md](docs/data-sources.md) has the full list and what the app does instead.
- Positions change only through the seed file until Phase 2. Watchlists can be read but not edited until Phase 5.
- Your target allocation is loaded and stored, but no screen shows it yet. The drift view and the "off plan" label for positions without a target are part of Phase 2.
- A company name shows only once it has been checked against the SEC's list. That is part of Phase 2.
- It has not been run on a Mac yet. The lockfile has the Apple Silicon builds of every package that needs one.
- Nothing has been deployed. Vercel, backups, a custom domain and costs are Phase 6, along with installing the app on an iPhone, which needs an https address.
- Supabase's free plan pauses a project after 7 idle days.
- Next.js, the framework, sends its maker anonymous usage statistics from your computer. `npx next telemetry disable` turns that off.

## Documents

| | |
|---|---|
| [docs/architecture.md](docs/architecture.md) | How it fits together, why, and the six phases |
| [docs/database.md](docs/database.md) | Tables now and later, and who can read what |
| [docs/keys.md](docs/keys.md) | Every key and account, and where each goes |
| [docs/data-sources.md](docs/data-sources.md) | Providers, their limits, and what free data cannot do |
| [docs/methodology.md](docs/methodology.md) | Statuses, freshness and every formula |
| [docs/design.md](docs/design.md) | Colors, contrast, type and components |

Research tool, not financial advice.
