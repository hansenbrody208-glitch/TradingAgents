import type { ComponentProps } from "react";

const STYLES = {
  primary: "bg-accent text-ground hover:bg-ink",
  quiet: "border border-control text-ink hover:bg-hover",
};

interface ButtonProps extends ComponentProps<"button"> {
  readonly look?: keyof typeof STYLES;
}

export function Button({ look = "quiet", type = "button", className = "", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold disabled:cursor-default disabled:opacity-60 ${STYLES[look]} ${className}`}
      {...props}
    />
  );
}
