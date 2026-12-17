'use client';

import { ButtonLink } from '@site-templates/site-kit/links';
import { Alert, Button, CartLineItem, EmptyState, OrderSummary, Skeleton, Stack, tokens } from '@swargo/design-system';
import { ShoppingBagIcon } from '@swargo/design-system/icons/ShoppingBagIcon';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useCart } from '@/components/CartProvider';
import { orderTotals } from '@/lib/pricing';
import { store } from '@/store.config';
import { startCheckout } from './actions';
import styles from './CartView.module.css';

export function CartView() {
  const { lines, ready, subtotal, setQuantity, remove } = useCart();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Placeholder rows while the saved cart is read from the browser.
  if (!ready) {
    return (
      <Stack gap={4} aria-busy="true">
        <Skeleton shape="block" height={tokens.space[24]} />
        <Skeleton shape="block" height={tokens.space[24]} />
      </Stack>
    );
  }

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBagIcon}
        title="Your cart is empty"
        description="Find something you love and it will show up here."
        action={<ButtonLink href="/products">Shop all products</ButtonLink>}
        bordered
      />
    );
  }

  const { shipping, total } = orderTotals(subtotal);
  const checkout = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await startCheckout(lines.map(({ productId, options, quantity }) => ({ productId, options, quantity })));
      if ('url' in result && result.url) router.push(result.url);
      else setError(result.error);
    });

  return (
    <div className={styles.layout}>
      <Stack as="ul" gap={4}>
        {lines.map((line) => (
          <CartLineItem
            key={line.key}
            as="li"
            title={line.title}
            href={`/products/${line.slug}`}
            image={line.image}
            options={line.options}
            price={{ amount: line.price * line.quantity }}
            quantity={line.quantity}
            maxQuantity={99}
            onQuantityChange={(q) => setQuantity(line.key, q)}
            onRemove={() => remove(line.key)}
            linkAs={Link}
          />
        ))}
      </Stack>
      <OrderSummary
        headingLevel={2}
        lines={[
          { label: 'Subtotal', amount: subtotal },
          {
            label: shipping ? `Shipping (free over $${store.freeShippingThreshold})` : 'Shipping',
            amount: shipping || 'Free',
          },
        ]}
        total={total}
        currency={store.currency}
      >
        <Stack gap={3}>
          {error && <Alert tone="danger">{error}</Alert>}
          <Button size="lg" fullWidth onClick={checkout} disabled={pending}>
            {pending ? 'Starting checkout…' : 'Check out'}
          </Button>
        </Stack>
      </OrderSummary>
    </div>
  );
}
