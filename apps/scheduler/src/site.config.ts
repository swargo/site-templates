import { defineSite } from '@site-templates/site-kit';

export const site = defineSite({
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
          { label: 'Book an appointment', href: '/book' },
        ],
      },
    ],
  },
});
