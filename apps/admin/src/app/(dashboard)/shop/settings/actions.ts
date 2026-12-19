'use server';

import { deleteShippingRate, saveShippingRate, saveShipToCountries } from '@site-templates/shop';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/session';

export async function saveShippingRateAction(id: string | undefined, form: FormData) {
  await requireAdmin();
  const result = await saveShippingRate(form, id);
  if (result.ok) revalidatePath('/shop/settings');
  return result;
}

export async function deleteShippingRateAction(id: string) {
  await requireAdmin();
  await deleteShippingRate(id);
  revalidatePath('/shop/settings');
}

export async function saveShipToAction(form: FormData) {
  await requireAdmin();
  const result = await saveShipToCountries(form);
  if (result.ok) revalidatePath('/shop/settings');
  return result;
}
