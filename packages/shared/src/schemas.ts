import { z } from 'zod';

export const priceSchema = z.object({
  amount: z.string(),
  amountAtomic: z.string(),
  asset: z.literal('USDC'),
  network: z.string(),
});

export const productSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  price: priceSchema,
});

export const listProductsResponsePayloadSchema = z.object({
  products: z.array(productSummarySchema),
});

export const productQaRequestPayloadSchema = z.object({
  question: z.string().min(1),
});

export const productQaResponsePayloadSchema = z.object({
  answer: z.string(),
});

export const purchaseRequestPayloadSchema = z.object({
  productId: z.string(),
  purchaseId: z.string().uuid(),
  payment: z.unknown().optional(),
});

export const paymentRequiredPayloadSchema = z.object({
  scheme: z.literal('exact'),
  network: z.string(),
  asset: z.string(),
  payTo: z.string(),
  maxAmountRequired: z.string(),
  resource: z.string(),
  description: z.string(),
  mimeType: z.string(),
  timeout: z.number().int().positive(),
});

export const receiptSchema = z.object({
  network: z.string(),
  txHash: z.string(),
});

export const purchaseFulfillmentPayloadSchema = z.object({
  purchaseId: z.string().uuid(),
  productId: z.string(),
  deliverableUrl: z.string().url(),
  receipt: receiptSchema,
});

const baseRequestSchema = z.object({
  a2aVersion: z.literal('0.1'),
  requestId: z.string().uuid(),
  from: z.string(),
  to: z.string(),
});

export const listProductsRequestSchema = baseRequestSchema.extend({
  type: z.literal('list_products'),
  payload: z.object({}).strict(),
});

export const productQaRequestSchema = baseRequestSchema.extend({
  type: z.literal('product_qa'),
  payload: productQaRequestPayloadSchema,
});

export const purchaseRequestSchema = baseRequestSchema.extend({
  type: z.literal('purchase'),
  payload: purchaseRequestPayloadSchema,
});

export const a2aRequestSchema = z.discriminatedUnion('type', [
  listProductsRequestSchema,
  productQaRequestSchema,
  purchaseRequestSchema,
]);

export const a2aResponseSchema = z.object({
  a2aVersion: z.literal('0.1'),
  requestId: z.string().uuid(),
  status: z.enum(['ok', 'payment_required', 'error']),
  payload: z.unknown(),
});
