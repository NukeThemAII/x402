export type A2ARequestType = 'list_products' | 'product_qa' | 'purchase';
export type A2AResponseStatus = 'ok' | 'payment_required' | 'error';

export type Price = {
  amount: string;
  amountAtomic: string;
  asset: 'USDC';
  network: string;
};

export type ProductSummary = {
  id: string;
  name: string;
  description: string;
  price: Price;
};

export type ListProductsResponsePayload = {
  products: ProductSummary[];
};

export type ProductQaRequestPayload = {
  question: string;
};

export type ProductQaResponsePayload = {
  answer: string;
};

export type PurchaseRequestPayload = {
  productId: string;
  purchaseId: string;
  payment?: unknown;
};

export type PaymentRequiredPayload = {
  scheme: 'exact';
  network: string;
  asset: string;
  payTo: string;
  maxAmountRequired: string;
  resource: string;
  description: string;
  mimeType: string;
  timeout: number;
};

export type Receipt = {
  network: string;
  txHash: string;
};

export type PurchaseFulfillmentPayload = {
  purchaseId: string;
  productId: string;
  deliverableUrl: string;
  receipt: Receipt;
};

export type A2ARequestEnvelope<TPayload = unknown> = {
  a2aVersion: string;
  requestId: string;
  from: string;
  to: string;
  type: A2ARequestType;
  payload: TPayload;
};

export type A2AResponseEnvelope<TPayload = unknown> = {
  a2aVersion: string;
  requestId: string;
  status: A2AResponseStatus;
  payload: TPayload;
};
