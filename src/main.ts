import "@fontsource/familjen-grotesk/latin-400.css";
import "@fontsource/familjen-grotesk/latin-600.css";
import "./style.css";
import { ADAPTER, FORWARDER, TOKENS, readPool, type PoolState, type Symbol } from "./chain.ts";
import { assess, formatAmount, parseAmount, type Direction } from "./crowd.ts";
import recorded from "./recorded.json";

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const PEOPLE = 200;
let state: PoolState | null = null;

function recordedState(): PoolState {
  return {
    block: BigInt(recorded.block), time: recorded.time, live: false, paused: false, windowMinutes: 0,
    pool: { USDT: BigInt(recorded.pool.USDT), USDC: BigInt(recorded.pool.USDC), ETH: BigInt(recorded.pool.ETH) },
    moves: { USDT: [], USDC: [], ETH: [] },
  };
}

function el(tag: string, text: string) {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}

/** Rows get lower and larger toward the front, so the crowd reads as a crowd. */
function drawCrowd(share: number | null) {
  const mine = share === null ? 0 : Math.min(PEOPLE, Math.max(1, Math.round(share * PEOPLE)));
  // Your figures gather at the front centre: the last row fills first.
  const order = Array.from({ length: PEOPLE }, (_, i) => ({ row: Math.floor(i / 20), col: i % 20 }));
  const front = [...order].sort((a, b) => b.row - a.row || Math.abs(a.col - 9.5) - Math.abs(b.col - 9.5)).slice(0, mine);
  const red = new Set(front.map((p) => p.row * 20 + p.col));
  $("crowd").innerHTML = order.map(({ row, col }, i) => {
    const x = 13 + col * 24.3 + (row % 2) * 12, y = 16 + row * 31;
    return `<g class="who${red.has(i) ? " me" : ""}" transform="translate(${x} ${y})"><circle r="6.4"/><path d="M-9 23c0-10 3-14 9-14s9 4 9 14z"/></g>`;
  }).join("");
}

const pct = (s: number) => (s >= 0.1 ? `${Math.round(s * 100)}%` : s >= 0.001 ? `${(s * 100).toFixed(1)}%` : "under 0.1%");

function render() {
  if (!state) return;
  const direction = (document.querySelector("input[name=dir]:checked") as HTMLInputElement).value as Direction;
  const symbol = $<HTMLSelectElement>("token").value as Symbol;
  const { decimals } = TOKENS[symbol];
  const amount = parseAmount($<HTMLInputElement>("amount").value, decimals);
  const pool = state.pool[symbol];
  const places = symbol === "ETH" ? 6 : 2;
  const show = (v: bigint) => `${formatAmount(v, decimals, places)} ${symbol}`;
  const verdict = $("verdict"), seen = $("seen");
  $("err").textContent = amount === null ? "Enter an amount above zero, such as 50 or 0.25." : "";
  if (amount === null) {
    drawCrowd(null);
    $("cap").textContent = `The pool holds ${show(pool)}.`;
    verdict.className = "verdict";
    verdict.replaceChildren(el("h2", "Enter an amount to see the answer"));
    seen.replaceChildren(el("li", "Nothing yet."));
    return;
  }
  const r = assess(direction, amount, pool, state.moves[symbol]);
  drawCrowd(r.share);
  const label = r.level === "impossible"
    ? `The pool holds ${show(pool)}, less than you typed.`
    : `Red is you: ${pct(r.share)} of ${show(direction === "deposit" ? pool + amount : pool)}${direction === "deposit" ? ", counting your deposit" : " in the pool"}.`;
  $("cap").textContent = label;
  $("crowd").setAttribute("aria-label", label);
  const title = {
    impossible: "The pool does not hold that much",
    exposed: `You stand out: ${pct(r.share)} of the pool is you`,
    thin: `Thin cover: ${pct(r.share)} of the pool is you`,
    blends: `You blend in better: ${pct(r.share)} of the pool`,
  }[r.level];
  const tips: string[] = [];
  if (r.level === "impossible") tips.push(`Nobody can withdraw more than ${show(pool)} on BNB Chain right now.`);
  else {
    if (r.level !== "blends" && r.quiet > 0n) tips.push(`${show(r.quiet)} or less would stay within 5% of the pool today.`);
    if (r.unusual) tips.push("The exact amount is unusual, so it is easier to recognise. A round amount is more common.");
    if (r.twins.length) tips.push(`${r.twins.length === 1 ? "One public" : `${r.twins.length} public`} ${direction === "withdraw" ? "deposit" : "withdrawal"}${r.twins.length === 1 ? "" : "s"} of exactly this amount happened in the last ${state.windowMinutes} minutes. A watcher may link them.`);
    if (state.windowMinutes > 0 && state.moves[symbol].length === 0) tips.push(`No public ${symbol} deposits or withdrawals in the last ${state.windowMinutes} minutes, so yours would be the only one in that stretch.`);
    if (state.windowMinutes === 0) tips.push("Recent deposits and withdrawals could not be read, so this check leaves them out.");
    if (direction === "withdraw") tips.push("Withdrawing to a wallet people already know as yours shows them the money arriving.");
    else tips.push("After depositing, pay people inside AnomaPay instead of withdrawing the same amount again.");
  }
  if (state.paused) tips.unshift("The AnomaPay contract is paused at the moment.");
  verdict.className = `verdict ${r.level}`;
  const ul = document.createElement("ul");
  ul.append(...tips.map((t) => el("li", t)));
  verdict.replaceChildren(el("h2", title), ul);
  seen.replaceChildren(
    el("li", direction === "withdraw" ? "The wallet address that receives the money" : "The wallet address the money comes from"),
    el("li", `The token and the exact amount: ${show(amount)}`),
    el("li", "The time, to the second"),
    el("li", `The pool balance before and after`),
  );
}

