"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/pipeline/classify";
import type { Finding } from "@/lib/pipeline/report";
import { api, messageOf } from "./api";
import { CATEGORY, engagementText, formatDate, formatDateTime, MATCH, PLATFORM, plural, SIGNAL } from "./format";

type Filters = { platform: string; category: string; signal: string; match: string; age: string };
const NONE: Filters = { platform: "", category: "", signal: "", match: "", age: "" };
const PAGE = 20;
type QueryRef = { seq: number; keywords: string[] };

export function FindingsExplorer({ reportId, findings, queries, sellerName }: { reportId: string; findings: Finding[]; queries: QueryRef[]; sellerName: string }) {
  const [filters, setFilters] = useState(NONE);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Finding | null>(null);
  const [now] = useState(() => Date.now());
  const dialog = useRef<HTMLDialogElement>(null);

  const shown = useMemo(() => findings.filter((f) =>
    (!filters.platform || f.platform === filters.platform) &&
    (!filters.category || f.categories.some((c) => c.category === filters.category)) &&
    (!filters.signal || f.signal === filters.signal) &&
    (!filters.match || f.match.status === filters.match) &&
    (!filters.age || (f.publishedAt !== null && now - Date.parse(f.publishedAt) <= Number(filters.age) * 86_400_000)),
  ), [findings, filters, now]);

  // Only offer choices that this report's data can answer.
  const present = <K extends string>(keys: readonly K[], test: (f: Finding, k: K) => boolean) => keys.filter((k) => findings.some((f) => test(f, k)));
  const selects: { key: keyof Filters; label: string; options: [string, string][] }[] = [
    { key: "signal", label: "What it says", options: present(["problem", "positive", "mixed", "neutral"] as const, (f, k) => f.signal === k).map((k) => [k, SIGNAL[k].label]) },
    { key: "category", label: "Topic", options: present(CATEGORIES, (f, k) => f.categories.some((c) => c.category === k)).map((k) => [k, CATEGORY[k]]) },
    { key: "match", label: "Match", options: present(["confirmed", "likely", "possible", "uncertain"] as const, (f, k) => f.match.status === k).map((k) => [k, MATCH[k].label]) },
    { key: "platform", label: "Source", options: present(["x", "reddit"] as const, (f, k) => f.platform === k).map((k) => [k, PLATFORM[k]]) },
    { key: "age", label: "Date", options: [["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "Last 12 months"]] },
  ];
  const active = Object.values(filters).some(Boolean);

  return (
    <section aria-labelledby="findings" className="mt-14">
      <h2 id="findings" className="text-3xl">The posts</h2>
      <p className="mt-2 max-w-[70ch] text-soft">Ordered by how sure the match is, whether the post describes an experience, and how recent it is. Problems and good experiences are ranked alike.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5" role="group" aria-label="Filter posts" data-tour="filters">
        {selects.map((s) => (
          <label key={s.key} className="text-base font-semibold">{s.label}
            <select className="field mt-1 min-h-11 font-normal" value={filters[s.key]} onChange={(e) => { setFilters({ ...filters, [s.key]: e.target.value }); setLimit(PAGE); }}>
              <option value="">All</option>
              {s.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-4 flex min-h-8 flex-wrap items-center gap-x-4 text-base text-soft">
        <span role="status">{active ? `Showing ${shown.length} of ${plural(findings.length, "post")}` : plural(findings.length, "post")}</span>
        {active && <button className="link" onClick={() => setFilters(NONE)}>Clear filters</button>}
      </p>
      <ul className="mt-3 space-y-4">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.slice(0, limit).map((f, i) => (
            <motion.li key={f.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-tour={i === 0 ? "finding" : undefined}>
              <FindingCard finding={f} onOpen={() => { setOpen(f); dialog.current?.showModal(); }} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {shown.length === 0 && <p className="rounded-xl border border-line bg-card p-6">No posts fit these filters.</p>}
      {shown.length > limit && <button className="btn-quiet mt-6" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</button>}

      <dialog ref={dialog} aria-labelledby="finding-title" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto max-h-[90dvh] w-[min(46rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-card p-0 text-ink">
        {open && <FindingDetail key={open.id} reportId={reportId} finding={open} queries={queries} sellerName={sellerName} onClose={() => dialog.current?.close()} />}
      </dialog>
    </section>
  );
}

function MatchMeter({ status }: { status: Finding["match"]["status"] }) {
  const { label, level } = MATCH[status];
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      <span aria-hidden className="flex gap-0.5">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-3.5 w-1.5 rounded-sm ${n <= level ? "bg-accent" : "bg-line"}`} />)}</span>
      {label}
    </span>
  );
}
const SignalTag = ({ signal }: { signal: Finding["signal"] }) => <span className={`rounded px-2 py-0.5 font-semibold ${SIGNAL[signal].className}`}>{SIGNAL[signal].label}</span>;

function SourceLink({ finding: f, className }: { finding: Finding; className: string }) {
  if (!f.url) return <span className="text-soft">Link not provided</span>;
  return <a href={f.url} target="_blank" rel="noopener noreferrer nofollow ugc" className={className}>Open on {PLATFORM[f.platform]}<span className="sr-only"> (opens in a new tab)</span></a>;
}

function FindingCard({ finding: f, onOpen }: { finding: Finding; onOpen: () => void }) {
  return (
    <article className="rounded-xl border border-line bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base">
        <SignalTag signal={f.signal} />
        <MatchMeter status={f.match.status} />
        <span className="text-soft sm:ml-auto">{PLATFORM[f.platform]}{f.community && `, ${f.community}`}, <time dateTime={f.publishedAt ?? undefined}>{formatDate(f.publishedAt)}</time></span>
      </div>
      <h3 className="mt-4 font-sans text-lg font-semibold tracking-normal">{f.summary}</h3>
      <blockquote className="mt-2 border-l-3 border-line pl-4 break-words whitespace-pre-line text-ink/90">{f.excerpt}</blockquote>
      {f.match.needsReview && <p className="mt-3 text-base text-mixed">{f.match.reasons.at(-1)}.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-base">
        <button className="link py-1" onClick={onOpen}>Details<span className="sr-only"> of this post</span></button>
        <SourceLink finding={f} className="link py-1" />
        {f.duplicates.length > 0 && <span className="text-soft">{plural(f.duplicates.length, "repost or copy", "reposts or copies")} grouped here</span>}
      </div>
    </article>
  );
}

function FindingDetail({ reportId, finding: f, queries, sellerName, onClose }: { reportId: string; finding: Finding; queries: QueryRef[]; sellerName: string; onClose: () => void }) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(verdict: string) {
    setBusy(true);
    try {
      await api("/api/v1/feedback/identity-match", { method: "POST", body: { reportId, findingId: f.id, verdict } });
      setFeedback("Thank you. Your answer is recorded and helps us improve the matching rules. It does not change this report.");
    } catch (e) {
      setFeedback(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const evidence = f.categories.filter((c) => c.evidence);
  const rows: [string, React.ReactNode][] = [
    ["Source", `${PLATFORM[f.platform]}${f.community ? `, ${f.community}` : ""}`],
    ["Published", formatDateTime(f.publishedAt)],
    ["Engagement", engagementText(f.engagement) || "Not provided"],
    ["Topics", f.categories.map((c) => CATEGORY[c.category]).join(", ")],
    ["Words behind the topic", evidence.length ? evidence.map((c) => `“${c.evidence}”`).join(", ") : f.readBy === "chutes" ? "None. The model found no purchase experience." : "None. No rule matched."],
    ["Tone read by", f.readBy === "chutes" ? "An AI model on Bittensor subnet 64 (Chutes)" : "Fixed word rules"],
    ["Found by searching", f.querySeqs.map((seq) => queries.find((q) => q.seq === seq)?.keywords.map((k) => `“${k}”`).join(" + ")).filter(Boolean).join("; ")],
  ];
  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="finding-title" className="text-2xl">{f.summary}</h2>
        <button className="btn-quiet shrink-0" onClick={onClose} autoFocus>Close</button>
      </div>
      <blockquote className="mt-5 border-l-3 border-line pl-4 break-words whitespace-pre-line">{f.excerpt}</blockquote>
      {f.excerptTruncated && <p className="mt-2 text-base text-soft">Shortened. Open the original for the full text.</p>}
      {f.note && <p className="mt-3 text-base text-soft">{f.note}</p>}

      <h3 className="mt-7 text-lg">Is this about {sellerName}?</h3>
      <p className="mt-2"><MatchMeter status={f.match.status} /></p>
      <p className="mt-1 text-base text-soft">{MATCH[f.match.status].meaning}</p>
      <ul className="mt-2 list-disc pl-5 text-base">{f.match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>

      <dl className="mt-7 divide-y divide-line border-y border-line text-base">
        {rows.map(([k, v]) => <div key={k} className="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]"><dt className="text-soft">{k}</dt><dd className="break-words">{v}</dd></div>)}
        {f.duplicates.length > 0 && (
          <div className="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]"><dt className="text-soft">Reposts and copies</dt><dd>
            <ul>{f.duplicates.map((d, i) => <li key={i}>{d.url ? <a className="link" href={d.url} target="_blank" rel="noopener noreferrer nofollow ugc">{formatDate(d.publishedAt)}</a> : formatDate(d.publishedAt)}</li>)}</ul>
          </dd></div>
        )}
      </dl>
      <p className="mt-5 text-base text-soft">This is one person&apos;s public statement. It has not been checked.</p>
      <div className="mt-5"><SourceLink finding={f} className="btn-primary" /></div>

      <div className="mt-7 border-t border-line pt-5">
        {feedback ? <p role="status">{feedback}</p> : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="w-full font-semibold">Did we get this wrong?</p>
            <button className="btn-quiet" disabled={busy} onClick={() => send("different_seller")}>It&apos;s a different seller</button>
            <button className="btn-quiet" disabled={busy} onClick={() => send("misread")}>The post was misread</button>
          </div>
        )}
      </div>
    </div>
  );
}
