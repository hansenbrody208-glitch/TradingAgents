"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Pending } from "../ui/pending";

/** Only screens that exist. Screener and the More menu join when there is something in them. */
const SCREENS = [
  { href: "/", name: "Home", icon: <path d="M3 9.2L10 3l7 6.2V17h-4.6v-4.6H7.6V17H3z" /> },
  {
    href: "/portfolio",
    name: "Portfolio",
    icon: (
      <>
        <path d="M3 6.5h14V17H3zM7 6.5V3.5h6v3" />
        <path d="M3 11h14" />
      </>
    ),
  },
  { href: "/markets", name: "Markets", icon: <path d="M3 3v14h14M6 12.5l3.2-4 2.8 2.4L16.5 5" /> },
  {
    href: "/settings",
    name: "Settings",
    icon: (
      <>
        <path d="M3 6h8M15 6h2M3 14h2M9 14h8" />
        <circle cx="13" cy="6" r="2" />
        <circle cx="7" cy="14" r="2" />
      </>
    ),
  },
] as const;

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

function useScreens() {
  const pathname = usePathname();
  return SCREENS.map((screen) => ({
    ...screen,
    current: screen.href === "/" ? pathname === "/" : pathname.startsWith(screen.href),
  }));
}

/** On a phone: at the bottom, above the home indicator. */
export function TabBar() {
  const screens = useScreens();
  return (
    <nav
      aria-label="Main"
      className="px-page fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {screens.map(({ href, name, icon, current }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="flex h-14 flex-col items-center justify-center gap-0.5 text-2xs text-soft has-data-pending:font-semibold has-data-pending:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-accent"
            >
              <Icon>{icon}</Icon>
              {name}
              <Pending />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** On a larger screen: in the top bar. */
export function TopNav() {
  const screens = useScreens();
  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex gap-6">
        {screens.map(({ href, name, current }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="flex h-12 items-center border-b-2 border-transparent text-sm text-soft hover:text-ink has-data-pending:border-control has-data-pending:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink"
            >
              {name}
              <Pending />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
