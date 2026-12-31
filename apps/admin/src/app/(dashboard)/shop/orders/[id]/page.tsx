import { getOrder } from '@site-templates/shop';
import { fromCents } from '@site-templates/shared/money';
import { TextLink } from '@site-templates/site-kit/links';
import { Alert, Button, Card, Field, Heading, Input, OrderSummary, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { isUuid } from '@site-templates/shared/validation';
import { notFound } from 'next/navigation';
import { formatDateTime } from '@/lib/format';
import { requireArea } from '@/lib/session';
import { fulfillAction, resolveAction, unfulfillAction } from '../actions';
import { OrderStatus } from '../_components/OrderStatus';

export const metadata: Metadata = { title: 'Order' };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('shop');
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const order = await getOrder(id);
  if (!order) notFound();
  const a = order.shippingAddress;

  return (
    <Stack gap={6}>
      <Stack gap={2}>
        <Heading level={1}>Order #{order.number}</Heading>
        <Text tone="muted">
          {formatDateTime(order.paidAt ?? order.createdAt)} · <OrderStatus order={order} />
        </Text>
      </Stack>

      {order.needsAttention && (
        <Alert tone="danger" title="Needs attention">
          <Stack gap={3}>
            <Text>{order.needsAttention}</Text>
            <form action={resolveAction.bind(null, order.id)}>
              <Button type="submit" variant="secondary" size="sm">
                Mark as dealt with
              </Button>
            </form>
          </Stack>
        </Alert>
      )}

      <OrderSummary
        headingLevel={2}
        title="Items"
        lines={[
          ...order.lines.map((l) => ({
            label: `${l.quantity} × ${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}${l.sku ? ` · ${l.sku}` : ''}`,
            amount: fromCents(l.lineTotal),
          })),
          { label: 'Subtotal', amount: fromCents(order.subtotal) },
          { label: 'Shipping', amount: order.shipping ? fromCents(order.shipping) : 'Free' },
          { label: 'Tax', amount: fromCents(order.tax) },
        ]}
        total={fromCents(order.total)}
        currency={order.currency}
      />

      <Card title="Customer" headingLevel={2}>
        <Stack gap={1}>
          <Text>{order.name}</Text>
          {order.email && <TextLink href={`mailto:${order.email}`} native>{order.email}</TextLink>}
          {a && (
            <Text as="div">
              {[a.line1, a.line2, [a.city, a.state, a.postalCode].filter(Boolean).join(', '), a.country].filter(Boolean).map((line) => (
                <div key={line}>{line}</div>
              ))}
            </Text>
          )}
        </Stack>
      </Card>

      <Card title="Shipping" headingLevel={2}>
        {order.paymentStatus !== 'paid' ? (
          <Text tone="muted">{order.paymentStatus === 'refunded' ? 'Refunded: nothing to ship.' : 'Not paid yet.'}</Text>
        ) : order.fulfillmentStatus === 'fulfilled' ? (
          <Stack gap={3}>
            <Text>Shipped{order.trackingNumber ? `, tracking number ${order.trackingNumber}` : ''}.</Text>
            <form action={unfulfillAction.bind(null, order.id)}>
              <Button type="submit" variant="ghost" size="sm">
                Mark as not shipped
              </Button>
            </form>
          </Stack>
        ) : (
          <form action={fulfillAction.bind(null, order.id)}>
            <Stack gap={4}>
              <Field label="Tracking number" hint="Optional.">
                <Input name="trackingNumber" maxLength={100} autoComplete="off" />
              </Field>
              <div>
                <Button type="submit">Mark as shipped</Button>
              </div>
            </Stack>
          </form>
        )}
      </Card>

      {order.stripeUrl && (
        <Text>
          Refunds and receipts are handled in Stripe:{' '}
          <TextLink href={order.stripeUrl} native>
            view this payment in Stripe
          </TextLink>
          .
        </Text>
      )}
    </Stack>
  );
}
