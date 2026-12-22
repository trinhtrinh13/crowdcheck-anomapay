import assert from "node:assert/strict";
import { test } from "node:test";
import { assess, formatAmount, isUnusual, parseAmount, quietAmount, share } from "../src/crowd.ts";

const u = (s: string) => parseAmount(s, 18)!;

test("parses only plain positive decimals", () => {
  assert.equal(u("1.5"), 1_500_000_000_000_000_000n);
  for (const bad of ["", "0", "-1", "1e3", "1,000", "abc", "0.0", "1.0000000000000000001"]) assert.equal(parseAmount(bad, 18), null, bad);
});
test("formats without rounding up", () => {
  assert.equal(formatAmount(u("1827.629"), 18), "1,827.62");
  assert.equal(formatAmount(u("0.005"), 18, 4), "0.005");
  assert.equal(formatAmount(u("500"), 18), "500");
});
test("share counts a deposit as part of the new pool", () => {
  assert.equal(share("withdraw", u("500"), u("2000")), 0.25);
  assert.equal(share("deposit", u("500"), u("1500")), 0.25);
  assert.equal(share("deposit", u("1"), 0n), 1);
});
test("levels switch at the documented thresholds", () => {
  const lvl = (a: string) => assess("withdraw", u(a), u("1000"), []).level;
  assert.deepEqual(["1001", "1000", "250", "249", "50", "49"].map(lvl), ["impossible", "exposed", "exposed", "thin", "thin", "blends"]);
});
test("quiet amount really stays under the thin line", () => {
  for (const pool of ["1827.62", "20", "0.0059", "999999"])
    for (const d of ["deposit", "withdraw"] as const) {
      const q = quietAmount(d, u(pool));
      assert.ok(q > 0n && share(d, q, u(pool)) <= 0.05, `${pool} ${d}`);
      assert.equal(isUnusual(q), false);
    }
  assert.equal(quietAmount("withdraw", 0n), 0n);
});
test("odd amounts are fingerprints", () => {
  assert.deepEqual(["100", "250", "0.05", "137.42", "101"].map((x) => isUnusual(u(x))), [false, false, false, true, true]);
});
test("a withdrawal is matched against deposits only", () => {
  const moves = [
    { kind: "deposit" as const, amount: u("75"), tx: "0x1" },
    { kind: "withdraw" as const, amount: u("75"), tx: "0x2" },
  ];
  assert.deepEqual(assess("withdraw", u("75"), u("1000"), moves).twins.map((m) => m.tx), ["0x1"]);
  assert.equal(assess("withdraw", u("76"), u("1000"), moves).twins.length, 0);
});
