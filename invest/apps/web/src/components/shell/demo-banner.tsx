import { StatusMark } from "../ui/status-mark";

/** Stays on screen for as long as anything simulated does. */
export function DemoBanner() {
  return (
    <p className="px-page flex min-h-8 items-center justify-center gap-1.5 border-b border-line bg-raised py-1 text-center text-xs text-accent">
      <StatusMark status="SIMULATED" />
      Demo mode: invented companies, simulated prices
    </p>
  );
}
