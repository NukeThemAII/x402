import dotenv from 'dotenv';
import { z } from 'zod';
import { Wallet } from 'ethers';
import { DEFAULT_FACILITATOR_URL, RPC_URL } from '@a2a-x402/shared';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('4021'),
  MERCHANT_PRIVATE_KEY: z.string().min(1, 'MERCHANT_PRIVATE_KEY is required'),
  MERCHANT_RECEIVE_ADDRESS: z.string().optional(),
  RPC_URL: z.string().default(RPC_URL),
  FACILITATOR_URL: z.string().default(DEFAULT_FACILITATOR_URL),
  LOG_LEVEL: z.string().default('info'),
  ORDERS_STORE_PATH: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const message = parsed.error.issues.map((issue) => issue.message).join(', ');
  throw new Error(`Invalid environment configuration: ${message}`);
}

const env = parsed.data;
const wallet = new Wallet(env.MERCHANT_PRIVATE_KEY);

export const config = {
  port: Number(env.PORT),
  rpcUrl: env.RPC_URL,
  facilitatorUrl: env.FACILITATOR_URL,
  logLevel: env.LOG_LEVEL,
  ordersStorePath: env.ORDERS_STORE_PATH,
  merchantWallet: wallet,
  receiveAddress: env.MERCHANT_RECEIVE_ADDRESS ?? wallet.address,
};
