import { Container, EmptyState } from '@swargo/design-system';
import { ShoppingBagIcon } from '@swargo/design-system/icons/ShoppingBagIcon';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Shop' };

// Placeholder: this section is built in a later phase (see README).
export default async function ShopAdminPage() {
  await requireUser();
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <EmptyState
        icon={ShoppingBagIcon}
        headingLevel={1}
        title="Shop management is coming soon"
        description="Products, variants, stock levels and orders will be managed here, with payments through Stripe."
        bordered
      />
    </Container>
  );
}
