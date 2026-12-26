'use client';

import { Dialog, IconButton } from '@swargo/design-system';
import { ShoppingCartPlusIcon } from '@swargo/design-system/icons/ShoppingCartPlusIcon';
import { useState } from 'react';
import { useAddToCart } from '@/hooks/useAddToCart';
import type { CartProduct } from '@/lib/types';
import { AddToCart } from '../AddToCart';

/** A product card's add button: straight into the cart, or its options in a dialog first. */
export function QuickAdd({ product }: { product: CartProduct }) {
  const addToCart = useAddToCart();
  const [choosing, setChoosing] = useState(false);
  const hasOptions = product.options.length > 0;
  return (
    <>
      <IconButton
        icon={ShoppingCartPlusIcon}
        label={hasOptions ? `Choose options for ${product.title}` : `Add ${product.title} to cart`}
        size="sm"
        onClick={() => (hasOptions ? setChoosing(true) : addToCart(product, []))}
      />
      {choosing && (
        <Dialog title={product.title} open onOpenChange={setChoosing}>
          <AddToCart product={product} onAdded={() => setChoosing(false)} />
        </Dialog>
      )}
    </>
  );
}
