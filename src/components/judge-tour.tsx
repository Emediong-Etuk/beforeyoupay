"use client";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Step = { path: string; target: string | null; title: string; body: string };
const KEY = "byp-tour";
const EVENT = "byp-tour-start";

function buildSteps(reportId: string | null): Step[] {
  const report = `/reports/${reportId}`;
  return [
    { path: "/", target: "landing-search", title: "One question, before paying", body: "Complaints about online sellers are scattered across platforms. A buyer types a name here and gets one report. No account or wallet is needed." },
    { path: "/search", target: "search-form", title: "Names are shared", body: "Only the name is required. A username or website lets the app confirm that a post is about this exact seller." },
    ...(reportId
      ? [
          { path: report, target: "overview", title: "Counts, not a score", body: "This is a real report from a live SN13 search. It counts posts, good and bad, and never rates the seller." },
          { path: report, target: "finding", title: "Each post is traceable", body: "You see the excerpt, its date, how sure the match is and why, and a link to the original." },
          { path: report, target: "manifest", title: "Check it yourself", body: "Every query sent to SN13 is listed. The hash shows that the report is unchanged. It is not a blockchain transaction, and we say so." },
        ]
      : [
          { path: "/methodology", target: null, title: "How evidence is handled", body: "Queries are balanced between problems and good experiences. Matching and topics use readable rules, explained on this page." },
        ]),
    { path: "/about", target: "metrics", title: "What SN13 does here", body: "Bittensor subnet 13 supplies every post. These figures come from this deployment's own request log." },
    { path: "/search", target: "search-form", title: "Your turn", body: "Search for a real seller. You will see each stage as the server reaches it, and an honest message if SN13 returns nothing or fails." },
  ];
}

export function TourButton() {
  return <button className="link" onClick={() => window.dispatchEvent(new Event(EVENT))}>Judge tour</button>;
}

export function JudgeTour({ showcaseReportId }: { showcaseReportId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const steps = useMemo(() => buildSteps(showcaseReportId), [showcaseReportId]);
  const [index, setIndex] = useState<number | null>(null);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const step = index === null ? undefined : steps[index];
  const arrived = useRef(false);

  const go = useCallback((next: number | null) => {
    const target = next === null ? undefined : steps[next];
    setBox(null);
    arrived.current = false;
    setIndex(target ? next : null);
    try {
      if (target) sessionStorage.setItem(KEY, String(next));
      else sessionStorage.removeItem(KEY);
    } catch { /* Storage can be blocked. The tour then ends on reload. */ }
    if (target && target.path !== window.location.pathname) router.push(target.path);
  }, [router, steps]);

  useEffect(() => {
    const start = () => go(0);
    window.addEventListener(EVENT, start);
    const timer = setTimeout(() => {
      if (new URLSearchParams(window.location.search).has("tour")) return go(0);
      try {
        const saved = sessionStorage.getItem(KEY);
        // Resume after a reload, but never pull someone away from a page they opened themselves.
        if (saved !== null) go(steps[Number(saved)]?.path === window.location.pathname ? Number(saved) : null);
      } catch { /* No saved step. */ }
    });
    return () => { window.removeEventListener(EVENT, start); clearTimeout(timer); };
  }, [go, steps]);

  // The tour ends when the visitor goes somewhere else, such as to their own search.
  useEffect(() => {
    if (!step) return;
    if (step.path === pathname) { arrived.current = true; return; }
    if (!arrived.current) return;
    const timer = setTimeout(() => go(null));
    return () => clearTimeout(timer);
  }, [step, pathname, go]);

  useEffect(() => {
    if (!step?.target || step.path !== pathname) return;
    let scrolled = false;
    const measure = () => {
      const element = document.querySelector(`[data-tour="${step.target}"]`);
      if (!element) return;
      if (!scrolled) {
        scrolled = true;
        element.scrollIntoView({ block: "start" });
      }
      const r = element.getBoundingClientRect();
      setBox({ top: r.top + window.scrollY - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 });
    };
    measure();
    const timer = setInterval(measure, 300);
    return () => clearInterval(timer);
  }, [step, pathname]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") go(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go]);

  return (
    <AnimatePresence>
      {step && box && step.path === pathname && (
        <motion.div key="ring" aria-hidden className="pointer-events-none absolute z-30 rounded-2xl ring-3 ring-accent" initial={{ opacity: 0, ...box }} animate={{ opacity: 1, ...box }} exit={{ opacity: 0 }} />
      )}
      {step && index !== null && (
        <motion.aside key="card" aria-label="Judge tour" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
          className="fixed inset-x-4 bottom-4 z-40 rounded-2xl bg-ink p-5 text-white shadow-2xl sm:right-6 sm:left-auto sm:w-96">
          <div aria-live="polite">
            <p className="text-base text-white/75">{index + 1} of {steps.length}</p>
            <h2 className="mt-1 text-xl">{step.title}</h2>
            <p className="mt-2 text-base">{step.body}</p>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <button className="min-h-11 rounded-lg bg-white px-5 font-semibold text-ink hover:bg-accent-wash focus-visible:outline-white" onClick={() => go(index + 1)}>{index === steps.length - 1 ? "Finish" : "Next"}</button>
            {index > 0 && <button className="min-h-11 rounded-lg px-3 font-semibold hover:bg-white/10 focus-visible:outline-white" onClick={() => go(index - 1)}>Back</button>}
            {index < steps.length - 1 && <button className="ml-auto min-h-11 rounded-lg px-3 font-semibold hover:bg-white/10 focus-visible:outline-white" onClick={() => go(null)}>Skip tour</button>}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
