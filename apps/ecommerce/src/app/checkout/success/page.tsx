import { ButtonLink } from '@site-templates/site-kit/links';
import { Container, EmptyState } from '@swargo/design-system';
import { CircleCheckIcon } from '@swargo/design-system/icons/CircleCheckIcon';
import type { Metadata } from 'next';
import { ClearCart } from './ClearCart';

export const metadata: Metadata = { title: 'Order placed', robots: { index: false } };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return (
    <Container width="narrow" paddingBlock={{ smui: 12, lgui: 20 }}>
      <ClearCart />
      <EmptyState
        icon={CircleCheckIcon}
        headingLevel={1}
        title="Thank you for your order"
        description={
          demo
            ? 'This is the demo checkout: no payment was taken. Connect a payment provider in src/lib/checkout.ts.'
            : 'A receipt is on its way to your inbox.'
        }
        action={<ButtonLink href="/products">Keep shopping</ButtonLink>}
      />
    </Container>
  );
}
