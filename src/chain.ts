import { createPublicClient, http, parseAbi, type Address } from "viem";
import type { PublicMove } from "./crowd.ts";

/**
 * Production deployments on BNB Smart Chain, from Anoma's published crates
 * anoma-pa-evm-bindings 3.0.2 and anomapay-erc20-forwarder-bindings 3.0.0 (deployments.json).
 */
export const ADAPTER: Address = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
export const FORWARDER: Address = "0x4902fDf89CaA9F5957892367FE6ef2fa65Daa607";
export const RPC = "https://bsc-rpc.publicnode.com";

export const TOKENS = {
  USDT: { address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
  USDC: { address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18 },
  ETH: { address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", decimals: 18 },
} as const satisfies Record<string, { address: Address; decimals: number }>;
export type Symbol = keyof typeof TOKENS;

export interface PoolState {
  block: bigint;
  time: number;
  live: boolean;
  paused: boolean;
  pool: Record<Symbol, bigint>;
  moves: Record<Symbol, PublicMove[]>;
  /** Minutes of public deposits and withdrawals covered; 0 when that read failed. */
  windowMinutes: number;
}

const abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function paused() view returns (bool)",
  "event Wrapped(address indexed token, address indexed from, uint128 amount)",
  "event Unwrapped(address indexed token, address indexed to, uint128 amount)",
]);
/** The free endpoint refuses logs older than about 10,000 blocks. */
const WINDOW = 9_000n;
const LAG = 10n;
const symbols = Object.keys(TOKENS) as Symbol[];

export async function readPool(rpc = RPC): Promise<PoolState> {
  const client = createPublicClient({ transport: http(rpc, { timeout: 15_000, retryCount: 2 }) });
  // Nodes behind the endpoint differ by a few blocks, so read slightly behind the newest one.
  const head = await client.getBlock({ blockNumber: (await client.getBlockNumber()) - LAG });
  const at = { blockNumber: head.number };
  const [paused, ...balances] = await Promise.all([
    client.readContract({ address: ADAPTER, abi, functionName: "paused", ...at }),
    ...symbols.map((s) =>
      client.readContract({ address: TOKENS[s].address, abi, functionName: "balanceOf", args: [FORWARDER], ...at })),
  ]);
  const moves = { USDT: [], USDC: [], ETH: [] } as PoolState["moves"];
  let windowMinutes = 0;
  try {
    const from = head.number - WINDOW;
    const [first, logs] = await Promise.all([
      client.getBlock({ blockNumber: from }),
      client.getContractEvents({ address: FORWARDER, abi, fromBlock: from, toBlock: head.number }),
    ]);
    windowMinutes = Math.round(Number(head.timestamp - first.timestamp) / 60);
    for (const log of logs) {
      const s = symbols.find((x) => TOKENS[x].address.toLowerCase() === log.args.token?.toLowerCase());
      if (s && log.args.amount !== undefined)
        moves[s].push({ kind: log.eventName === "Wrapped" ? "deposit" : "withdraw", amount: log.args.amount, tx: log.transactionHash });
    }
  } catch {
    windowMinutes = 0; // Balances are still valid; the page says the activity read failed.
  }
  return {
    block: head.number, time: Number(head.timestamp) * 1000, live: true, paused,
    pool: Object.fromEntries(symbols.map((s, i) => [s, balances[i]])) as PoolState["pool"], moves, windowMinutes,
  };
}
