export const A2A_VERSION = '0.1';

export const NETWORK = 'base-sepolia';
export const CHAIN_ID = 84532;
export const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
export const RPC_URL = 'https://sepolia.base.org';
export const DEFAULT_FACILITATOR_URL = 'https://x402.org/facilitator';

export const USDC_DECIMALS = 6;
export const PRODUCT_ID = 'devrel-ebook';
export const PRODUCT_NAME = 'Developer Relations Ebook';
export const PRODUCT_DESCRIPTION =
  'A concise guide to developer relations strategy, community growth, and tooling.';

export const PRICE_USDC = '1.000000';
export const PRICE_ATOMIC = '1000000';

export const PRODUCT_RESOURCE = `/products/${PRODUCT_ID}`;

export const PRODUCT_PRICE = {
  amount: PRICE_USDC,
  amountAtomic: PRICE_ATOMIC,
  asset: 'USDC',
  network: NETWORK,
};

export const PRODUCT_SUMMARY = {
  id: PRODUCT_ID,
  name: PRODUCT_NAME,
  description: PRODUCT_DESCRIPTION,
  price: PRODUCT_PRICE,
};
