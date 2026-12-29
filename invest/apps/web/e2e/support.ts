import { test as base, type ConsoleMessage, expect, type Page } from "@playwright/test";

interface Problems {
  readonly seen: string[];
  readonly allowed: RegExp[];
}

const ALWAYS_ALLOWED = [
  /registration blocked by Playwright/,
  // WebKit says this on every reload. It matters only to pages that share memory between threads.
  /This document is not cross-origin isolated/,
];

/** Every test fails on a browser error, a script error or a blocked resource, even if the screen looks right. */
export const test = base.extend<{ problems: Problems; allowProblem: (pattern: RegExp) => void }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixture's dependencies from this pattern.
  problems: async ({}, use) => use({ seen: [], allowed: [...ALWAYS_ALLOWED] }),
  allowProblem: ({ problems }, use) => use((pattern) => problems.allowed.push(pattern)),
  page: async ({ page, problems }, use) => {
    page.on("console", (message: ConsoleMessage) => {
      const { url } = message.location();
      if (["error", "warning"].includes(message.type())) problems.seen.push(`${message.text()} ${url}`);
    });
    page.on("pageerror", (error) => problems.seen.push(String(error)));
    await use(page);
  },
});

test.afterEach(({ problems: { seen, allowed } }) => {
  const unexpected = seen.filter((problem) => !allowed.some((pattern) => pattern.test(problem)));
  expect(unexpected, "browser console").toEqual([]);
});

export { expect };

export const SCREENS = ["/", "/portfolio", "/markets", "/settings"] as const;

/**
 * Finds every visible number in the main area that has no visible status. Dates, times and tickers are marked up
 * as what they are. Everything else with a digit in it must be a figure, and its chip must be on the page and
 * say the same status as the number.
 */
export async function numbersWithoutStatus(page: Page): Promise<string[]> {
  // A screen that is still loading has no numbers, so looking at it would prove nothing.
  await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
  return page.evaluate(() => {
    const isVisible = (element: Element) => {
      const { width, height } = element.getBoundingClientRect();
      return width > 1 && height > 1 && getComputedStyle(element).visibility === "visible";
    };
    const problems: string[] = [];
    const main = document.querySelector("main");
    if (!main) return ["There is no main area"];
    const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const text = node.textContent?.trim() ?? "";
      const parent = node.parentElement;
      if (!/\d/.test(text) || !parent || !isVisible(parent) || parent.closest("time, code")) continue;
      const figure = parent.closest<HTMLElement>("[data-figure]");
      if (!figure) {
        problems.push(`"${text}" is not marked as a figure`);
        continue;
      }
      const chip = document.getElementById(figure.dataset.statusFrom ?? "");
      if (!chip || !isVisible(chip)) problems.push(`"${text}" has no visible status`);
      else if (chip.dataset.statusChip !== figure.dataset.status)
        problems.push(`"${text}" is ${figure.dataset.status}, and its chip says ${chip.dataset.statusChip}`);
      else if (!chip.querySelector("svg") || !chip.textContent.trim())
        problems.push(`the chip for "${text}" needs both an icon and a word`);
    }
    return problems;
  });
}

/** How far the whole page can be dragged sideways. Wide tables scroll inside their own box, so it should be 0. */
export function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
}

/** Controls smaller than a fingertip. The invisible area that some of them grow into counts. */
export function smallTargets(page: Page, minimum = 44): Promise<string[]> {
  return page.evaluate((size) => {
    const controls = document.querySelectorAll<HTMLElement>(
      "a[href], button, input:not([type=hidden]), label:has(input)",
    );
    return [...controls].flatMap((control) => {
      const box = control.getBoundingClientRect();
      const isHidden = box.width <= 1 || control.closest("[aria-hidden=true]");
      // A radio button's label is part of its target.
      if (isHidden || (control instanceof HTMLInputElement && control.closest("label"))) return [];
      const grown = getComputedStyle(control, "::after");
      const hasGrown = grown.position === "absolute" && grown.content !== "none";
      const width = Math.max(box.width, hasGrown ? Number.parseFloat(grown.width) : 0);
      const height = Math.max(box.height, hasGrown ? Number.parseFloat(grown.height) : 0);
      // Half a pixel of rounding is not something a finger notices.
      const isSmall = Math.min(width, height) < size - 0.5;
      return isSmall ? [`${control.textContent || control.tagName}: ${width} x ${height}`] : [];
    });
  }, minimum);
}
