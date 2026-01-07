import fs from 'node:fs/promises';
import path from 'node:path';

export type OrderStatus = 'payment_required' | 'verified' | 'settled' | 'fulfilled';

export type OrderRecord = {
  purchaseId: string;
  productId: string;
  status: OrderStatus;
  txHash?: string;
  receiptNetwork?: string;
  createdAt: string;
  updatedAt: string;
};

type PersistedOrders = {
  orders: OrderRecord[];
};

export class OrderStore {
  private orders = new Map<string, OrderRecord>();
  private storePath?: string;

  constructor(storePath?: string) {
    this.storePath = storePath;
  }

  async init(): Promise<void> {
    if (!this.storePath) {
      return;
    }

    try {
      const data = await fs.readFile(this.storePath, 'utf8');
      const parsed = JSON.parse(data) as PersistedOrders;
      parsed.orders.forEach((order) => {
        this.orders.set(order.purchaseId, order);
      });
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== 'ENOENT') {
        throw err;
      }
    }
  }

  get(purchaseId: string): OrderRecord | undefined {
    return this.orders.get(purchaseId);
  }

  async upsert(order: OrderRecord): Promise<void> {
    this.orders.set(order.purchaseId, order);
    await this.persist();
  }

  private async persist(): Promise<void> {
    if (!this.storePath) {
      return;
    }

    const dir = path.dirname(this.storePath);
    await fs.mkdir(dir, { recursive: true });

    const payload: PersistedOrders = {
      orders: Array.from(this.orders.values()),
    };

    await fs.writeFile(this.storePath, JSON.stringify(payload, null, 2), 'utf8');
  }
}
