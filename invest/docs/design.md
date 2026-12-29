# Design

Dense, dark and quiet. The numbers are the content, so nothing else competes with them: no gradients, no shadows, no floating cards, no motion.

## Color

One neutral scale, one accent, and two colors that only ever mean gain and loss. Defined in `apps/web/src/app/globals.css`.

| Token | Value | Used for | Contrast on ground | On raised | On hover |
|---|---|---|---|---|---|
| `ground` | `#0b0b0b` | Page | | | |
| `raised` | `#151515` | Popovers, fields, hovered rows | | | |
| `hover` | `#1e1e1e` | Pressed and hovered controls | | | |
| `line` | `#2a2a2a` | Dividers. Decoration only | 1.4 | 1.3 | 1.2 |
| `control` | `#6e6e6e` | Borders of buttons and fields | 3.9 | 3.6 | 3.3 |
| `ink` | `#ededed` | Main text | 16.8 | 15.6 | 14.2 |
| `soft` | `#a6a6a6` | Labels, secondary text | 8.1 | 7.5 | 6.9 |
| `faint` | `#8c8c8c` | "n/a", footer | 5.9 | 5.4 | 5.0 |
| `accent` | `#d9b3f7` | Current tab, main button, focus ring | 11.0 | 10.2 | 9.3 |
| `gain` | `#63dd95` | Gains | 11.5 | 10.7 | 9.8 |
| `loss` | `#ea5058` | Losses | 5.4 | 5.0 | 4.6 |
| `gain`, colorblind option | `#4fa3f7` | Gains | 7.4 | 6.9 | 6.3 |
| `loss`, colorblind option | `#f0893a` | Losses | 7.8 | 7.3 | 6.6 |

WCAG AA asks for 4.5 for text and 3 for the borders of controls. Every pair passes.

### Color blindness

Distance between gain and loss in OKLab, times 100. Below 8 two colors are hard to tell apart.

| Pair | Normal vision | Red-blind | Green-blind |
|---|---|---|---|
| Standard | 35.4 | 30.0 | 15.5 |
| Colorblind option | 25.6 or more in all three | | |
| An ordinary green and red, for comparison | | | 0.7 |

The standard pair works because the green is much lighter than the red. The accent is an orchid because it stays apart from all four: 16 or more in normal vision, 8.7 or more with either color blindness.

Color is never the only sign. Gains and losses carry + and −, and a status always has an icon and a word.

## Type

Archivo, one variable font, served from the app. Numbers in columns are set at 88% width with equal-width digits, so a phone shows five columns and digits line up. The minus sign is a true minus, as wide as the plus. Input text is 16px, because Safari zooms the page for anything smaller.

## Status chips

An icon and a word. Pressing one shows the source, the time and what a total is made of. STALE is a solid light chip: it is the one status on a number that looks fine and should not be trusted.

A chip covers a group of numbers that share a status, such as a table row. If one number in the group has another status, it gets its own chip. The end-to-end tests read every number on every screen and fail if one has no visible chip, or a chip that says something else.

## Layout

- Designed at 390px first. The tab bar is at the bottom on a phone and at the top from 768px.
- A row of tabs scrolls sideways on a phone and wraps on a wider screen, so a mouse can reach every tab.
- Rows are 44px for a finger and 32px for a mouse. Every control on a phone is at least 44 by 44, counting the invisible area around small ones.
- The ticker column stays put while a wide table scrolls sideways.
- Content keeps clear of the notch and the home indicator.

## States

| State | What you see |
|---|---|
| Just pressed | On a slow connection the link stays marked until its screen starts to arrive |
| Loading | Quiet lines where rows will be. No numbers |
| Empty | One sentence that says what is missing |
| Partial | The number, and under it the holdings it leaves out |
| Failed refresh | The last numbers stay, with the time they arrived and a button to try again |
| Failed screen | What happened, a reference for the server log, and a button to try again |
| Offline | A strip on top. Opening a new screen shows a page that says so. Nothing private is stored on the device |

## Components

`apps/web/src/components/ui`. Figures (`Price`, `Money`, `MoneyChange`, `PercentChange`, `Weight`, `Quantity`) take only a labeled reading. `StatusScope` and `StockScope` set the chip a group shares. `StockTable` sorts by every column and keeps missing numbers last both ways.
