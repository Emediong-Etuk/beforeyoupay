import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ReportView } from "@/components/report-view";
import { getReport } from "@/lib/reports";
import { currentUser } from "@/lib/session";
import { listWatchlist } from "@/lib/watchlist";

// The seller's name stays out of page titles and link previews: a preview can't show the caveats.
export const metadata: Metadata = { title: "Evidence report", robots: { index: false, follow: false } };

export default async function ReportPage({ params }: PageProps<"/reports/[reportId]">) {
  const { reportId } = await params;
  const userId = await currentUser();
  const report = z.uuid().safeParse(reportId).success ? await getReport(reportId, userId) : null;
  if (!report) notFound();
  const s = report.payload.seller;
  const saved = report.isOwner && userId
    ? (await listWatchlist(userId)).some((w) => w.seller.name === s.name && w.seller.handle === s.handle && w.seller.domain === s.domain && w.seller.location === s.location && w.seller.context === s.context)
    : false;
  return <ReportView report={report.payload} sha256={report.sha256} shared={report.shared} isOwner={report.isOwner} saved={saved} />;
}
