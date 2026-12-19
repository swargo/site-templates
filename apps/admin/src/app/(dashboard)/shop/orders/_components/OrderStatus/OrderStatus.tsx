import type { Order } from '@site-templates/db/schema';
import { Badge } from '@swargo/design-system';

/** Payment and shipping status as badges. */
export function OrderStatus({ order }: { order: Pick<Order, 'paymentStatus' | 'fulfillmentStatus' | 'needsAttention'> }) {
  return (
    <>
      {order.paymentStatus === 'refunded' ? (
        <Badge tone="warning">Refunded</Badge>
      ) : order.fulfillmentStatus === 'fulfilled' ? (
        <Badge tone="success">Shipped</Badge>
      ) : (
        <Badge tone="primary">To ship</Badge>
      )}{' '}
      {order.needsAttention && <Badge tone="danger">Needs attention</Badge>}
    </>
  );
}
