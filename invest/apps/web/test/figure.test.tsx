import type { Label, Reading } from "@invest/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Change, Money, MoneyChange, Price, ScopeChip, StatusScope, Weight } from "@/components/ui/figure";
import { NowProvider } from "@/components/ui/now";

const NOW = Date.parse("2026-12-29T15:00:00Z");

const live: Label = {
  status: "LIVE",
  currency: "USD",
  source: "finnhub",
  asOf: "2026-12-29T14:58:30.000Z",
  fetchedAt: "2026-12-29T14:59:31.000Z",
  freshUntil: "2026-12-29T15:01:00.000Z",
};
const manual: Label = { ...live, status: "MANUAL", source: "manual", freshUntil: null };

const reading = (value: string, label: Label = live): Reading<string> => ({ value, label });
const show = (content: React.ReactNode) => render(<NowProvider initial={NOW}>{content}</NowProvider>);
const chips = () => screen.queryAllByRole("button").map((chip) => chip.textContent);

afterEach(() => vi.useRealTimers());

describe("a number on its own", () => {
  it("carries its own chip", () => {
    vi.useFakeTimers({ now: NOW });
    show(<Price reading={reading("12.5")} />);
    expect(screen.getByText("$12.50")).toBeTruthy();
    expect(chips()).toEqual(["Livestatus of this number"]);
  });

  it("says why it is missing, and shows no digits", () => {
    show(<Price reading={{ status: "NOT_AVAILABLE", reason: "Finnhub has no price for TNRWQ" }} />);
    expect(screen.getByText("n/a")).toBeTruthy();
    expect(screen.getByText("Not available: Finnhub has no price for TNRWQ")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/[0-9]/);
  });
});

describe("numbers that share a chip", () => {
  it("need only one when their status is the same", () => {
    vi.useFakeTimers({ now: NOW });
    show(
      <StatusScope reading={reading("12")} subject="HLDN">
        <ScopeChip />
        <Price reading={reading("12")} />
        <Money reading={reading("120")} />
      </StatusScope>,
    );
    expect(chips()).toEqual(["Livestatus of HLDN"]);
  });

  it("get their own when their status is different", () => {
    vi.useFakeTimers({ now: NOW });
    show(
      <StatusScope reading={reading("12")} subject="HLDN">
        <ScopeChip />
        <Price reading={reading("12")} />
        <Money reading={reading("100", manual)} />
      </StatusScope>,
    );
    expect(chips()).toEqual(["Livestatus of HLDN", "Manualstatus of HLDN"]);
  });
});

describe("age", () => {
  it("turns a live number stale on screen, with no answer from the server", () => {
    vi.useFakeTimers({ now: NOW });
    show(
      <StatusScope reading={reading("12")} subject="HLDN">
        <ScopeChip />
        <Price reading={reading("12")} />
      </StatusScope>,
    );
    expect(chips()).toEqual(["Livestatus of HLDN"]);
    act(() => vi.advanceTimersByTime(75_000));
    expect(chips()).toEqual(["Stalestatus of HLDN"]);
    expect(screen.getByText("$12.00").dataset.status).toBe("STALE");
  });

  it("catches up at once when a sleeping phone wakes", () => {
    vi.useFakeTimers({ now: NOW });
    show(<Price reading={reading("12")} />);
    vi.setSystemTime(NOW + 8 * 3_600_000);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByText("$12.00").dataset.status).toBe("STALE");
  });

  it("does not wear out a number you typed in", () => {
    vi.useFakeTimers({ now: NOW });
    show(<Price reading={reading("0.14", manual)} />);
    act(() => vi.advanceTimersByTime(30 * 86_400_000));
    expect(screen.getByText("$0.1400").dataset.status).toBe("MANUAL");
  });
});

describe("details", () => {
  it("name the source, the time and the weak holding", async () => {
    const stale: Label = {
      ...live,
      freshUntil: null,
      status: "STALE",
      staleReason: "Finnhub did not answer",
    };
    const total: Label = {
      ...stale,
      source: "calculated",
      staleReason: "Out of date: KSTL",
      inputs: [
        { key: "HLDN", label: { ...live, freshUntil: null } },
        { key: "KSTL", label: stale },
      ],
    };
    show(<Money reading={reading("1000", total)} />);
    await userEvent.click(screen.getByRole("button"));
    const details = within(await screen.findByRole("dialog"));
    expect(details.getByText("Calculated here")).toBeTruthy();
    expect(details.getByText("Out of date: KSTL")).toBeTruthy();
    expect(details.getByText("Dec 29, 6:58 AM PT")).toBeTruthy();
    expect(details.getByText("Dec 29, 6:59 AM PT")).toBeTruthy();
    // Weakest first.
    expect(details.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Stale: KSTL",
      "Live: HLDN",
    ]);
  });
});

describe("color", () => {
  it("marks gains and losses, and always with a sign as well", () => {
    show(
      <>
        <MoneyChange reading={reading("5")} />
        <MoneyChange reading={reading("-5")} />
        <MoneyChange reading={reading("0.001")} />
      </>,
    );
    expect(screen.getByText("+$5.00").className).toContain("text-gain");
    expect(screen.getByText("\u2212$5.00").className).toContain("text-loss");
    // A tenth of a cent rounds to nothing, so it is neither.
    expect(screen.getByText("$0.00").className).toBe("");
  });
});

describe("pairs and weights", () => {
  it("say n/a once when a change is missing", () => {
    const none = { status: "NOT_AVAILABLE", reason: "No previous close to compare with" } as const;
    show(<Change change={{ amount: none, ratio: none }} />);
    expect(screen.getAllByText("n/a")).toHaveLength(1);
  });

  it("never show a small holding as nothing", () => {
    show(<Weight reading={reading("0.0004")} />);
    expect(screen.getByText("<0.1%")).toBeTruthy();
  });
});
