/** Two blocks standing on a baseline: what you own, and what it cost. Also the app icon. */
export function BrandMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={className}>
      <path fill="currentColor" d="M3.5 8.5H8V14H3.5zM12 3h4.5v11H12z" />
      <path className="fill-accent" d="M1.5 16h17v2h-17z" />
    </svg>
  );
}
