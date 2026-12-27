import { describe, it, expect } from 'vitest';
import { calculateKPIs, calculateProductMetrics } from '@/lib/metrics';
import { calculateRFM } from '@/lib/rfm';
import { initDB, loadTransactionsToDB, runQuery } from '@/lib/sql';
import type { Transaction } from '@/lib/types';

const tx = (overrides: Record<string, unknown> = {}) => ({
  transaction_id: 'T1', transaction_date: '2024-12-01', customer_id: 'C1', customer_name: 'Test',
  product_id: 'P1', product_name: 'Item', category: 'Books', quantity: 1, unit_price: 100,
  customer_age: 30, customer_gender: 'Male', customer_city: 'X', customer_state: 'X', customer_segment: 'Consumer',
  subcategory: 'Fiction', brand: 'B', cost_amount: 80, payment_method: 'Card', sales_channel: 'Online',
  store_id: 'S1', store_type: 'Flagship', region: 'East', customer_rating: 4,
  discount_percent: 0, sales_amount: 100, profit_amount: 20, returned: 0, ...overrides,
}) as unknown as Transaction;

describe('regressions', () => {
  it('counts returns stored as 0/1', () => {
    const data = [tx({ returned: 1 }), tx({ transaction_id: 'T2' }), tx({ transaction_id: 'T3' }), tx({ transaction_id: 'T4' })];
    expect(calculateKPIs(data).find((k) => k.label === 'Return Rate')!.value).toBe(0.25);
    expect(calculateProductMetrics(data)[0].returnRate).toBe(0.25);
  });

  it("labels lapsed top customers as Can't Lose", () => {
    // C10 buys most often and spends most, but has the oldest last purchase.
    const data = Array.from({ length: 10 }, (_, i) => i + 1).flatMap((c) =>
      Array.from({ length: c }, () => tx({ customer_id: `C${c}`, transaction_date: `2024-${String(13 - c).padStart(2, '0')}-01` })));
    expect(calculateRFM(data).find((r) => r.customer_id === 'C10')!.segment).toBe("Can't Lose");
  });

  it('replaces SQL rows instead of appending on reload', async () => {
    await initDB();
    loadTransactionsToDB([tx(), tx({ transaction_id: 'T2' })]);
    loadTransactionsToDB([tx(), tx({ transaction_id: 'T2' })]);
    expect(runQuery('SELECT COUNT(*) FROM transactions').rows[0][0]).toBe(2);
  });
});
