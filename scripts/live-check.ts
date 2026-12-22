import { formatAmount } from "../src/crowd.ts";
import { readPool } from "../src/chain.ts";
const p = await readPool();
console.log(`block ${p.block} at ${new Date(p.time).toISOString()}, paused: ${p.paused}, activity window: ${p.windowMinutes} min`);
for (const [s, v] of Object.entries(p.pool)) console.log(s, formatAmount(v, 18, 4), "public moves:", p.moves[s as keyof typeof p.moves].length);
if (process.argv.includes("--record")) {
  const { writeFileSync } = await import("node:fs");
  const raw = { block: String(p.block), time: p.time, pool: Object.fromEntries(Object.entries(p.pool).map(([s, v]) => [s, String(v)])) };
  writeFileSync(new URL("../src/recorded.json", import.meta.url), JSON.stringify(raw, null, 2) + "\n");
}
