'use server';

import { resolveAttention, setFulfillment } from '@site-templates/shop';
import { revalidatePath } from 'next/cache';
import { requireArea } from '@/lib/session';

export async function fulfillAction(id: string, form: FormData) {
  await requireArea('shop');
  const tracking = String(form.get('trackingNumber') ?? '').trim().slice(0, 100);
  await setFulfillment(id, { fulfilled: true, trackingNumber: tracking });
  revalidatePath('/shop/orders', 'layout');
}

export async function unfulfillAction(id: string) {
  await requireArea('shop');
  await setFulfillment(id, { fulfilled: false });
  revalidatePath('/shop/orders', 'layout');
}

export async function resolveAction(id: string) {
  await requireArea('shop');
  await resolveAttention(id);
  revalidatePath('/shop/orders', 'layout');
}
