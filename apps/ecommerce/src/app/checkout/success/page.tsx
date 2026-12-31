import { confirmCheckout } from '@site-templates/shop';
import { fromCents } from '@site-templates/shared/money';
import { ButtonLink } from '@site-templates/site-kit/links';
import { Container, EmptyState, OrderSummary, Stack } from '@swargo/design-system';
import { CircleCheckIcon } from '@swargo/design-system/icons/CircleCheckIcon';
import type { Metadata } from 'next';
import { ClearCart } from './_components/ClearCart';

export const metadata: Metadata = { title: 'Order placed', robots: { index: false } };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ demo?: string; session_id?: string }> }) {
  const { demo, session_id } = await searchParams;
  const order = session_id ? await confirmCheckout(session_id) : undefined;
  // Paid orders have their final amounts (shipping and tax) from Stripe.
  const paid = order?.paymentStatus === 'paid';

  return (
    <Container width="narrow" paddingBlock={{ smui: 12, lgui: 20 }}>
      <ClearCart />
      <Stack gap={8}>
        <EmptyState
          icon={CircleCheckIcon}
          headingLevel={1}
          title={order ? `Thank you for your order #${order.number}` : 'Thank you for your order'}
          description={
            demo
              ? 'This is the demo checkout: no payment was taken. Add a Stripe key to take real payments.'
              : 'A receipt from Stripe is on its way to your inbox.'
          }
          action={<ButtonLink href="/products">Keep shopping</ButtonLink>}
        />
        {order && (
          <OrderSummary
            headingLevel={2}
            title="Your order"
            lines={[
              ...order.lines.map((l) => ({
                label: `${l.quantity} × ${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`,
                amount: fromCents(l.lineTotal),
              })),
              { label: 'Subtotal', amount: fromCents(order.subtotal) },
              ...(paid
                ? [
                    { label: 'Shipping', amount: order.shipping ? fromCents(order.shipping) : 'Free' },
                    { label: 'Tax', amount: fromCents(order.tax) },
                  ]
                : [{ label: 'Shipping and tax', amount: 'On your receipt' }]),
            ]}
            total={fromCents(paid ? order.total : order.subtotal)}
            totalLabel={paid ? 'Total' : 'Total before shipping and tax'}
            currency={order.currency}
          />
        )}
      </Stack>
    </Container>
  );
}
