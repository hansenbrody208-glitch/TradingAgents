/** Quiet lines where the content will be. No numbers and no movement. */
export default function Loading() {
  return (
    <div role="status">
      <span className="text-sm text-soft">Loading</span>
      <div aria-hidden="true" className="mt-3 border-t border-line">
        {["a", "b", "c", "d", "e", "f"].map((row) => (
          <div key={row} className="flex h-11 items-center justify-between border-b border-line">
            <div className="h-3 w-24 rounded-sm bg-raised" />
            <div className="h-3 w-16 rounded-sm bg-raised" />
          </div>
        ))}
      </div>
    </div>
  );
}
