import { Badge } from '@swargo/design-system';

/** A booking's status as a badge. `needsReview`: see the booking package's `needsReview`. */
export function BookingStatus({ status, needsReview }: { status: 'confirmed' | 'cancelled'; needsReview?: boolean }) {
  if (status === 'cancelled') return <Badge tone="danger">Cancelled</Badge>;
  return needsReview ? <Badge tone="warning">Needs review</Badge> : <Badge tone="success">Confirmed</Badge>;
}
