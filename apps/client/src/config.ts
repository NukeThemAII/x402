import dotenv from 'dotenv';
import { z } from 'zod';
import { Wallet } from 'ethers';
import { DEFAULT_FACILITATOR_URL, RPC_URL } from '@a2a-x402/shared';

dotenv.config();

const envSchema = z.object({
  MERCHANT_BASE_URL: z.string().default('http://localhost:4021'),
  CLIENT_PRIVATE_KEY: z.string().min(1, 'CLIENT_PRIVATE_KEY is required'),
  RPC_URL: z.string().default(RPC_URL),
  FACILITATOR_URL: z.string().default(DEFAULT_FACILITATOR_URL),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const message = parsed.error.issues.map((issue) => issue.message).join(', ');
  throw new Error(`Invalid environment configuration: ${message}`);
}

const env = parsed.data;
const wallet = new Wallet(env.CLIENT_PRIVATE_KEY);

export const config = {
  merchantBaseUrl: env.MERCHANT_BASE_URL,
  rpcUrl: env.RPC_URL,
  facilitatorUrl: env.FACILITATOR_URL,
  logLevel: env.LOG_LEVEL,
  wallet,
};
