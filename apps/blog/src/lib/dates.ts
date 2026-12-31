import { clientConfig } from '@site-templates/site-kit/config';

const { timeZone } = clientConfig;
const long = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone });
const medium = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone });

/** "December 31, 2026", in the business's time zone: the date on a post. */
export const postDate = (value: Date | string) => long.format(new Date(value));

/** "Dec 31, 2026", in the business's time zone: BlogCard's own style, which can't take a zone yet. */
export const cardDate = (value: Date | string) => medium.format(new Date(value));
