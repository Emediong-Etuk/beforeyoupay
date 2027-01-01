"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section role="alert" className="max-w-2xl">
      <h1 className="text-4xl">This page didn&apos;t load</h1>
      <p className="mt-4">Something went wrong on our side. Try again. If it keeps happening, come back in a few minutes.</p>
      <button onClick={reset} className="btn-primary mt-7">Try again</button>
    </section>
  );
}
