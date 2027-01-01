import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { SearchProgress } from "@/components/search-progress";
import { getSearch } from "@/lib/search-service";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Searching" };

export default async function SearchStatusPage({ params }: PageProps<"/searches/[searchId]">) {
  const { searchId } = await params;
  const userId = await currentUser();
  const search = userId && z.uuid().safeParse(searchId).success ? await getSearch(userId, searchId) : null;
  if (!search) notFound();
  if (search.reportId) redirect(`/reports/${search.reportId}`);
  return <SearchProgress initial={search} />;
}
