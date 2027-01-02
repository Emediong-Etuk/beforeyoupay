import Link from "next/link";
import { CATEGORIES } from "@/lib/pipeline/classify";
import type { ReportPayload } from "@/lib/pipeline/report";
import { FindingsExplorer } from "./findings-explorer";
import { CATEGORY, formatDate, formatDateTime, PLATFORM, plural } from "./format";
import { IntegrityCheck } from "./integrity-check";
import { ReportActions } from "./report-actions";

const INTENT = { broad: "Any mention", problem: "Problem term", positive: "Positive term", neutral: "Neutral term" } as const;

/** Losing more queries of one kind tilts the counts, so the reader is told which way. */
function unevenFailures(queries: ReportPayload["queries"]): string {
  const failed = (intent: string) => queries.filter((q) => q.intent === intent && q.status === "error").length;
  const [problem, positive] = [failed("problem"), failed("positive")];
  if (problem === positive) return "";
  return problem > positive
    ? " More of the searches for problems failed than of those for good experiences, so problems may be undercounted."
    : " More of the searches for good experiences failed than of those for problems, so good experiences may be undercounted.";
}

function toneNote(tone: ReportPayload["tone"]): string {
  if (!tone) return "Fixed word rules sort them and miss many complaints, so read the neutral posts too.";
  if (tone.postsRead === 0) return "The AI model that reads tone did not answer, so fixed word rules sorted them. Those miss many complaints, so read the neutral posts too.";
  const rest = tone.postsSent - tone.postsRead;
  return `An AI model on Bittensor subnet 64 sorted them${rest > 0 ? `, except ${rest} that it gave no usable answer for. Word rules sorted those` : ""}. It can be wrong, so read the posts themselves.`;
}

