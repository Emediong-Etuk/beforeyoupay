import type { Metadata } from "next";
import { MATCH } from "@/components/format";
import { env } from "@/lib/env";
import { LOGIC_VERSION } from "@/lib/pipeline/version";

export const metadata: Metadata = { title: "How it works" };

export default function Methodology() {
  const e = env();
  const ai = Boolean(e.CHUTES_API_KEY);
  return (
    <article className="prose-page">
      <h1>How a report is made</h1>
      <p>Fixed rules, which you can read in the source code, decide what to search for, which posts are about the seller and what is counted. {ai ? "An AI model does one job: reading whether a post describes a good or a bad experience." : "No AI model is connected on this site at the moment."} Nothing judges the seller. Each report records the version of the rules it used, currently {LOGIC_VERSION}.</p>

      <h2>Finding posts</h2>
      <p>We send up to {e.SN13_MAX_QUERIES} queries to subnet 13 of the Bittensor network, which collects public posts from X and Reddit. Most ask for up to {e.SN13_RECORDS_PER_QUERY} posts, and two ask for up to {e.SN13_WIDE_RECORDS}. Some look for any mention of the name, username or website. Others pair the name with a word such as “refund” or “recommend”.</p>
      <p>For every query with a problem word, there is one with a positive word. Searching only for complaints would make any seller look bad.</p>

      <h2>Deciding which posts are about this seller</h2>
      <ul>
        {Object.values(MATCH).map((m) => <li key={m.label}><strong>{m.label}.</strong> {m.meaning}</li>)}
      </ul>
      <p>Posts that don&apos;t contain the name, username or website are left out, and the report says how many. A similar name is never treated as the same seller. If a post mentions a look-alike account, or the name seems to be part of a longer one, the match is lowered and marked for you to check.</p>

      <h2>Sorting posts by topic</h2>
      {ai && <>
        <p>An open AI model, run by Chutes on Bittensor subnet 64, reads each post and says whether it reports a problem, a good experience, both or neither. The model only proposes. We accept “problem” or “good experience” only when it also quotes words that are really in the post, and the details of each post show that quote. The model never sees other people&apos;s usernames, never decides whether a post is about the seller, and never writes text that you read.</p>
        <p>In our test on 71 real posts it found 6 of 7 complaints, and every post it called a complaint was one. It can still be wrong. If it does not answer, the word patterns below are used, and the report says so.</p>
      </>}
      <p>{ai ? "As a backup, word" : "Word"} patterns decide whether a post describes a problem with delivery, a refund or payment, product quality, or a suspicious account, or describes a good purchase. The details of each post show the words that triggered the topic.</p>
      <p>Adverts, questions, hypothetical statements and the seller&apos;s own posts stay neutral. So does anything unclear. The patterns are written for English. Posts in other languages appear, but mostly as “Other or unclear”. Sarcasm and slang are sometimes misread.</p>

      <h2>Grouping copies</h2>
      <p>Reposts and near-identical posts are shown once, with links to the copies. Counts are counts of posts. They are not counts of people, buyers or incidents. Counts by type and topic leave out posts that may be about someone else.</p>

      <h2 id="limits">What to keep in mind</h2>
      <ul>
        <li><strong>A post is not proof.</strong> People make mistakes, leave out context, and sometimes post in bad faith. Sellers can also plant praise.</li>
        <li><strong>Silence is not safety.</strong> Most purchases are never mentioned in public, and a new account has no history.</li>
        <li><strong>Coverage is partial.</strong> We search X and Reddit only. Facebook, Instagram, WhatsApp and TikTok are not covered. Subnet 13 returns a sample, not every matching post, and sometimes gives no answer for sellers who are rarely mentioned. A report says when queries failed.</li>
        <li><strong>Posts age.</strong> Check the dates. An old complaint may have been settled, and a once-good seller can change.</li>
        <li><strong>Answers can be up to {e.CACHE_TTL_HOURS} hours old.</strong> We reuse recent responses to limit cost. The report says when that happened.</li>
      </ul>

      <h2>If a report is wrong about you</h2>
      <p>Open the post&apos;s details and choose “It&apos;s a different seller” or “The post was misread”. We record each answer and use it to correct the rules. It does not change reports that already exist, which are deleted after {e.RETENTION_DAYS} days. We can&apos;t remove posts from X or Reddit. Ask the platform, or the person who wrote the post.</p>
    </article>
  );
}
