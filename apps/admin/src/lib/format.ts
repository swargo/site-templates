const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** "Dec 17, 2026". */
export const formatDate = (value: Date) => date.format(value);
/** "Dec 17, 2026, 3:04 PM". */
export const formatDateTime = (value: Date) => dateTime.format(value);
