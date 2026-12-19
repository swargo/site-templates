'use client';

import { IconButton } from '@swargo/design-system';
import { ShoppingBagIcon } from '@swargo/design-system/icons/ShoppingBagIcon';
import { useRouter } from 'next/navigation';
import { useCart } from '../CartProvider';

export function CartButton() {
  const { count } = useCart();
  const router = useRouter();
  return (
    <IconButton
      icon={ShoppingBagIcon}
      label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart'}
      badge={count || undefined}
      variant="ghost"
      onClick={() => router.push('/cart')}
    />
  );
}
