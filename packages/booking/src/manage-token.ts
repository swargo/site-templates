import { readToken, signToken } from '@site-templates/auth/secret';
import { FEATURES } from '@site-templates/site-kit/features';

/*
 * The private link in a customer's confirmation (/scheduler/manage/<token>), where they can
 * cancel or reschedule. The token is the booking's id signed with the app secret, so it
 * can't be guessed or altered, and nothing extra is stored. It stops working once the
 * booking is past the cancellation cut-off (checked when it's used).
 */

const createManageToken = (bookingId: string) => signToken('booking-manage', bookingId);

/** The booking id a token is for, or undefined if it's forged or mangled. */
export const readManageToken = (token: string) => readToken('booking-manage', token);

/** A booking's manage page, within the scheduler app (/manage/<token>). */
export const managePath = (bookingId: string) => `/manage/${createManageToken(bookingId)}`;

/** Its calendar file (.ics), behind the same token, within the scheduler app. */
export const calendarPath = (bookingId: string) => `${managePath(bookingId)}/calendar.ics`;

/** The full link to manage a booking. `origin` is the site's, like https://acme.com. */
export const manageUrl = (origin: string, bookingId: string) => `${origin}${FEATURES.scheduling.path}${managePath(bookingId)}`;

/** The full link to a booking's calendar file. */
export const calendarFileUrl = (origin: string, bookingId: string) => `${origin}${FEATURES.scheduling.path}${calendarPath(bookingId)}`;
