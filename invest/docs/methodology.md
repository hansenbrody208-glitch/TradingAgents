# Methodology

Every rule and formula the app uses today. Later phases add theirs here.

## Statuses

Strongest first:

| Status | Meaning |
|---|---|
| LIVE | From a real-time feed, inside its freshness limit |
| DELAYED | The provider sends it late. The delay is shown in minutes |
| EOD | The last official close |
| MANUAL | Typed in by you |
| STALE | Older than its limit, or the provider failed |
| ESTIMATED | A forecast, a consensus figure or a model input |
| SIMULATED | Demo data, a Monte Carlo run or a backtest |

A number that does not exist reads "n/a" with the reason. It is not a status, because there is no number to have one. It is never shown as zero.

### Why MANUAL is stronger than STALE

Your brief says a total takes the weakest status of its inputs, but not where MANUAL ranks. If MANUAL were weaker than STALE, one holding with a typed-in price would make every total read "Manual" for good, and you would never see that another holding had gone stale. So STALE wins.

### Totals

A calculated number takes the weakest status among its inputs. When that is STALE, it names them: "Out of date: ABCD". When it is DELAYED, it shows the longest delay. Its time is the oldest time among the inputs that set the status. Press the status to see every input, weakest first.

## Freshness

| Feed | Status while fresh | Turns STALE |
|---|---|---|
| Real-time | LIVE | 2 minutes after it was fetched |
| Delayed | DELAYED | 2 minutes after it was fetched |
| Either one, while it still shows the last official close | EOD | 2 minutes into the next regular session, plus the feed's delay. During a session, 2 minutes after it was fetched |
| End of day | EOD | 3 hours after the next close |
| Manual, simulated | no change | never |

- A price is LIVE only if the trade happened in the current session. The last close shown before the open is EOD.
- A trade up to 5 minutes after the close counts as the close, because closing auctions print late.
- An extended-hours price from an earlier session, or a price with no trade in the last session, is STALE at once.
- The status is worked out again every 15 seconds on screen, and at once when a phone wakes.

## When a provider fails

The last good price stays, marked STALE with the reason. A symbol that never had a price reads "n/a". Simulated data never takes its place.

## Typed-in prices

A provider's price wins, with two exceptions: there is none, or it is STALE and older than the one you typed. A typed-in price has no previous close, so the stock has no day change. The screen says which stocks that leaves out.

## Positions

Share counts and average costs are what you entered, dated by the day you gave. That date stays on screen until you enter newer ones. The oldest account that holds something sets the date for the total.

| Figure | Formula |
|---|---|
| Cost | shares × average cost |
| Value | shares × price |
| Unrealized gain | value − cost |
| Unrealized gain % | (value − cost) ÷ cost |
| Weight | value ÷ value of every holding that has a price |
| Day change | shares × price − shares × previous close |
| Day change % | day change ÷ (shares × previous close) |
| Same stock in two accounts, average cost | (cost₁ + cost₂) ÷ (shares₁ + shares₂) |

**Total value and gain** leave out holdings with no price. The gain compares the value with the cost of the same holdings, so a missing price does not look like a loss. The screen names what was left out. **Total cost** covers every holding.

**Total day change** adds the day changes that exist, and divides by those holdings' value at the previous close.

**Average cost** is for judging a position. It is not a tax figure. Lots arrive in Phase 2.

### What a day change describes

It describes the moment of the current price, so it carries that price's time and freshness. The previous close is settled history: when it is an official close, it does not weaken the change. When it is weaker than the current price in any other way, the change takes the weaker status. The day shown beside it is the trading day of the current price.

### Top movers

The five holdings with the largest day change in percent, up or down. A holding that did not change is left out.

## Precision

Amounts are decimal text or exact decimals with 40 significant digits from the database to the screen. They never pass through floating point, and the types refuse a plain `number`. Rounding happens once, on screen, half away from zero:

| Figure | Shown with |
|---|---|
| Money | 2 decimals |
| Prices under $1 | 4 decimals |
| Percentages | 2 decimals |
| Weights | 1 decimal. A tiny one reads "<0.1%", because "0.0%" would say it is worth nothing |
| Shares | Up to 6 decimals |

Because each row is rounded on its own, a column can differ from its total by a few cents.

## Market hours

Worked out in US Eastern time and shown in Pacific.

| Session | Eastern time |
|---|---|
| Overnight | 9:00 PM to 4:00 AM, counted toward the next trading day. From Sunday, December 6, 2026 |
| Pre-market | 4:00 AM to 9:30 AM |
| Regular | 9:30 AM to 4:00 PM, or 1:00 PM on early closes |
| After hours | The regular close to 8:00 PM, or 5:00 PM on early closes |

Holidays follow NYSE's rules and are checked against published dates for 2026 to 2029. Early closes are July 3, the day after Thanksgiving, and December 24, when the holiday itself falls on a weekday.

The dates and the overnight hours come from search results, because the exchanges' own pages could not be opened: [NYSE hours](https://www.nyse.com/trade/hours-calendars), [NYSE's 2027 to 2029 calendar](https://ir.theice.com/press/news-details/2026/NYSE-Group-Announces-2027-2028-and-2029-Holiday-and-Early-Closings-Calendar/default.aspx), [CNBC on overnight trading](https://www.cnbc.com/2026/12/06/nasdaq-nyse-arca-23-5-trading.html).

## The simulated market

Demo mode's prices come from a random walk with a fixed seed for each invented company. They are the same on every computer at the same moment. They say nothing about any real stock.
