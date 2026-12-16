'use server';

import { revalidatePath } from 'next/cache';
import { bookings } from '@/lib/store';

export async function cancelBooking(id: string) {
  await bookings.cancel(id);
  // Hook point: notify the client that their booking was cancelled.
  revalidatePath('/admin', 'layout');
}
