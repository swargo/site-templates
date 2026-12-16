'use client';

import { useEffect } from 'react';
import { useCart } from '@/components/CartProvider';

/** Empties the cart once the order is placed. */
export function ClearCart() {
  const { ready, clear } = useCart();
  useEffect(() => {
    if (ready) clear();
  }, [ready, clear]);
  return null;
}
