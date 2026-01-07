# AGENTS.md — Build an A2A x402 Ebook Store (TypeScript, from scratch)

**Goal:** Build a working Agent-to-Agent (A2A) commerce prototype where a **Merchant Agent** sells **one digital product** (an Ebook) to a **Client Agent** using **x402** payments in **USDC on Base Sepolia**. The client must be able to chat/discover products, initiate purchase, handle a 402-style payment challenge, pay, and then receive the ebook link.

* **Product link (deliver only after payment):** [https://gist.github.com/dabit3/fd7f4d24ebdda092f6cbbb6a5e57e487](https://gist.github.com/dabit3/fd7f4d24ebdda092f6cbbb6a5e57e487)
* **Price:** **1.000000 USDC**

This spec is designed for Codex / agentic coding. Implement with industry standards: clean TypeScript, clear docs, structured logs, safe secret handling, and repeatable scripts.

---

## 0) Role & constraints for the coding agent

You are an expert TypeScript/Node engineer. You will:

* Build the project **from scratch** (new repo).
* Use the **`a2a-x402`** library for x402 flows (payment-required + processing) unless it proves incompatible. If incompatible, adapt while keeping x402 semantics.
* Keep the end-to-end flow working reliably (this is a financial state machine).

### Hard rules

1. **Never reveal the ebook URL** until payment is **verified and settled**.
2. Use **atomic units** correctly:

   * **USDC has 6 decimals**
   * **1.000000 USDC = `1_000_000` atomic units**
3. Implement **idempotency** to prevent accidental double-charges when the client retries.
4. **No secrets in logs** and **never commit `.env`**.

---

## 1) What we are building

### Merchant Agent (seller)

* Runs as a small HTTP service (local/VPS).
* Supports:

  * Product discovery
  * Product Q&A
  * Purchase initiation
  * x402 paywall (402-like challenge)
  * Payment verification + settlement
  * Fulfillment (returns ebook URL)

### Client Agent (buyer)

* Runs as a CLI.
* Can:

  * Ask merchant what’s for sale
  * Decide to buy
  * Handle payment-required response automatically
  * Pay using its wallet
  * Resend request with payment payload
  * Print fulfillment URL

### Why HTTP?

A2A is “agent-to-agent over messages.” For a prototype, we implement a minimal A2A-style **message envelope over HTTP** (JSON). This keeps it portable and easy to run on Ubuntu VPS and Windows.

---

## 2) Core product spec (single-item catalog)

### Canonical product

* `id`: `devrel-ebook`
* `name`: `Developer Relations Ebook`
* `description`: short marketing copy (keep concise)
* `price`:

  * `amountUSDC`: `"1.000000"`
  * `amountAtomic`: `"1000000"`
* `delivery`:

  * `type`: `link`
  * `url`: `https://gist.github.com/dabit3/fd7f4d24ebdda092f6cbbb6a5e57e487`

### Network constants (Base Sepolia)

* `network`: `base-sepolia`
* `chainId`: `84532`
* `usdcAddress`: `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
* `rpcUrl`: `https://sepolia.base.org`
* default `facilitatorUrl`: `https://x402.org/facilitator`

> Keep these as constants in code, not scattered strings.

---

## 3) Sale flow (state machine — must implement)

Model the sale explicitly:

1. **Discovery** (free)

* Client: “What products do you have?”
* Merchant: returns product list (NO delivery URL).

2. **Q&A** (free)

* Client asks “What’s inside?”
* Merchant answers, still NO delivery URL.

3. **Purchase intent**

* Client: “Buy devrel-ebook”
* Merchant checks whether a valid payment payload is present.

4. **Payment Required** (x402)

* If unpaid: merchant responds with a payment-required challenge that includes:

  * scheme: `exact`
  * network: `base-sepolia`
  * asset: USDC address
  * payTo: merchant receive address
  * maxAmountRequired: `"1000000"`
  * resource: stable string, e.g. `"/products/devrel-ebook"`
  * description, mimeType, timeout

5. **Client pays**

* Client catches payment-required
* Creates payment payload using existing helper (`processPayment` etc.)
* Resends the purchase request including the payment payload

6. **Merchant verifies & settles**

* Merchant verifies payment details match expectations
* Merchant settles payment via facilitator

7. **Fulfillment**

* Merchant returns fulfillment payload including the ebook URL
* Client prints it

---

## 4) Idempotency (anti-double-charge)

### Problem

Clients retry. Without idempotency, the same purchase could be paid multiple times.

### Required solution

* Client MUST include a `purchaseId` UUID in every purchase attempt.
* Merchant MUST store order state keyed by `purchaseId` and/or a stable payment identifier.
* If merchant sees the same `purchaseId` already fulfilled:

  * return the same fulfillment immediately
  * do NOT request/settle payment again

### Storage

* MVP: in-memory Map
* Nice-to-have for VPS restarts: file-backed JSON store at `./data/orders.json`

---

## 5) Minimal A2A message envelope (JSON)

Implement a simple envelope so client/merchant communication is structured.

### Request envelope

```json
{
  "a2aVersion": "0.1",
  "requestId": "uuid",
  "from": "client",
  "to": "merchant",
  "type": "list_products" | "product_qa" | "purchase",
  "payload": { }
}
```

### Response envelope

```json
{
  "a2aVersion": "0.1",
  "requestId": "uuid",
  "status": "ok" | "payment_required" | "error",
  "payload": { }
}
```

### Payloads

#### list_products → products

* Request payload: `{}`
* Response payload:

```json
{
  "products": [
    {
      "id": "devrel-ebook",
      "name": "Developer Relations Ebook",
      "price": {"amount": "1.000000", "amountAtomic": "1000000", "asset": "USDC", "network": "base-sepolia"},
      "description": "…"
    }
  ]
}
```

#### product_qa

* Request payload: `{ "question": "..." }`
* Response payload: `{ "answer": "..." }`

#### purchase

* Request payload:

```json
{
  "productId": "devrel-ebook",
  "purchaseId": "uuid",
  "payment": { /* optional: x402 payment payload */ }
}
```

* Response payload (fulfilled):

```json
{
  "purchaseId": "uuid",
  "productId": "devrel-ebook",
  "deliverableUrl": "https://gist.github.com/...",
  "receipt": { "network": "base-sepolia", "txHash": "0x..." }
}
```

**Paywall rule:** `deliverableUrl` must not appear anywhere except fulfillment.

---

## 6) Recommended repo structure (monorepo, npm workspaces)

Create a new GitHub repo with this structure:

```
.
├─ apps/
│  ├─ merchant/
│  │  ├─ src/
│  │  │  ├─ server.ts
│  │  │  ├─ routes.ts
│  │  │  ├─ x402.ts
│  │  │  ├─ store.ts
│  │  │  └─ config.ts
│  │  ├─ .env.example
│  │  └─ package.json
│  └─ client/
│     ├─ src/
│     │  ├─ cli.ts
│     │  ├─ merchantApi.ts
│     │  ├─ x402.ts
│     │  └─ config.ts
│     ├─ .env.example
│     └─ package.json
├─ packages/
│  └─ shared/
│     ├─ src/
│     │  ├─ constants.ts
│     │  ├─ types.ts
│     │  ├─ schemas.ts
│     │  └─ index.ts
│     └─ package.json
├─ docs/
│  ├─ ARCHITECTURE.md
│  └─ OPERATIONS.md
├─ README.md
├─ TODO.md
├─ LOG.md
├─ package.json
├─ tsconfig.base.json
├─ .gitignore
└─ .github/workflows/ci.yml
```

Use TypeScript everywhere.

---

## 7) Dependencies (industry-standard)

### Core

* `a2a-x402`
* `ethers`
* `dotenv`

### Merchant runtime

* `express` (or `fastify` — pick one)
* `zod` (for request validation)
* `pino` + `pino-pretty` (structured logs)

### Client runtime

* `node-fetch` (if needed; Node 20+ has fetch)
* `zod`
* `pino`
* `uuid`

### Tooling

* `typescript`
* `tsx` (simple TS runner)
* `eslint` + `@typescript-eslint/*`
* `prettier`

---

## 8) Environment variables

### apps/merchant/.env.example

* `PORT=4021`
* `MERCHANT_PRIVATE_KEY=...`
* `MERCHANT_RECEIVE_ADDRESS=0x...` (optional if derivable)
* `RPC_URL=https://sepolia.base.org`
* `FACILITATOR_URL=https://x402.org/facilitator`
* `LOG_LEVEL=info`
* `ORDERS_STORE_PATH=./data/orders.json` (optional)

### apps/client/.env.example

* `MERCHANT_BASE_URL=http://localhost:4021`
* `CLIENT_PRIVATE_KEY=...`
* `RPC_URL=https://sepolia.base.org`
* `FACILITATOR_URL=https://x402.org/facilitator`
* `LOG_LEVEL=info`

Rules:

* Never commit `.env`
* Merchant/client keys must be separate

---

## 9) Implementation details

### Merchant

* Provide endpoints:

  * `POST /a2a` (handles all message types)
  * `GET /healthz`

* Validate request with Zod.

* Implement a tiny in-memory + optional file order store.

* x402:

  * On unpaid purchase, return `payment_required` response that includes payment requirements.
  * On paid purchase, verify and settle, then fulfill.

### Client

* CLI commands:

  * `list`
  * `qa "question"`
  * `buy` (buys devrel-ebook)

* Auto-handle payment_required:

  1. Extract payment requirements
  2. Create payment payload
  3. Retry purchase with `payment` attached

---

## 10) Logging & observability

Use structured logs (pino). Include fields:

* `service`: `merchant` | `client`
* `requestId`
* `purchaseId`
* `productId`
* `state`: `discovery|qa|payment_required|paying|verified|settled|fulfilled|error`

Never log:

* private keys
* full payment payload (log only hashes/ids)

---

## 11) Documentation requirements (MUST create)

### README.md

Include:

* What this repo is
* Architecture overview
* Setup steps
* How to fund wallets on Base Sepolia (ETH + USDC)
* How to run merchant + client
* Expected output
* Troubleshooting

### docs/ARCHITECTURE.md

* State machine diagram (ASCII ok)
* Where idempotency lives
* How payment-required works

### docs/OPERATIONS.md

* VPS notes
* pm2/systemd example (optional)
* log locations

### TODO.md

* Realistic next steps and monetization ideas

### LOG.md

* Append-only dev log (date-stamped)

---

## 12) Scripts (root package.json)

Use npm workspaces. Provide scripts:

* `npm run dev:merchant`
* `npm run dev:client -- list`
* `npm run dev:client -- buy`
* `npm run smoke` (starts merchant + runs one client purchase)
* `npm run lint`
* `npm run format`

---

## 13) Definition of Done (acceptance criteria)

1. `client list` shows the ebook and price 1.000000 USDC, no link.
2. `client buy` triggers payment-required, pays, retries, and prints the ebook URL.
3. Merchant never reveals URL before payment.
4. Retry protection: re-running `client buy` with the same `purchaseId` does NOT double-charge.
5. README/TODO/LOG/docs exist and are accurate.

---

## 14) Security & quality gates

* ESLint + Prettier configured.
* Zod validation for all external inputs.
* GitHub Actions CI runs `lint` + `typecheck`.
* `.gitignore` includes `.env`, `data/`, logs, node_modules.

---

## 15) Monetization roadmap (write into TODO.md)

* Multi-product catalog + tiers
* Subscription-style “daily pass” product
* License keys + receipts
* Web UI storefront + QR flow
* Persistent storage (SQLite/Redis)
* Rate limits & abuse protection
* Mainnet toggle + production checklist

---

## 16) Git & GitHub commands (ALWAYS provide when you ship changes)

### New repo bootstrap

```bash
mkdir a2a-x402-ebook && cd a2a-x402-ebook

git init
npm init -y
# (agent will add workspaces + packages)

# After creating a GitHub repo:
git remote add origin <YOUR_GITHUB_REPO_URL>
```

### Commit + push

```bash
git status
git add -A
git commit -m "feat: a2a x402 ebook merchant/client prototype"
git branch -M main
git push -u origin main
```

### Subsequent pushes

```bash
git add -A
git commit -m "chore: docs + logs + smoke test"
git push origin main
```

---

## 17) Execution plan (deliver in small, shippable commits)

Ship in phases, each with a commit and updated `LOG.md`:

1. **Scaffold monorepo** (workspaces, tsconfig, lint/format, docs skeleton)
2. **Merchant MVP** (list + qa + purchase + payment_required)
3. **Client MVP** (list + buy + auto-handle payment_required)
4. **Idempotency** (purchaseId + order store)
5. **Smoke test** (`npm run smoke`)
6. **Docs polish** (README + ARCHITECTURE + OPERATIONS)

Each phase must end with:

* working run commands
* commit + push commands printed

---

## 18) Notes

* Treat this as testnet prototype; do not claim production readiness.
* Keep code modular so we can upgrade later (multiple products, UI, monetization).
