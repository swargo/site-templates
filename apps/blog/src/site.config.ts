import { defineSite } from '@site-templates/site-kit';

export const site = defineSite({
  name: 'The Journal',
  description: 'Notes, guides and stories.',
  brand: 'basis',
  nav: [{ label: 'All posts', href: '/' }],
});

export const blog = {
  postsPerPage: 9,
};
