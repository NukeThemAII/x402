import {
  DefaultFacilitatorClient,
  createPaymentRequirements,
  settlePayment,
  verifyPayment,
  type PaymentPayload,
  type PaymentRequirements,
} from 'a2a-x402';
import {
  NETWORK,
  PRICE_ATOMIC,
  PRODUCT_DESCRIPTION,
  PRODUCT_RESOURCE,
  USDC_ADDRESS,
  type PaymentRequiredPayload,
} from '@a2a-x402/shared';
import { config } from './config.js';

const facilitator = new DefaultFacilitatorClient({ url: config.facilitatorUrl });

export async function buildPaymentRequirements(payToAddress: string): Promise<PaymentRequirements> {
  return createPaymentRequirements({
    price: {
      value: PRICE_ATOMIC,
      asset: USDC_ADDRESS,
      network: NETWORK,
    },
    payToAddress,
    resource: PRODUCT_RESOURCE,
    network: NETWORK,
    description: PRODUCT_DESCRIPTION,
    mimeType: 'application/json',
    scheme: 'exact',
    maxTimeoutSeconds: 600,
  });
}

export function toPaymentRequiredPayload(
  requirements: PaymentRequirements,
): PaymentRequiredPayload {
  return {
    scheme: 'exact',
    network: requirements.network,
    asset: requirements.asset,
    payTo: requirements.payTo,
    maxAmountRequired: requirements.maxAmountRequired,
    resource: requirements.resource,
    description: requirements.description,
    mimeType: requirements.mimeType,
    timeout: requirements.maxTimeoutSeconds,
  };
}

export function assertPaymentMatchesRequirements(
  payment: PaymentPayload,
  requirements: PaymentRequirements,
): void {
  if (payment.scheme !== requirements.scheme) {
    throw new Error('Payment scheme does not match requirements.');
  }
  if (payment.network !== requirements.network) {
    throw new Error('Payment network does not match requirements.');
  }
  if (payment.payload.authorization.to !== requirements.payTo) {
    throw new Error('Payment destination does not match requirements.');
  }
  if (payment.payload.authorization.value !== requirements.maxAmountRequired) {
    throw new Error('Payment amount does not match requirements.');
  }
}

export async function verifyAndSettlePayment(
  payment: PaymentPayload,
  requirements: PaymentRequirements,
) {
  const verifyResult = await verifyPayment(payment, requirements, facilitator);
  if (!verifyResult.isValid) {
    throw new Error(verifyResult.invalidReason || 'Payment verification failed.');
  }

  const settleResult = await settlePayment(payment, requirements, facilitator);
  if (!settleResult.success) {
    throw new Error(settleResult.errorReason || 'Payment settlement failed.');
  }

  return settleResult;
}
