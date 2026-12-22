# CrowdCheck for AnomaPay

**Is the crowd big enough to hide you?** CrowdCheck shows, before you deposit into or withdraw from AnomaPay on BNB Chain, how much of the live shielded pool your amount would be.

Entry for the BNB Chain Privacy Hackathon, AnomaPay track (Onchain Privacy Made Easy). Built with substantial AI assistance (Claude).

![CrowdCheck showing a 500 USDT withdrawal against the live pool](docs/screenshot.png)

[Try it](https://trinhtrinh13.github.io/crowdcheck-anomapay/) · [65-second video](https://trinhtrinh13.github.io/crowdcheck-anomapay/crowdcheck-pitch.mp4)

## Why

Payments inside AnomaPay hide sender, receiver and amount. The doors do not: a deposit or withdrawal is a public event with a wallet address and an exact amount. On 22 December 2026 the BNB Chain pool held 1,827.62 USDT, so a 500 USDT withdrawal was 27% of it. People should know that before they press the button.

## What is real

| Part | Source |
| --- | --- |
| Pool balances, paused state, last ~68 minutes of deposits and withdrawals | Read live from BNB Smart Chain by the browser |
| Pay Address check and example | `@anomaorg/anoma-app-sdk` 2.0.1, in the browser |
| Contract addresses | Anoma's published crates `anoma-pa-evm-bindings` 3.0.2 and `anomapay-erc20-forwarder-bindings` 3.0.0 |
| Deposits, transfers, withdrawals | Not performed here. The page links to anomapay.app |

If the node cannot be reached, the page shows a recorded reading and says so.

## Limits

- Pool share is a best case. One person may own most of the pool, and the chain does not reveal how many people are inside.
- The 25% and 5% lines are our rule of thumb, not an Anoma or academic standard.
- The free node serves only about the last 10,000 blocks, so older activity is not checked.
- The node can see a visitor's IP address. The typed amount and Pay Address are never sent.
- USDT, USDC and ETH only.

## Run

Needs Node.js 22.18 or later.

```bash
npm install
npm run dev     # local site
npm test        # privacy arithmetic
npm run live    # print the live pool from the terminal
npm run build   # static site in dist/
```

## Layout

`src/crowd.ts` is the arithmetic, `src/chain.ts` reads the chain, `src/main.ts` is the page.

MIT licensed.
