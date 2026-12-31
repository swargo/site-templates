'use client';

import { clientConfig } from '@site-templates/site-kit/config';
import { shopConfig } from '@site-templates/shop/config';
import { fromCents } from '@site-templates/shared/money';
import { ButtonLink } from '@site-templates/site-kit/links';
import { Alert, Button, CartLineItem, EmptyState, OrderSummary, Skeleton, Stack, tokens } from '@swargo/design-system';
import { ShoppingBagIcon } from '@swargo/design-system/icons/ShoppingBagIcon';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useCart } from '@/components/CartProvider';
import { startCheckout } from '../../actions';
import styles from './CartView.module.css';

export function CartView() {
  const { lines, ready, subtotal, setQuantity, remove } = useCart();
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

  const checkout = () =>
    startTransition(async () => {
      setError(undefined);
      // On success the action redirects (to Stripe); it only returns when there's an error.
      const { error } = await startCheckout(lines.map(({ variantId, quantity }) => ({ variantId, quantity })));
      setError(error);
    });

  return (
    <div className={styles.layout}>
      <Stack as="ul" gap={4}>
        {lines.map((line) => (
          <CartLineItem
            key={line.variantId}
            as="li"
            title={line.title}
            href={`/products/${line.slug}`}
            image={line.image}
            options={line.options}
            price={{ amount: fromCents(line.price * line.quantity), currency: clientConfig.currency }}
            quantity={line.quantity}
            maxQuantity={shopConfig.maxQuantity}
            onQuantityChange={(q) => setQuantity(line.variantId, q)}
            onRemove={() => remove(line.variantId)}
            linkAs={Link}
          />
        ))}
      </Stack>
      <OrderSummary
        headingLevel={2}
        lines={[
          { label: 'Subtotal', amount: fromCents(subtotal) },
          { label: 'Shipping and tax', amount: 'At checkout' },
        ]}
        total={fromCents(subtotal)}
        currency={clientConfig.currency}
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
