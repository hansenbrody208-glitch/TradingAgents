import type { Label } from "@invest/core";
import type { ReactNode } from "react";
import type { Portfolio } from "@/lib/views";
import { Day } from "../ui/day";
import { StatusScope } from "../ui/figure";

interface EnteredScopeProps {
  readonly portfolio: Portfolio;
  readonly entered: Label;
  readonly subject: string;
  readonly id?: string;
  readonly children: ReactNode;
}

/** For share counts and costs. You typed them in, so they carry that label and not the price's. */
export function EnteredScope({ portfolio, entered, subject, id, children }: EnteredScopeProps) {
  const { cost, asOf } = portfolio;
  return (
    <StatusScope
      {...(id ? { id } : {})}
      reading={{ value: cost, label: entered }}
      subject={subject}
      asOf={asOf ? <Day date={asOf} /> : null}
    >
      {children}
    </StatusScope>
  );
}
