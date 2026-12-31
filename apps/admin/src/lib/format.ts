import { clientConfig } from '@site-templates/site-kit/config';

const { timeZone } = clientConfig;
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone });
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone });

/** "Dec 17, 2026", in the business's time zone. */
export const formatDate = (value: Date) => date.format(value);
/** "Dec 17, 2026, 3:04 PM", in the business's time zone. */
export const formatDateTime = (value: Date) => dateTime.format(value);
