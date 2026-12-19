'use client';

import { shopConfig } from '@site-templates/shop/config';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartLine } from '@/lib/types';

// v2: lines are variants (v1 carts, from the sample catalog, are left behind).
const STORAGE_KEY = 'cart:v2';

interface CartContextValue {
  lines: CartLine[];
  /** False until the saved cart has been read from the browser. */
  ready: boolean;
  count: number;
  subtotal: number;
  add(line: CartLine): void;
  setQuantity(variantId: string, quantity: number): void;
  remove(variantId: string): void;
  clear(): void;
}

const CartContext = createContext<CartContextValue | null>(null);

/** The cart, kept in localStorage so it survives reloads without accounts or a database. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      // Reading browser storage after hydration is the intended use of an effect here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved)) setLines(saved);
    } catch {
      // A corrupt saved cart just starts empty.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const add = useCallback((line: CartLine) => {
    setLines((current) => {
      const existing = current.find((l) => l.variantId === line.variantId);
      if (!existing) return [...current, line];
      return current.map((l) =>
        l.variantId === line.variantId ? { ...l, quantity: Math.min(shopConfig.maxQuantity, l.quantity + line.quantity) } : l,
      );
    });
  }, []);
  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setLines((current) => current.map((l) => (l.variantId === variantId ? { ...l, quantity } : l)));
  }, []);
  const remove = useCallback((variantId: string) => setLines((current) => current.filter((l) => l.variantId !== variantId)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [lines, ready, add, setQuantity, remove, clear],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const cart = use(CartContext);
  if (!cart) throw new Error('useCart must be used inside <CartProvider>');
  return cart;
}
