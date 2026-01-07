import {
  A2A_VERSION,
  a2aResponseSchema,
  type A2ARequestEnvelope,
  type A2AResponseEnvelope,
  type ListProductsResponsePayload,
  type ProductQaRequestPayload,
  type ProductQaResponsePayload,
  type PurchaseRequestPayload,
} from '@a2a-x402/shared';
import type { z } from 'zod';

type ParsedResponse = z.infer<typeof a2aResponseSchema>;

async function postA2A<TPayload>(
  baseUrl: string,
  envelope: A2ARequestEnvelope<TPayload>,
): Promise<ParsedResponse> {
  const response = await fetch(`${baseUrl}/a2a`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(envelope),
  });

  const json = await response.json();
  const parsed = a2aResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error('Invalid response from merchant.');
  }

  return parsed.data;
}

export async function listProducts(baseUrl: string, requestId: string) {
  const envelope: A2ARequestEnvelope = {
    a2aVersion: A2A_VERSION,
    requestId,
    from: 'client',
    to: 'merchant',
    type: 'list_products',
    payload: {},
  };

  const response = await postA2A(baseUrl, envelope);
  return response as A2AResponseEnvelope<ListProductsResponsePayload>;
}

export async function productQa(
  baseUrl: string,
  requestId: string,
  payload: ProductQaRequestPayload,
) {
  const envelope: A2ARequestEnvelope<ProductQaRequestPayload> = {
    a2aVersion: A2A_VERSION,
    requestId,
    from: 'client',
    to: 'merchant',
    type: 'product_qa',
    payload,
  };

  const response = await postA2A(baseUrl, envelope);
  return response as A2AResponseEnvelope<ProductQaResponsePayload>;
}

export async function purchase(
  baseUrl: string,
  requestId: string,
  payload: PurchaseRequestPayload,
) {
  const envelope: A2ARequestEnvelope<PurchaseRequestPayload> = {
    a2aVersion: A2A_VERSION,
    requestId,
    from: 'client',
    to: 'merchant',
    type: 'purchase',
    payload,
  };

  return postA2A(baseUrl, envelope);
}
