import { processPayment, type PaymentRequirements, type SupportedNetworks } from 'a2a-x402';
import type { PaymentRequiredPayload } from '@a2a-x402/shared';

type PaymentWallet = Parameters<typeof processPayment>[1];

export function requirementsFromPayload(payload: PaymentRequiredPayload): PaymentRequirements {
  return {
    scheme: payload.scheme,
    network: payload.network as SupportedNetworks,
    asset: payload.asset,
    payTo: payload.payTo,
    maxAmountRequired: payload.maxAmountRequired,
    resource: payload.resource,
    description: payload.description,
    mimeType: payload.mimeType,
    maxTimeoutSeconds: payload.timeout,
    extra: {
      name: 'USDC',
      version: '2',
    },
  };
}

export async function createPaymentPayload(
  paymentRequired: PaymentRequiredPayload,
  wallet: PaymentWallet,
) {
  const requirements = requirementsFromPayload(paymentRequired);
  return processPayment(requirements, wallet);
}
