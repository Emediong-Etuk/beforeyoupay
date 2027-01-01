// Feasibility spike: runs six real SN13 queries and can save sanitised samples. Needs Node 22.18 or later.
// Usage: MACROCOSMOS_API_KEY=... npm run spike [-- --save docs/samples]
import { mkdir, writeFile } from "node:fs/promises";
import { runSamples } from "../src/lib/sn13/sample.ts";

const key = process.env.MACROCOSMOS_API_KEY;
if (!key) {
  console.error("MACROCOSMOS_API_KEY is not set. Create one at https://app.macrocosmos.ai/account?tab=api-keys");
  process.exit(1);
}
const at = process.argv.indexOf("--save");
const dir = at > 0 ? process.argv[at + 1] : null;
if (dir) await mkdir(dir, { recursive: true });
const samples = await runSamples(key, 120_000);
for (const { response, ...summary } of samples) {
  console.log(JSON.stringify(summary));
  if (dir && response) await writeFile(`${dir}/${summary.name}.json`, `${JSON.stringify({ ...summary, response }, null, 2)}\n`);
}
process.exit(samples.every((s) => s.httpStatus === 200) ? 0 : 1);
