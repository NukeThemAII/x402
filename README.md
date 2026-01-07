# A2A x402 Ebook Store

A minimal Agent-to-Agent commerce prototype where a Merchant Agent sells a single ebook to a Client Agent using x402 payments in USDC on Base Sepolia.

## Architecture overview

- Merchant: Express HTTP service with `/a2a` and `/healthz`.
- Client: CLI that sends A2A envelopes and handles payment-required challenges.
- x402: payment requirements, client signing, merchant verification, settlement, fulfillment.

## Setup

```bash
npm install
cp apps/merchant/.env.example apps/merchant/.env
cp apps/client/.env.example apps/client/.env
```

Fill in the private keys and (optionally) merchant receive address in the `.env` files.

## Fund wallets (Base Sepolia)

- Get Base Sepolia ETH for gas from a faucet.
- Get Base Sepolia USDC for the client wallet (faucet or bridge).
- Ensure the merchant receive address is correct.

## Run

```bash
npm run dev:merchant
```

```bash
npm run dev:client -- list
npm run dev:client -- qa "What is inside?"
npm run dev:client -- buy
```

Smoke test (requires funded wallets):

```bash
npm run smoke
```

## Expected output

- `list` prints the product and price `1.000000` USDC (no link).
- `buy` triggers `payment_required`, pays, retries, and prints the ebook URL.

## Troubleshooting

- Missing env vars: ensure `MERCHANT_PRIVATE_KEY` and `CLIENT_PRIVATE_KEY` are set.
- Insufficient USDC or gas: fund the client wallet on Base Sepolia.
- Facilitator errors: verify `FACILITATOR_URL` and network access.
- RPC failures: check `RPC_URL` and provider availability.

## Docs

- `docs/ARCHITECTURE.md`
- `docs/OPERATIONS.md`
