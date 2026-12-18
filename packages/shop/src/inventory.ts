import { and, eq, getDb, schema, sql } from '@site-templates/db';

type Db = ReturnType<typeof getDb>;
/** The database, or a transaction inside it. */
export type Executor = Pick<Db, 'update' | 'insert' | 'select' | 'delete'>;

export interface StockChange {
  variantId: string;
  /** Positive adds stock, negative removes it. */
  change: number;
  reason: (typeof schema.stockReason.enumValues)[number];
  note?: string;
  orderId?: string;
  userId?: string;
}

/**
 * Changes a variant's stock and records why. A removal only happens if enough is left,
 * so two shoppers can't both buy the last one. Returns false (and changes nothing) when
 * there isn't enough. Variants that don't track stock are left alone and return true.
 * Run inside a transaction together with whatever caused the change.
 */
export async function changeStock(db: Executor, { variantId, change, ...movement }: StockChange) {
  const v = schema.variants;
  const [updated] = await db
    .update(v)
    .set({ stock: sql`${v.stock} + ${change}` })
    .where(and(eq(v.id, variantId), eq(v.trackStock, true), sql`${v.stock} + ${change} >= 0`))
    .returning({ id: v.id });
  if (!updated) {
    const [variant] = await db.select({ trackStock: v.trackStock }).from(v).where(eq(v.id, variantId));
    return variant ? !variant.trackStock : false;
  }
  await db.insert(schema.stockMovements).values({ variantId, change, ...movement });
  return true;
}