export function ReportView({ report, sha256, shared, isOwner, saved }: { report: ReportPayload; sha256: string; shared: boolean; isOwner: boolean; saved: boolean }) {
  const { seller, summary, processing, queries } = report;
  const identifiers = [
    ["Username", seller.handle && `@${seller.handle}`], ["Website", seller.domain], ["Location", seller.location], ["Sells", seller.context],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  const sources = (["x", "reddit"] as const).map((p) => {
    const mine = queries.filter((q) => q.source === p);
    return { name: PLATFORM[p], failed: mine.filter((q) => q.status === "error").length, total: mine.length };
  });
  const answered = sources.filter((s) => s.failed < s.total).map((s) => s.name);
  const review = summary.byMatch.possible + summary.byMatch.uncertain;
  const cached = queries.filter((q) => q.cacheHit).length;
  const searchAgain = `/search?${new URLSearchParams(Object.entries({
    name: seller.name, handle: seller.handle ?? "", website: seller.profileUrl ?? seller.domain ?? "", location: seller.location ?? "", context: seller.context ?? "",
  }).filter(([, v]) => v))}`;

  return (
    <article>
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-3xl">
          <h1 className="text-4xl break-words sm:text-5xl">Posts about {seller.name}</h1>
          {identifiers.length > 0 && (
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
              {identifiers.map(([k, v]) => <div key={k} className="flex gap-1.5"><dt className="text-soft">{k}:</dt><dd className="font-medium break-all">{v}</dd></div>)}
            </dl>
          )}
          <p className="mt-3 text-base text-soft">
            Searched {answered.join(" and ")} for {formatDate(report.window.from)} to {formatDate(report.window.to)}. Report made {formatDateTime(report.generatedAt)}.
          </p>
        </div>
        {isOwner && <ReportActions reportId={report.reportId} shared={shared} saved={saved} />}
      </header>

      {(report.provider.testData || report.tone?.provider.testData) && <p className="mt-6 rounded-lg bg-mixed-wash px-4 py-3 font-medium text-mixed">Test data. These posts are invented and did not come from SN13.</p>}
      {report.partial && (
        <p className="mt-6 rounded-lg bg-mixed-wash px-4 py-3 text-mixed">
          <strong>This report is incomplete.</strong> {processing.queriesFailed} of {queries.length} queries to SN13 failed
          ({sources.filter((s) => s.failed > 0).map((s) => `${s.name}: ${s.failed} of ${s.total}`).join(", ")}), so some posts may be missing.{unevenFailures(queries)}
        </p>
      )}

      {summary.findings === 0 ? (
        <section className="mt-12 max-w-2xl rounded-2xl border border-line bg-card p-7">
          <h2 className="text-2xl">We found no posts about this seller</h2>
          <p className="mt-3">SN13 returned {plural(processing.uniqueRecords, "post")} for this search{processing.unrelatedExcluded > 0 && ", and none of them mentioned this seller"}. That does not mean the seller is safe. New and small sellers often have no public posts at all.</p>
          <p className="mt-3">Try the exact username or website, or a different spelling. If you can, pay in a way that lets you dispute the charge.</p>
          <Link className="btn-primary mt-6" href={searchAgain}>Change the search</Link>
        </section>
      ) : (
        <>
          <section aria-labelledby="overview" className="mt-10 grid gap-8 rounded-2xl border border-line bg-card p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr]" data-tour="overview">
            <div>
              <h2 id="overview" className="text-2xl">What the posts say</h2>
              {review === summary.findings ? (
                <p className="mt-5 max-w-[50ch]">No post clearly names this seller, so there is nothing to count. The posts below use a similar or common name.</p>
              ) : <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                {([["Reported problems", summary.bySignal.problem, "text-problem"], ["Good experiences", summary.bySignal.positive, "text-positive"], ["Mixed", summary.bySignal.mixed, "text-mixed"], ["Neutral", summary.bySignal.neutral, "text-soft"]] as const).map(([label, n, color]) => (
                  <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-base leading-snug text-soft">{label}</dt><dd className={`font-display text-4xl font-semibold tabular-nums ${color}`}>{n}</dd></div>
                ))}
              </dl>}
              <p className="mt-6 text-base text-soft">
                These are counts of posts, not of people or proven events. {toneNote(report.tone)}
              </p>
              <p className="mt-3 text-base text-soft">
                {plural(summary.findings, "post")} from {plural(summary.distinctAuthors, "known account")}
                {summary.unknownAuthors > 0 && ` and ${plural(summary.unknownAuthors, "post")} with no account given`}
                {processing.duplicatesGrouped > 0 && `, after grouping ${plural(processing.duplicatesGrouped, "repost or copy", "reposts and copies")}`}.
                {summary.oldest && ` The oldest is from ${formatDate(summary.oldest)}, the newest from ${formatDate(summary.newest)}, and ${summary.last90Days} ${summary.last90Days === 1 ? "is" : "are"} from the last 90 days.`}
                {summary.bySignal.problem > 1 && summary.problemAuthors > 0 && ` The ${summary.bySignal.problem} problem posts come from ${plural(summary.problemAuthors, "account")}.`}
                {review > 0 && review < summary.findings && ` The counts by type and topic leave out ${plural(review, "post")} that may be about someone else.`}
              </p>
            </div>
            <div className="lg:border-l lg:border-line lg:pl-8">
              <h3 className="text-lg">By topic</h3>
              <table className="mt-3 w-full text-left">
                <thead className="sr-only"><tr><th>Topic</th><th>Posts</th></tr></thead>
                <tbody>
                  {CATEGORIES.map((c) => (
                    <tr key={c} className="border-b border-line last:border-0"><th scope="row" className="py-1.5 font-normal">{CATEGORY[c]}</th><td className="py-1.5 text-right font-semibold tabular-nums">{summary.byCategory[c]}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-base text-soft">A post can count under more than one topic.</p>
            </div>
          </section>

          {review > 0 && (
            <p className="mt-6 rounded-lg border border-edge px-4 py-3" data-tour="ambiguous">
              <strong>{review === summary.findings ? "All" : review} of {plural(summary.findings, "post")} may be about someone else.</strong>{" "}
              The name is common or similar, or nothing near it is about shopping. {seller.handle || seller.domain ? "Check each one before relying on it." : <>Adding the seller&apos;s username or website makes matches surer. <Link className="link" href={searchAgain}>Add details</Link></>}
            </p>
          )}

          <FindingsExplorer reportId={report.reportId} findings={report.findings} queries={queries.map((q) => ({ seq: q.seq, keywords: q.keywords }))} sellerName={seller.name} />
        </>
      )}

      <section aria-labelledby="verify" className="mt-16 border-t border-line pt-10" data-tour="manifest">
        <h2 id="verify" className="text-2xl">How this report was made</h2>
        <p className="mt-3 max-w-[70ch] text-soft">
          {plural(queries.length, "query", "queries")} to Bittensor subnet 13 returned {plural(processing.recordsReturned, "row")}. After merging, that was {plural(processing.uniqueRecords, "post")}. Left out because they did not mention the seller: {processing.unrelatedExcluded}.
          {cached > 0 && ` ${cached === queries.length ? "All" : cached} of the answers came from our short-term cache of earlier SN13 responses.`}
        </p>
        {report.tone && (
          <p className="mt-3 max-w-[70ch] text-soft" data-testid="tone">
            To read tone, {plural(report.tone.postsSent, "shortened post")} went to {report.tone.requests.find((r) => r.model)?.model ?? "an AI model"} on Chutes, Bittensor subnet 64, in {plural(report.tone.requests.length, "request")}
            {report.tone.requests.some((r) => r.status === "error") && `, of which ${report.tone.requests.filter((r) => r.status === "error").length} failed`}. {plural(report.tone.postsRead, "answer")} {report.tone.postsRead === 1 ? "was" : "were"} accepted. An answer that calls a post good or bad is accepted only if it quotes words that are in the post.
          </p>
        )}
        <details className="mt-5">
          <summary className="w-fit font-semibold text-accent">Show every query</summary>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Queries sent to SN13">
            <table className="w-full min-w-[44rem] text-left text-base">
              <thead><tr className="border-b border-edge">{["Source", "Purpose", "Keywords", "Result", "Time", "Sent"].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {queries.map((q) => (
                  <tr key={q.seq} className="border-b border-line align-top">
                    <td className="py-2 pr-4">{PLATFORM[q.source]}</td>
                    <td className="py-2 pr-4">{INTENT[q.intent]}</td>
                    <td className="py-2 pr-4">{q.keywords.map((k) => `“${k}”`).join(q.keywordMode === "all" ? " and " : " or ")}</td>
                    <td className="py-2 pr-4">{q.status === "success" ? plural(q.returned, "row") : <span className="font-medium text-problem">Failed ({q.errorCode?.replace(/_/g, " ")})</span>}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">{q.cacheHit ? "From cache" : `${(q.latencyMs / 1000).toFixed(1)} s`}</td>
                    <td className="py-2 whitespace-nowrap">{formatDateTime(q.requestedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <IntegrityCheck reportId={report.reportId} sha256={sha256} logicVersion={report.logicVersion} />
      </section>
    </article>
  );
}
