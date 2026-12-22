/** Pure privacy arithmetic. No network, no DOM. Amounts are integer token units. */
export type Direction = "withdraw" | "deposit";
export type Level = "exposed" | "thin" | "blends" | "impossible";
export interface PublicMove { kind: Direction; amount: bigint; tx: string }

/** Our own rule of thumb, not an AnomaPay or academic standard. */
export const EXPOSED = 0.25;
export const THIN = 0.05;

export function parseAmount(text: string, decimals: number): bigint | null {
  const m = /^(\d{1,15})(?:\.(\d*))?$/.exec(text.trim());
  if (!m || (m[2]?.length ?? 0) > decimals) return null;
  const v = BigInt(m[1] + (m[2] ?? "").padEnd(decimals, "0"));
  return v > 0n ? v : null;
}

export function formatAmount(v: bigint, decimals: number, places = 2): string {
  const cut = 10n ** BigInt(Math.max(0, decimals - places));
  const s = (v / cut).toString().padStart(places + 1, "0");
  const whole = s.slice(0, -places).replace(/\B(?=(\d{3})+$)/g, ",");
  const frac = s.slice(-places).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

/** Your part of the pool: after a deposit lands, or before a withdrawal leaves. */
export function share(direction: Direction, amount: bigint, pool: bigint): number {
  const total = direction === "deposit" ? pool + amount : pool;
  return total === 0n ? 1 : Number((amount * 1_000_000n) / total) / 1_000_000;
}

/** Largest amount whose share stays under THIN (5%), rounded down to one significant digit. */
export function quietAmount(direction: Direction, pool: bigint): bigint {
  const raw = direction === "deposit" ? pool / 19n : pool / 20n;
  if (raw === 0n) return 0n;
  const step = 10n ** BigInt(raw.toString().length - 1);
  return (raw / step) * step;
}

/** 100, 250 and 0.05 are common shapes; 137.42 is a fingerprint. */
export function isUnusual(amount: bigint): boolean {
  return amount.toString().replace(/0+$/, "").length > 2;
}

export function assess(direction: Direction, amount: bigint, pool: bigint, moves: PublicMove[]) {
  const s = share(direction, amount, pool);
  const level: Level =
    direction === "withdraw" && amount > pool ? "impossible" : s >= EXPOSED ? "exposed" : s >= THIN ? "thin" : "blends";
  const other: Direction = direction === "withdraw" ? "deposit" : "withdraw";
  return {
    share: s,
    level,
    unusual: isUnusual(amount),
    twins: moves.filter((m) => m.kind === other && m.amount === amount),
    quiet: quietAmount(direction, pool),
  };
}
