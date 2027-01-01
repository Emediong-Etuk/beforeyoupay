import Link from "next/link";

export default function NotFound() {
  return (
    <section className="max-w-2xl">
      <h1 className="text-4xl">We can&apos;t show this page</h1>
      <p className="mt-4">It may not exist, it may have been deleted, or it may be a private report. Private reports open only in the browser that made them.</p>
      <Link href="/search" className="btn-primary mt-7">Search for a seller</Link>
    </section>
  );
}
