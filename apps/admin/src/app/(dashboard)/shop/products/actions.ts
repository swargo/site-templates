'use server';

import { adjustStock, deleteProduct, saveProduct, type SaveProductResult } from '@site-templates/shop';
import type { ProductInput } from '@site-templates/shop/schema';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireArea } from '@/lib/session';

/** Creates a product (no id) or saves changes to one. The browser checked already; this checks again. */
export async function saveProductAction(input: ProductInput, id?: string): Promise<SaveProductResult> {
  const user = await requireArea('shop');
  const result = await saveProduct(input, { id, userId: user.id });
  if (result.ok) revalidatePath('/shop/products', 'layout');
  return result;
}

export async function deleteProductAction(id: string) {
  await requireArea('shop');
  const result = await deleteProduct(id);
  if (!result.ok) return result;
  revalidatePath('/shop/products', 'layout');
  redirect('/shop/products');
}

export async function adjustStockAction(input: { variantId: string; change: string; reason: string; note: string }) {
  const user = await requireArea('shop');
  const result = await adjustStock(input, user.id);
  if (result.ok) revalidatePath('/shop/products', 'layout');
  return result;
}
