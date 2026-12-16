import { defineSite } from '@site-templates/site-kit';

export const site = defineSite({
  name: 'Goods & Co.',
  description: 'Everyday goods, made to last.',
  brand: 'basis',
  nav: [
    { label: 'Shop all', href: '/products' },
    { label: 'Cart', href: '/cart' },
  ],
  footer: {
    columns: [
      { title: 'Shop', links: [{ label: 'All products', href: '/products' }] },
      { title: 'Help', links: [{ label: 'Your cart', href: '/cart' }] },
    ],
  },
});
