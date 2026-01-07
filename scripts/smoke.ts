import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { Wallet } from 'ethers';
import { v4 as uuidv4 } from 'uuid';
import {
  PRODUCT_ID,
  paymentRequiredPayloadSchema,
  purchaseFulfillmentPayloadSchema,
} from '@a2a-x402/shared';
import { purchase } from '../apps/client/src/merchantApi.js';
import { createPaymentPayload } from '../apps/client/src/x402.js';

const requiredEnv = ['MERCHANT_PRIVATE_KEY', 'CLIENT_PRIVATE_KEY'];
const missing = requiredEnv.filter((key) => !process.env[key]);

if (missing.length) {
  console.error(`Missing env vars: ${missing.join(', ')}`);
  console.error('Set the merchant/client private keys and try again.');
  process.exit(1);
}

const port = process.env.PORT || '4021';
const baseUrl = process.env.MERCHANT_BASE_URL || `http://localhost:${port}`;

async function waitForHealth(url: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(`${url}/healthz`);
      if (response.ok) {
        return;
      }
    } catch {
      // wait and retry
    }
    await delay(500);
  }
  throw new Error('Merchant did not become ready in time.');
}

async function runSmoke() {
  const merchant = spawn('npm', ['run', 'dev:merchant'], {
    env: {
      ...process.env,
      PORT: port,
    },
    stdio: 'inherit',
  });

  try {
    await waitForHealth(baseUrl);

    const purchaseId = uuidv4();
    const requestId = uuidv4();
    const initial = await purchase(baseUrl, requestId, {
      productId: PRODUCT_ID,
      purchaseId,
    });

    if (initial.status !== 'payment_required') {
      throw new Error('Expected payment_required response.');
    }

    const paymentRequired = paymentRequiredPayloadSchema.parse(initial.payload);
    const wallet = new Wallet(process.env.CLIENT_PRIVATE_KEY as string);
    const paymentPayload = await createPaymentPayload(paymentRequired, wallet);

    const retryId = uuidv4();
    const finalResponse = await purchase(baseUrl, retryId, {
      productId: PRODUCT_ID,
      purchaseId,
      payment: paymentPayload,
    });

    if (finalResponse.status !== 'ok') {
      throw new Error('Purchase failed.');
    }

    const fulfillment = purchaseFulfillmentPayloadSchema.parse(finalResponse.payload);
    console.log(`Fulfilled: ${fulfillment.deliverableUrl}`);
  } finally {
    merchant.kill('SIGTERM');
  }
}

runSmoke().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
