# Database

Postgres 17 on Supabase, with Drizzle for the schema and migrations. Phase 1 creates the tables it uses. The later ones are planned below so the shape can be judged now.

## Schemas

| Schema | Holds | Who can read | Who can write |
|---|---|---|---|
| `app` | Everything that belongs to a user | That user | That user |
| `market` | Facts about stocks | Any signed-in user | Setup and seed scripts. From Phase 2 a separate `market_writer` role, used by the refresh jobs |
| `ops` | Rate limits, later provider quotas and job history | Nobody directly | One database function |
| `private` | The address that may have an account | Nobody | `npm run db:setup` |

None of the four is reachable through Supabase's own API, which serves the `public` schema by default. The app does not use that API.

## Tables in Phase 1

```mermaid
erDiagram
  accounts ||--o{ position_snapshots : "has, one per day"
  position_snapshots ||--o{ position_snapshot_lines : contains
  instruments ||--o{ position_snapshot_lines : "is held in"
  instruments ||--o{ manual_prices : "has typed-in"
  instruments ||--o{ allocation_targets : "has a target in"
  watchlists ||--o{ watchlist_items : lists
  instruments ||--o{ watchlist_items : "is on"

  accounts {
    uuid id PK
    uuid user_id
    text name
    enum kind "brokerage or roth_ira"
    int sort_order
  }
  position_snapshots {
    uuid id PK
    uuid user_id
    uuid account_id FK
    date as_of
  }
  position_snapshot_lines {
    uuid snapshot_id PK
    uuid instrument_id PK
    uuid user_id
    numeric quantity
    numeric average_cost "per share"
    text currency
  }
  manual_prices {
    uuid user_id PK
    uuid instrument_id PK
    timestamptz as_of PK
    numeric price
    text currency
  }
  allocation_targets {
    uuid user_id PK
    uuid instrument_id PK
    numeric percent
  }
  watchlists {
    uuid id PK
    uuid user_id
    text name
    int sort_order
  }
  watchlist_items {
    uuid watchlist_id PK
    uuid instrument_id PK
    uuid user_id
    int sort_order
  }
  instruments {
    uuid id PK
    text symbol
    text name "empty until checked"
    text currency
  }
```

Also `app.user_settings` (the color palette), `ops.rate_limits` (hashed keys and counts) and `private.allowed_emails`.

A snapshot says what an account held on one day. It carries no history, and the app will not derive past performance from it.

Money and share counts are `numeric`, which is exact. Checks refuse NaN, infinity, negative quantities and targets above 100%.

## Access rules

1. Row-level security is on and forced for every table. Each policy compares `user_id` with the signed-in user.
2. The web server logs in as `app_server`. That role owns nothing and inherits nothing. It becomes the signed-in user for one transaction at a time, through `withUser`.
3. A link between two user tables includes `user_id`. Foreign keys ignore row-level security, so without this one user could attach a row to another's account by guessing its id.
4. `user_id` is filled in by the database from the session. The app never sends it.
5. A trigger on Supabase's user table refuses any address that is not in `private.allowed_emails`, even if sign-ups are switched back on by mistake.
6. Error messages from the database are replaced before they reach a log, because the originals quote the values in the query.

`packages/db/test/rls.test.ts` checks these on every table it finds, including ones added later. It signs in as a second user and confirms that they can see, change and attach to nothing.

## Later tables

| Phase | Table | Holds |
|---|---|---|
| 2 | `app.transactions` | Buys, sells, dividends, fees, deposits and withdrawals, with the import they came from |
| 2 | `app.lot_assignments` | Which purchase each sale closed |
| 2 | `app.imports` | CSV files: a fingerprint and row counts, to catch duplicates |
| 2 | `app.holding_settings` | Core growth or speculative |
| 2 | `market.symbol_aliases`, `market.provider_symbols` | Old tickers, SEC company numbers, each provider's spelling |
| 2 | `market.quotes` | The last good price from each provider. A check forbids the status SIMULATED |
| 2 | `market.price_bars` | Daily prices, as traded. Splits are applied when read |
| 2 | `market.corporate_actions` | Splits and dividends |
| 2 | `market.fx_rates` | Exchange rates by date |
| 2 | `ops.provider_endpoints`, `ops.provider_usage`, `ops.job_runs` | What each key can do, quota used, job history |
| 3 | `market.filings`, `market.financial_facts` | SEC filings, and reported figures with the date each became public |
| 3 | `market.insider_transactions`, `market.earnings_events` | Forms 3, 4 and 5. Report dates, confirmed or estimated |
| 3 | `app.theses`, `app.notes`, `app.saved_layouts` | Bull case, bear case, what would make you sell. Notes. Chart and panel layouts |
| 4 | `app.valuation_scenarios`, `app.saved_screens` | Your assumptions for each model. Saved filters |
| 4 | `market.index_members`, `market.macro_series` | A dated list for the screener universe. Treasury yields and inflation |
| 5 | `app.planning_profiles`, `app.goals`, `app.simulation_runs` | Retirement inputs, goals, and each run with its seed |
| 5 | `app.alert_rules`, `app.alert_events`, `app.push_subscriptions`, `app.notification_settings` | Alerts, their history, your devices, quiet hours |

Figures from filings keep both the date they describe and the date they became public. Historical valuation uses the second one, so it never looks ahead.

## Changing the schema

Edit `packages/db/src/schema`, then run `npm run db:generate`. It writes a migration and refreshes the copy Demo mode uses. CI fails if the two do not match. `npm run db:setup` applies new migrations to your project and can be run again at any time.
