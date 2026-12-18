'use server';

import { deleteShippingRate, saveShippingRate, saveShipToCountries } from '@site-templates/shop';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/session';

export async function saveShippingRateAction(id: string | undefined, form: FormData) {
  await requireUser();
  const result = await saveShippingRate(form, id);
  if (result.ok) revalidatePath('/shop/settings');
  return result;
}

export async function deleteShippingRateAction(id: string) {
  await requireUser();
  await deleteShippingRate(id);
  revalidatePath('/shop/settings');
}

export async function saveShipToAction(form: FormData) {
  await requireUser();
  const result = await saveShipToCountries(form);
  if (result.ok) revalidatePath('/shop/settings');
  return result;
}
