"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SearchStatus, Stage } from "@/lib/search-service";
import { api } from "./api";
import { ERRORS, plural } from "./format";

const STAGES: [Stage, string][] = [
  ["preparing", "Preparing the search"],
  ["querying", "Asking SN13 for public posts"],
  ["reviewing", "Checking which posts are about this seller"],
  ["grouping", "Grouping reposts and copies"],
  ["reporting", "Writing the report"],
];

/** Shows the stage the server has stored. Nothing here advances on a timer except the clock. */
export function SearchProgress({ initial }: { initial: SearchStatus }) {
  const router = useRouter();
  const [search, setSearch] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const running = search.status === "running";

  useEffect(() => {
    if (!running) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await api<SearchStatus>(`/api/v1/searches/${initial.id}`);
        if (stopped) return;
        setOffline(false);
        setSearch(next);
        if (next.reportId) return router.replace(`/reports/${next.reportId}`);
        if (next.status === "failed") return;
      } catch {
        if (stopped) return;
        setOffline(true);
      }
      timer = setTimeout(poll, 1000);
    };
    timer = setTimeout(poll, 400);
    const clock = setInterval(() => setSeconds(Math.max(0, Math.round((Date.now() - Date.parse(initial.createdAt)) / 1000))), 1000);
    return () => { stopped = true; clearTimeout(timer); clearInterval(clock); };
  }, [running, initial.id, initial.createdAt, router]);

  if (search.status === "failed") {
    const error = ERRORS[search.errorCode ?? "internal"] ?? ERRORS.internal!;
    return (
      <section role="alert" className="max-w-2xl">
        <h1 className="text-4xl">{error.title}</h1>
        <p className="mt-4 text-lg">{error.body}</p>
        <p className="mt-3 text-soft">This says nothing about {search.sellerName}, good or bad.</p>
        <Link href={`/search?name=${encodeURIComponent(search.sellerName)}`} className="btn-primary mt-8">Search again</Link>
      </section>
    );
  }

  const current = search.status === "completed" ? STAGES.length : STAGES.findIndex(([s]) => s === search.stage);
  return (
    <section className="max-w-2xl">
      <h1 className="text-4xl">Looking for posts about {search.sellerName}</h1>
      <p className="mt-3 text-soft">This usually takes a minute or two. You can leave this page open.</p>
      <ol className="mt-10" aria-label="Progress" data-tour="progress">
        {STAGES.map(([stage, label], i) => {
          const state = i < current ? "done" : i === current ? "active" : "waiting";
          return (
            <li key={stage} aria-current={state === "active" ? "step" : undefined} className="relative flex gap-4 pb-7 last:pb-0">
              {i < STAGES.length - 1 && <span aria-hidden className={`absolute top-7 bottom-0 left-[0.84rem] w-0.5 ${state === "done" ? "bg-accent" : "bg-line"}`} />}
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${state === "waiting" ? "border-line" : "border-accent"} ${state === "done" ? "bg-accent text-white" : "bg-card"}`}>
                {state === "done" && <svg viewBox="0 0 16 16" className="size-4"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                {state === "active" && <motion.span className="size-2.5 rounded-full bg-accent" animate={{ opacity: [1, 0.35, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />}
              </span>
              <div>
                <p className={state === "waiting" ? "text-soft" : "font-semibold"}>{label}</p>
                {stage === "querying" && search.queriesTotal > 0 && (
                  <p className="text-base text-soft">{search.queriesDone} of {plural(search.queriesTotal, "query", "queries")} answered</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status">{STAGES[current]?.[1] ?? "Finishing"}</p>
      <p className="mt-8 text-base text-soft">{seconds} seconds so far</p>
      {offline && <p role="alert" className="mt-4 rounded-lg bg-mixed-wash px-4 py-3 text-mixed">We lost contact with the server. Still trying.</p>}
    </section>
  );
}
