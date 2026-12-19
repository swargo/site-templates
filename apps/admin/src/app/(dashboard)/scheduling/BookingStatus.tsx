import { Badge } from '@swargo/design-system';

/** A booking's status as a badge. */
export function BookingStatus({ status }: { status: 'confirmed' | 'cancelled' }) {
  return status === 'cancelled' ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="success">Confirmed</Badge>;
}
