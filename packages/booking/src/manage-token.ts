import { readToken, signToken } from '@site-templates/auth/secret';
import { FEATURES } from '@site-templates/site-kit/features';

/*
 * The private link in a customer's confirmation (/scheduler/manage/<token>), where they can
 * cancel or reschedule. The token is the booking's id signed with the app secret, so it
 * can't be guessed or altered, and nothing extra is stored. It stops working once the
 * booking is past the cancellation cut-off (checked when it's used).
 */

export const createManageToken = (bookingId: string) => signToken('booking-manage', bookingId);

/** The booking id a token is for, or undefined if it's forged or mangled. */
export const readManageToken = (token: string) => readToken('booking-manage', token);

/** The full link to manage a booking. `origin` is the site's, like https://acme.com. */
export const manageUrl = (origin: string, bookingId: string) => `${origin}${FEATURES.scheduling.path}/manage/${createManageToken(bookingId)}`;
