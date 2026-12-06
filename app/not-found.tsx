import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="font-display text-3xl">That page is not on the map</h1>
      <p className="mt-2 text-muted">The market list and the academy are the two places to start.</p>
      <div className="mt-4 flex gap-2">
        <Link className="btn" href="/">Markets</Link>
        <Link className="btn" href="/academy">Academy</Link>
      </div>
    </div>
  );
}
