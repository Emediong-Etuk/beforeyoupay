import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { formatDate, plural } from "@/components/format";
import { listReports } from "@/lib/reports";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Search for a seller" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const get = (key: string) => (typeof params[key] === "string" ? params[key].slice(0, 300) : "");
  const userId = await currentUser();
  const reports = userId ? await listReports(userId) : [];
  return (
    <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
      <section>
        <h1 className="text-4xl sm:text-5xl">Who are you about to pay?</h1>
        <p className="mt-4 max-w-[58ch] text-soft">Only the name is required. A username or website makes the biggest difference, because several sellers can share one name.</p>
        <SearchForm initial={{ name: get("name"), handle: get("handle"), website: get("website"), location: get("location"), context: get("context") }} />
      </section>
      <aside className="space-y-10 lg:border-l lg:border-line lg:pl-10">
        <div>
          <h2 className="text-xl">Before you search</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-soft">
            <li>We search public posts on X and Reddit. Posts about a different seller with a similar name may appear, and we mark them.</li>
            <li>We look for good experiences as well as problems.</li>
            <li>A search usually takes a minute or two.</li>
          </ul>
        </div>
        {reports.length > 0 && (
          <div>
            <h2 className="text-xl">Your recent reports</h2>
            <ul className="mt-3 divide-y divide-line">
              {reports.map((r) => (
                <li key={r.id} className="py-2.5">
                  <Link className="link" href={`/reports/${r.id}`}>{r.sellerName}</Link>
                  <p className="text-base text-soft">{plural(r.findings, "finding")}, {formatDate(r.generatedAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
