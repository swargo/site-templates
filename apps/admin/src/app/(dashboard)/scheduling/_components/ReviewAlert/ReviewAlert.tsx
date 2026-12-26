import { TextLink } from '@site-templates/site-kit/links';
import { Alert } from '@swargo/design-system';

/** How many upcoming bookings are with someone removed or without a login (`countBookingsToReview`), if any. */
export function ReviewAlert({ count, link = true }: { count: number; link?: boolean }) {
  if (!count) return null;
  return (
    <Alert
      tone="warning"
      title={`${count} upcoming ${count === 1 ? 'booking needs' : 'bookings need'} someone new`}
      action={link && <TextLink href="/scheduling/bookings?filter=review">Review them</TextLink>}
    >
      The person they’re with was removed or no longer has a login. Move each one to someone else, at the same time if anyone is free, or reschedule or cancel it.
    </Alert>
  );
}
