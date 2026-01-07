# Architecture

This prototype uses a minimal A2A-style message envelope over HTTP. The client sends JSON envelopes to the merchant at `/a2a` and handles x402 payment-required challenges automatically.

## State machine

```
[discovery] -> [qa] -> [payment_required] -> [paying] -> [verified] -> [settled] -> [fulfilled]
```

## Idempotency

- Each purchase includes a `purchaseId` UUID.
- The merchant stores orders by `purchaseId` in an in-memory map.
- If `ORDERS_STORE_PATH` is set, orders are persisted to `./data/orders.json`.
- A fulfilled `purchaseId` returns the same fulfillment without re-settling payment.

## Payment-required flow

1. Client sends a `purchase` request without payment.
2. Merchant returns `payment_required` with exact USDC requirements.
3. Client signs a payment payload with `processPayment` and retries the purchase.
4. Merchant verifies and settles via the x402 facilitator, then fulfills the order.
