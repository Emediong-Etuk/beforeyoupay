import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/public-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { JudgeTour, TourButton } from "@/components/judge-tour";
import { MotionRoot } from "@/components/motion-root";
import { isOfficialProvider } from "@/lib/env";
import { showcaseReportId } from "@/lib/reports";
import { isProviderConfigured } from "@/lib/sn13/client";

export const metadata: Metadata = {
  title: { default: "BeforeYouPay: check the evidence before you send the money", template: "%s · BeforeYouPay" },
  description: "Look up an online seller and read what people have posted about them on X and Reddit, with links, dates and how sure the match is.",
};
export const viewport: Viewport = { themeColor: "#f4f5f1" };

const NAV = [["/search", "Search"], ["/watchlist", "Watchlist"], ["/methodology", "How it works"], ["/about", "Technology"]] as const;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // Every page carries a per-request CSP nonce, so none is prerendered.
  const showcase = await showcaseReportId().catch(() => null);
  const notice = !isProviderConfigured()
    ? "Live search is not connected on this deployment yet, so searches can't run. No sample results are shown in its place."
    : !isOfficialProvider()
      ? "Test environment: results come from a local test stub, not from SN13."
      : null;
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col font-sans">
        <MotionRoot>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
          {notice && <p role="status" className="bg-mixed-wash px-5 py-2.5 text-center text-base text-mixed">{notice}</p>}
          <header className="border-b border-line">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-5 py-3">
              <Link href="/" className="font-display text-xl font-bold tracking-tight">BeforeYouPay</Link>
              <nav aria-label="Main" className="-mx-2 flex flex-wrap text-base">
                {NAV.map(([href, label]) => (
                  <Link key={href} href={href} className="rounded px-2 py-2 font-medium text-soft hover:text-ink sm:px-3">{label}</Link>
                ))}
              </nav>
            </div>
          </header>
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:py-14">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-8 gap-y-3 px-5 py-8 text-base text-soft">
              <p className="max-w-[60ch]">Posts are public statements. They can be wrong, incomplete or about someone else. A report is not proof, and finding nothing does not mean a seller is safe.</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                <Link className="link" href="/methodology#limits">Limits</Link>
                <Link className="link" href="/privacy">Privacy and terms</Link>
                <TourButton />
              </div>
            </div>
          </footer>
          <JudgeTour showcaseReportId={showcase} />
        </MotionRoot>
      </body>
    </html>
  );
}