async function load() {
  try {
    state = await readPool();
  } catch {
    state = recordedState();
  }
  const when = new Date(state.time).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  $("live").textContent = state.live
    ? `Live from BNB Chain, block ${state.block}`
    : `Could not reach BNB Chain. Showing the pool as recorded on ${when}.`;
  const link = (name: string, a: string) => {
    const n = document.createElement("a");
    n.href = `https://bscscan.com/address/${a}`;
    n.textContent = name;
    return n;
  };
  $("proof").replaceChildren(
    `Read at block ${state.block} (${when}). Verify it yourself: `, link("pool (forwarder) contract", FORWARDER), " and ",
    link("protocol adapter", ADAPTER), ". The page asks a public BNB Chain node for these numbers. Your amount is never sent, but the node can see your IP address.",
  );
  render();
}

$("form").addEventListener("input", render);
$("form").addEventListener("submit", (e) => e.preventDefault());
$("check").addEventListener("click", async () => {
  const text = $<HTMLTextAreaElement>("pay").value.trim(), out = $("payout");
  if (!text) return void (out.textContent = "Paste a Pay Address first.");
  if (/^0x[0-9a-fA-F]{40}$/.test(text))
    return void (out.textContent = "That is a normal public wallet address, not a Pay Address. Sending there means withdrawing from the pool, which is public.");
  out.textContent = "Checking…";
  try {
    const { isValidPayAddress } = await import("@anomaorg/anoma-app-sdk");
    out.textContent = isValidPayAddress(text)
      ? "The checksum matches. This is a well-formed Pay Address. It cannot tell you who owns it, so confirm that with the person."
      : "This is not a valid Pay Address. A character may be missing or wrong.";
  } catch {
    out.textContent = "The checker could not load. Reload the page and try again.";
  }
});
$("sample").addEventListener("click", async () => {
  const { createUserKeyring, getPayAddressFromKeyring } = await import("@anomaorg/anoma-app-sdk");
  // The keys are dropped immediately, so nobody could ever spend from this address.
  $<HTMLTextAreaElement>("pay").value = getPayAddressFromKeyring(createUserKeyring());
  $("payout").textContent = "Example only. Its keys are already gone, so never send money to it.";
});
drawCrowd(null);
void load();
