import pino from 'pino';
import { v4 as uuidv4 } from 'uuid';
import {
  PRODUCT_ID,
  paymentRequiredPayloadSchema,
  purchaseFulfillmentPayloadSchema,
} from '@a2a-x402/shared';
import { config } from './config.js';
import { listProducts, productQa, purchase } from './merchantApi.js';
import { createPaymentPayload } from './x402.js';

const logger = pino({
  level: config.logLevel,
  base: { service: 'client' },
  transport:
    process.env.NODE_ENV === 'production'
      ? undefined
      : {
          target: 'pino-pretty',
          options: { colorize: true },
        },
});

function getArgValue(flag: string, args: string[]): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1) {
    return undefined;
  }
  return args[index + 1];
}

async function handleList() {
  const requestId = uuidv4();
  const response = await listProducts(config.merchantBaseUrl, requestId);

  if (response.status !== 'ok') {
    logger.error({ requestId, state: 'error' }, 'Failed to list products');
    return;
  }

  response.payload.products.forEach((product) => {
    console.log(`${product.id}: ${product.name} - ${product.price.amount} USDC`);
    console.log(product.description);
  });
}

async function handleQa(args: string[]) {
  const question = args.join(' ').trim();
  if (!question) {
    console.log('Usage: qa "your question"');
    return;
  }

  const requestId = uuidv4();
  const response = await productQa(config.merchantBaseUrl, requestId, { question });

  if (response.status !== 'ok') {
    logger.error({ requestId, state: 'error' }, 'Failed to get answer');
    return;
  }

  console.log(response.payload.answer);
}

async function handleBuy(args: string[]) {
  const purchaseId = getArgValue('--purchase-id', args) || process.env.PURCHASE_ID || uuidv4();
  const requestId = uuidv4();

  logger.info({ requestId, purchaseId, productId: PRODUCT_ID, state: 'payment_required' });
  const initial = await purchase(config.merchantBaseUrl, requestId, {
    productId: PRODUCT_ID,
    purchaseId,
  });

  if (initial.status === 'ok') {
    const fulfilled = purchaseFulfillmentPayloadSchema.safeParse(initial.payload);
    if (!fulfilled.success) {
      logger.error({ requestId, state: 'error' }, 'Invalid fulfillment payload');
      return;
    }
    console.log(fulfilled.data.deliverableUrl);
    return;
  }

  if (initial.status !== 'payment_required') {
    logger.error({ requestId, state: 'error' }, 'Unexpected response from merchant');
    return;
  }

  const paymentRequired = paymentRequiredPayloadSchema.safeParse(initial.payload);
  if (!paymentRequired.success) {
    logger.error({ requestId, state: 'error' }, 'Invalid payment requirements');
    return;
  }

  logger.info({ requestId, purchaseId, state: 'paying' });
  const paymentPayload = await createPaymentPayload(
    paymentRequired.data,
    config.wallet as unknown as Parameters<typeof createPaymentPayload>[1],
  );

  const retryId = uuidv4();
  const finalResponse = await purchase(config.merchantBaseUrl, retryId, {
    productId: PRODUCT_ID,
    purchaseId,
    payment: paymentPayload,
  });

  if (finalResponse.status !== 'ok') {
    logger.error({ requestId: retryId, state: 'error' }, 'Purchase failed');
    return;
  }

  const fulfillment = purchaseFulfillmentPayloadSchema.safeParse(finalResponse.payload);
  if (!fulfillment.success) {
    logger.error({ requestId: retryId, state: 'error' }, 'Invalid fulfillment payload');
    return;
  }

  logger.info({ requestId: retryId, purchaseId, state: 'fulfilled' });
  console.log(fulfillment.data.deliverableUrl);
}

async function main() {
  const [, , command, ...args] = process.argv;

  switch (command) {
    case 'list':
      await handleList();
      break;
    case 'qa':
      await handleQa(args);
      break;
    case 'buy':
      await handleBuy(args);
      break;
    default:
      console.log('Usage: list | qa "question" | buy [--purchase-id <uuid>]');
  }
}

main().catch((error) => {
  logger.error({ state: 'error', message: error instanceof Error ? error.message : error });
  process.exit(1);
});
