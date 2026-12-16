import { defineSite } from '@site-templates/site-kit';

export const site = defineSite({
  name: 'Studio Scheduler',
  description: 'Book a session online in under a minute.',
  brand: 'basis',
  nav: [
    { label: 'Services', href: '/#services' },
    { label: 'Book', href: '/book' },
  ],
  footer: {
    columns: [
      {
        title: 'Booking',
        links: [
          { label: 'Services', href: '/#services' },
          { label: 'Book a session', href: '/book' },
        ],
      },
    ],
  },
});
