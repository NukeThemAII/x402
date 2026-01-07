import { Router } from 'express';
import { z } from 'zod';
import {
  A2A_VERSION,
  PRODUCT_DESCRIPTION,
  PRODUCT_ID,
  PRODUCT_SUMMARY,
  type A2AResponseEnvelope,
  type PurchaseFulfillmentPayload,
  type PurchaseRequestPayload,
} from '@a2a-x402/shared';
import { buildPaymentRequirements, assertPaymentMatchesRequirements, toPaymentRequiredPayload, verifyAndSettlePayment } from './x402.js';
import { OrderStore } from './store.js';
import { config } from './config.js';
import pino from 'pino';
import { a2aRequestSchema, paymentRequiredPayloadSchema } from '@a2a-x402/shared';

const DELIVERABLE_URL = 'https://gist.github.com/dabit3/fd7f4d24ebdda092f6cbbb6a5e57e487';

const paymentPayloadSchema = z.object({
  x402Version: z.number(),
  scheme: z.string(),
  network: z.string(),
  payload: z.object({
    signature: z.string(),
    authorization: z.object({
      from: z.string(),
      to: z.string(),
      value: z.string(),
      validAfter: z.number(),
      validBefore: z.number(),
      nonce: z.string(),
    }),
  }),
});

function response<TPayload>(
  requestId: string,
  status: 'ok' | 'payment_required' | 'error',
  payload: TPayload,
): A2AResponseEnvelope<TPayload> {
  return {
    a2aVersion: A2A_VERSION,
    requestId,
    status,
    payload,
  };
}

export function createRoutes(store: OrderStore, logger: pino.Logger) {
  const router = Router();

  router.post('/a2a', async (req, res) => {
    const parsed = a2aRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      logger.warn({
        service: 'merchant',
        state: 'error',
        issues: parsed.error.issues.map((issue) => issue.message),
      });
      return res.status(400).json(
        response('unknown', 'error', {
          message: 'Invalid request envelope.',
        }),
      );
    }

    const request = parsed.data;
    const { requestId } = request;

    if (request.type === 'list_products') {
      logger.info({ service: 'merchant', requestId, state: 'discovery' });
      return res.json(response(requestId, 'ok', { products: [PRODUCT_SUMMARY] }));
    }

    if (request.type === 'product_qa') {
      logger.info({ service: 'merchant', requestId, state: 'qa' });
      return res.json(
        response(requestId, 'ok', {
          answer: `${PRODUCT_DESCRIPTION} It includes playbooks, metrics, and outreach templates.`,
        }),
      );
    }

    const { productId, purchaseId, payment } = request.payload as PurchaseRequestPayload;

    if (productId !== PRODUCT_ID) {
      logger.warn({ service: 'merchant', requestId, productId, state: 'error' });
      return res.status(400).json(
        response(requestId, 'error', {
          message: 'Unknown productId.',
        }),
      );
    }

    const existingOrder = store.get(purchaseId);
    if (existingOrder?.status === 'fulfilled' && existingOrder.txHash && existingOrder.receiptNetwork) {
      logger.info({
        service: 'merchant',
        requestId,
        purchaseId,
        productId,
        state: 'fulfilled',
      });

      const payload: PurchaseFulfillmentPayload = {
        purchaseId,
        productId,
        deliverableUrl: DELIVERABLE_URL,
        receipt: {
          network: existingOrder.receiptNetwork,
          txHash: existingOrder.txHash,
        },
      };

      return res.json(response(requestId, 'ok', payload));
    }

    const requirements = await buildPaymentRequirements(config.receiveAddress);

    if (!payment) {
      logger.info({
        service: 'merchant',
        requestId,
        purchaseId,
        productId,
        state: 'payment_required',
      });

      const now = new Date().toISOString();
      await store.upsert({
        purchaseId,
        productId,
        status: 'payment_required',
        createdAt: existingOrder?.createdAt ?? now,
        updatedAt: now,
      });

      const paymentPayload = toPaymentRequiredPayload(requirements);
      const validated = paymentRequiredPayloadSchema.parse(paymentPayload);

      return res.json(response(requestId, 'payment_required', validated));
    }

    const parsedPayment = paymentPayloadSchema.safeParse(payment);
    if (!parsedPayment.success) {
      logger.warn({ service: 'merchant', requestId, purchaseId, state: 'error' });
      return res.status(400).json(
        response(requestId, 'error', {
          message: 'Invalid payment payload.',
        }),
      );
    }

    try {
      assertPaymentMatchesRequirements(parsedPayment.data, requirements);
      logger.info({ service: 'merchant', requestId, purchaseId, state: 'verified' });

      const settled = await verifyAndSettlePayment(parsedPayment.data, requirements);
      logger.info({ service: 'merchant', requestId, purchaseId, state: 'settled' });

      const now = new Date().toISOString();
      await store.upsert({
        purchaseId,
        productId,
        status: 'fulfilled',
        txHash: settled.transaction,
        receiptNetwork: settled.network,
        createdAt: existingOrder?.createdAt ?? now,
        updatedAt: now,
      });

      const payload: PurchaseFulfillmentPayload = {
        purchaseId,
        productId,
        deliverableUrl: DELIVERABLE_URL,
        receipt: {
          network: settled.network,
          txHash: settled.transaction || 'unknown',
        },
      };

      logger.info({ service: 'merchant', requestId, purchaseId, state: 'fulfilled' });
      return res.json(response(requestId, 'ok', payload));
    } catch (error) {
      logger.error({
        service: 'merchant',
        requestId,
        purchaseId,
        state: 'error',
        message: error instanceof Error ? error.message : 'Payment failure',
      });
      return res.status(402).json(
        response(requestId, 'error', {
          message: 'Payment verification or settlement failed.',
        }),
      );
    }
  });

  router.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return router;
}
