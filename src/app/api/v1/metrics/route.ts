import { handle, json } from "@/lib/http";
import { getMetrics } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const GET = handle(async () => json(await getMetrics()));
