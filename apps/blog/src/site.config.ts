import { defineSite } from '@site-templates/site-kit';

export const site = defineSite({
  nav: [
    { label: 'All posts', href: '/' },
    { label: 'Authors', href: '/authors' },
  ],
});

export const blog = {
  postsPerPage: 9,
};
