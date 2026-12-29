# Keys and accounts to create

Demo mode needs none of these. Every key stays on the server.

The sign-up addresses are the providers' usual ones. Finnhub's answers. The network this was built in blocks the others, so they have not been checked.

## Now, to use your own portfolio

| What | Where to get it | Goes in | Cost |
|---|---|---|---|
| Supabase project | https://supabase.com/dashboard | | Free: 500 MB, and it pauses after 7 idle days |
| `SUPABASE_URL` | Project settings, API | `apps/web/.env.local` | |
| `SUPABASE_PUBLISHABLE_KEY` | Project settings, API keys | `apps/web/.env.local` | |
| `DATABASE_URL` | Connect, Transaction pooler. Change `postgres` in the user name to `app_server` and keep what follows the dot. Make up a password: `openssl rand -hex 24` | `apps/web/.env.local` | |
| `OWNER_EMAIL` | Your address. The only one that can sign in | `apps/web/.env.local` | |
| `SITE_URL` | `http://localhost:3000` on your computer | `apps/web/.env.local` | |
| `APP_SECRET` | Run `openssl rand -hex 32` | `apps/web/.env.local` | |
| `MIGRATION_DATABASE_URL` | Connect, Session pooler | `.env.setup`, never on Vercel | |
| `SUPABASE_SECRET_KEY` | Project settings, API keys | `.env.setup`, never on Vercel | |
| Mail service, for the sign-in code | https://resend.com/signup | Supabase dashboard, not this app | Free plan |

The mail service is optional on a computer. For the app on an iPhone Home Screen you need it: that app keeps its own cookies, and a link in an email would open Safari and sign in there.

You do not need a domain for it. Without one, Resend delivers only to the address of your Resend account ([its note](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)), and yours is the only address this app writes to. Sign up there with the address in `OWNER_EMAIL` and send from `onboarding@resend.dev`. This has not been tried yet.

## For Phase 2

Create these when you like. The app does not read them yet.

| Name | Where to get it | Used for |
|---|---|---|
| `FINNHUB_API_KEY` | https://finnhub.io/register. You certify that this is for personal, non-professional use | Quotes, earnings dates |
| `TIINGO_API_KEY` | https://www.tiingo.com/account/api/token | Daily history |
| `TWELVE_DATA_API_KEY` | https://twelvedata.com/register | Backup quotes and history. Leave this one until its terms are checked: the free plan may not allow prices on a screen |
| `FMP_API_KEY` | https://site.financialmodelingprep.com/register | Backup fundamentals |
| `SEC_USER_AGENT` | Not a key. A name and contact address. The SEC refuses requests without one | Filings, and checking your tickers |

They will go in `apps/web/.env.local`, and on Vercel under Settings, Environment Variables. FRED is not on the list: [data-sources.md](data-sources.md) says why.

## For Phase 5

| Name | Where to get it | Used for |
|---|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Generated on your computer | Push alerts on the iPhone |
| `CRON_SECRET` | Run `openssl rand -hex 32` | Lets the scheduled job call the app |
| Mail service key | The same mail service | Email alerts |
| Vercel account | https://vercel.com/signup | Hosting |
