import type { Metadata } from "next";
import { DeleteMyData } from "@/components/delete-my-data";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Privacy and terms" };

export default function Privacy() {
  const e = env();
  const ai = Boolean(e.CHUTES_API_KEY);
  return (
    <article className="prose-page">
      <h1>Privacy and terms</h1>
      <h2>What we keep about you</h2>
      <ul>
        <li>One cookie with a random code. It links your searches, reports and watchlist to this browser. We store only a hash of it, and ask for no name, email or wallet.</li>
        <li>What you search for, and the reports made from it. They are deleted after {e.RETENTION_DAYS} days.</li>
        <li>Your watchlist, until you remove a seller or delete your data.</li>
        <li>A hash of your IP address, kept for up to two days to limit abuse.</li>
      </ul>
      <p>We use no advertising or tracking. Seller names and details you enter are sent to the Macrocosmos API for Bittensor subnet 13, which needs them to run the search. {ai && "To read the tone of posts, we send the seller’s name and shortened public posts, with other people’s usernames, email addresses and phone numbers removed, to Chutes, which runs AI models on Bittensor subnet 64. "}We send nothing else about you.</p>

      <h2>What we keep about people who post</h2>
      <p>We store a short excerpt, the date, the link and the engagement counts of each public post we show. We don&apos;t store usernames, display names, profile pictures or biographies. A keyed hash of the username lets us count separate accounts. Links are rewritten so that they open the post without naming its author. Phone numbers, long account numbers, email addresses and other people&apos;s usernames are removed from excerpts.</p>

      <h2>Delete your data</h2>
      <p>This removes every search, report, watchlist entry and piece of feedback linked to this browser, straight away.</p>
      <DeleteMyData />

      <h2>Terms of use</h2>
      <ul>
        <li>Reports show what other people posted. We have not checked those posts and don&apos;t vouch for them.</li>
        <li>A report is not legal, financial or credit advice. Don&apos;t use one to decide on someone&apos;s job, housing, credit or insurance.</li>
        <li>Don&apos;t use this service to harass anyone or to build a list of supposed offenders.</li>
        <li>Don&apos;t present a report as proof of wrongdoing.</li>
        <li>The service comes as it is, with no promise that it is complete, correct or available.</li>
      </ul>
    </article>
  );
}
