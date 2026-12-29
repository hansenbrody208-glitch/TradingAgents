# Data sources

**State on December 29, 2026: no provider is connected yet.** Finnhub's terms, its limits and the pages for the endpoints below have been read. The SEC answers only clients that state a contact, so its pages wait for `SEC_USER_AGENT`. The other providers' pages could not be opened from the network this was built in. Their figures come from your brief and from search results that quote the linked pages. Phase 2 starts by opening each one, correcting this file, and recording a test call for each endpoint.

## Providers

| Provider | Planned use | Free limits | Terms | Still to check |
|---|---|---|---|---|
| SEC EDGAR | Filings, financial statements, insider forms, tickers and company names | [10 requests a second](https://www.sec.gov/developer). No key | Public domain. [Wants a User-Agent with contact details](https://www.sec.gov/os/accessing-edgar-data) | Whether figures from 6-K reports are in the structured data |
| Finnhub | Quotes, peers, earnings dates | [30 calls a second](https://finnhub.io/docs/api/rate-limit), confirmed. [60 a minute](https://finnhub.io/pricing) | [Personal use only](https://finnhub.io/terms-of-service). See below | Nothing on access. The 60 a minute, with the first key |
| Tiingo | Daily price history | [50 requests an hour, 1,000 a day, 1 GB a month](https://api.tiingo.com/products/fundamental-data-api) | Internal use | The cap of 500 symbols a month in your brief. No current Tiingo page found that mentions it |
| Twelve Data | Backup history and quotes | [8 credits a minute, 800 a day](https://twelvedata.com/pricing) | Its pages disagree. One says "internal non-display usage only", [another](https://twelvedata.com/pricing-business) "for evaluating the API only" | Whether the free plan may be shown on a screen at all. Until that is clear, the app will not use it |
| Financial Modeling Prep | Backup fundamentals | [250 calls a day, 500 MB in 30 days](https://site.financialmodelingprep.com/developer/docs/pricing). About 5 years of history | Personal use | Which symbols it covers. Many endpoints are limited to a fixed set |
| US Treasury | Risk-free rate | None found | Public domain | The download format |
| Bureau of Labor Statistics | Inflation | None found for small use | Public domain | Whether a key is needed |
| Federal Reserve Board | Policy rate, exchange rates | None found | Public domain | The download format |

### What a free Finnhub key covers

From its [documentation](https://finnhub.io/docs/api), which marks the paid endpoints.

| Free | Paid |
|---|---|
| Quotes in real time, for US stocks | Daily and intraday price history |
| Earnings dates: "1 month of historical earnings and new updates" | Estimates beyond the coming report, price targets |
| The estimate for the coming report, in the same calendar | Splits and dividends |
| Reported against expected earnings, for the last four quarters | Exchange rates |
| Insider transactions, 100 per call | Members of an index |
| SEC filings, reported statements, basic ratios, peers, company profile | |
| A stream of live trades, one connection per key | |

Its terms add three things worth knowing before you sign up:

- You certify that you are not a securities professional and that this is not for a business. Finnhub may fill in an exchange agreement with your name and email.
- You may not share the data, or results derived from it, with anyone.
- Stored data must be deleted when you stop using the plan. "Delete all my data" will cover this.

### Why not FRED

Your brief names FRED for rates and inflation. FRED's terms changed in June 2024 and now forbid storing or caching what it serves ([announcement](https://news.research.stlouisfed.org/2024/06/weve-updated-our-terms-of-use-action-requested/)). Your brief also asks for everything to be cached in the database. Both cannot be true, so the plan is to take the same series from the agencies that publish them. If you prefer FRED, its figures would have to be fetched each time they are shown.

## What free data cannot support

| You asked for | What stops it | What the app will do |
|---|---|---|
| Real-time quotes for every name | 60 calls a minute, one symbol each. Eighty symbols take longer than a minute | Holdings about once a minute, the open watchlist next, the rest more slowly. Each number shows its age |
| A live stream of trades | Finnhub has one for free, but it needs a server that stays connected. Vercel's do not | Nothing for now. A small always-on server would add it |
| 1D and 5D charts for every symbol | No free source found for intraday history | Show the ranges that exist and say which are missing |
| Pre-market, after-hours and overnight prices | No free feed found that covers them | Show the last price it has, with its status. The clock knows all four sessions |
| Bankrupt or over-the-counter stocks | No free provider found that covers them | You type a price. It is marked Manual |
| Forward P/E, consensus estimates and their history | Paid, except the estimate for the coming report | That one estimate, marked Estimated. Forward P/E is "not available" until you enter your own number |
| Confirmed or estimated earnings dates | Finnhub's calendar does not say which | Every date ahead is marked Estimated until the company's own 8-K confirms it |
| Quarterly statements for companies that file 20-F or 40-F | They report quarters in 6-K documents, which are often text and not structured data | Annual figures, and "not available" for quarters |
| Insider trades at foreign companies before March 18, 2026 | Their directors and officers were exempt from Forms 3, 4 and 5 until then ([SEC release](https://www.sec.gov/rules-regulations/2026/02/34-104903)) | "Not available before March 2026", never "0 trades" |
| ADR ratios | No free feed found | A small dated file with a link to each source |
| Official sectors and index members | Licensed | SEC industry codes, and a dated list for the screener's universe |
| A screener for the whole market | Symbol and request caps | About 250 names: the S&P 100, the Nasdaq-100 and yours. The size and date are on screen |
| Biotech decision dates | No free calendar found | You enter them |
| The 2022 replay for names that did not trade then | The prices do not exist | A stand-in you can see and change, marked Estimated |
| Alerts within seconds | Request caps and scheduled jobs | Checks every few minutes. The screen says how often |
| Your own sign-in email on Supabase's free sender | It sends two emails an hour, to your project's team only, and since June 3, 2026 new free projects cannot edit its text ([changelog](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)) | It works with a link. A six-digit code needs a mail service such as Resend, which has a free plan |

## Rules every provider follows

- It implements `QuoteProvider` or a sibling interface in `packages/providers`. Changing provider is a change of settings.
- It runs on the server. The browser never calls it and never sees its key.
- It returns nothing for a symbol it does not cover, and throws a `ProviderError` when a request fails. It never makes up a price.
- A failure turns the last good price STALE, with the reason. A symbol that never had a price shows "n/a".
- Its answers are checked with Zod. A missing field is a failure, not a zero.
- Its tests use recorded answers. CI makes no live calls.
- Yahoo, Finviz, TradingView and brokerage APIs are not used in any form.
