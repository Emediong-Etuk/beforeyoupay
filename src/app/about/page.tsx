import type { Metadata } from "next";
import { formatDateTime, plural } from "@/components/format";
import { env } from "@/lib/env";
import { getMetrics } from "@/lib/reports";

export const metadata: Metadata = { title: "Technology" };
const percent = (n: number | null) => (n === null ? "No data yet" : `${Math.round(n * 100)}%`);
const secs = (n: number | null) => (n === null ? "No data yet" : `${n.toFixed(1)} s`);

export default async function About() {
  const m = await getMetrics();
  const rows: [string, string][] = [
    ["Searches", `${m.searches} (${m.completed} completed, ${m.failed} failed)`],
    ["Time to a report, median", secs(m.medianReportSeconds)],
    ["Time to a report, 95th percentile", secs(m.p95ReportSeconds)],
    ["Requests sent to SN13", m.sn13Requests.toLocaleString("en-GB")],
    ["SN13 requests that succeeded", percent(m.sn13SuccessRate)],
    ["SN13 response time, median", secs(m.medianQuerySeconds)],
    ["Queries answered from cache", percent(m.cacheHitRate)],
    ["Findings with an original link", percent(m.findingsWithLink)],
    ["Estimated data cost per report", m.estimatedUsdPerReport === null ? "No data yet" : `$${m.estimatedUsdPerReport.toFixed(3)} at $${env().SN13_USD_PER_1K_RECORDS} per 1,000 records`],
    ["Findings users marked as wrong", String(m.mismatchReports)],
    ["Tone reading on subnet 64", !m.toneConfigured ? "Not connected yet. Word rules are used" : m.tonePostsRead > 0 ? "Connected" : "Key added, but no successful request yet. Word rules are used"],
    ...(m.toneRequests > 0
      ? ([["Requests sent to subnet 64", m.toneRequests.toLocaleString("en-GB")], ["Subnet 64 requests that succeeded", percent(m.toneSuccessRate)], ["Posts read on subnet 64", m.tonePostsRead.toLocaleString("en-GB")], ["Subnet 64 response time, median", secs(m.medianToneSeconds)]] as [string, string][])
      : []),
    ["Last successful SN13 request", m.lastSuccessAt ? formatDateTime(m.lastSuccessAt) : "None yet"],
  ];
  return (
    <article className="prose-page">
      <h1>Where the posts come from</h1>
      <p>Bittensor is a network of independent computers that are paid in its token for doing useful work. It is divided into subnets, each with its own job. The job of subnet 13, called Data Universe, is collecting public social-media posts. The job of subnet 64, called Chutes, is running AI models.</p>
      <p>On subnet 13, people known as miners compete to return matching posts quickly. Others, known as validators, check samples against the live source, and miners who return bad data earn less. Macrocosmos runs the subnet and the API that this app uses.</p>

      <h2>What happens when you search</h2>
      <ol>
        <li>Our server sends your search to the Macrocosmos API for subnet 13.</li>
        <li>Miners return matching posts from X and Reddit.</li>
        <li>Our server decides which posts are about this seller, with fixed rules.</li>
        {m.toneConfigured && <li>An AI model on subnet 64 reads whether each post describes a good or bad experience. Our server accepts that only with a quote that is really in the post.</li>}
        <li>Our server groups copies and stores the report.</li>
      </ol>
      <p>Subnet 13 is the only source of posts. If it fails, we show the failure. We never fill the gap with other data. {m.toneConfigured ? "If subnet 64 fails, fixed word rules sort the posts instead, and the report says so." : "Subnet 64 is built in but not connected on this site yet, so fixed word rules sort the posts."}</p>

      <h2>What is decentralised, and what isn&apos;t</h2>
      <p>Collecting and checking posts is the work of many independent miners and validators. On subnet 64, independent miners supply the computers that run the models. The Macrocosmos and Chutes APIs in front of them are each run by one company. So is this app, with its database, matching rules and reports.</p>
      <p>A search is an API request. It does not write to a blockchain, so there is no transaction, block number or wallet involved. Each report has a SHA-256 hash that shows whether the report has changed. The hash says nothing about whether a post is true, and subnet 13 does not sign or endorse reports.</p>

      <section data-tour="metrics" aria-labelledby="metrics">
        <h2 id="metrics">How this deployment is doing</h2>
        <p>Measured from our own request log over the last {plural(m.days, "day")}. Our target is a first report in under two minutes.</p>
        <table className="mt-4 w-full text-left text-base">
          <tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-line"><th scope="row" className="py-2 pr-4 font-normal text-soft">{k}</th><td className="py-2 text-right font-medium">{v}</td></tr>)}</tbody>
        </table>
      </section>

      <h2>Read more</h2>
      <ul>
        <li><a href="https://bittensor.ai/subnets/13">Subnet 13 on bittensor.ai</a></li>
        <li><a href="https://datauniverse.macrocosmos.ai/docs/subnet">Data Universe documentation</a></li>
        <li><a href="https://github.com/macrocosm-os/data-universe">Data Universe source code</a></li>
        <li><a href="https://github.com/Emediong-Etuk/beforeyoupay">BeforeYouPay source code</a></li>
      </ul>
    </article>
  );
}
