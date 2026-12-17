import { defineSite, FEATURES, getClient, type Feature } from '@site-templates/site-kit';

const { features } = getClient();

export const site = defineSite({
  // The features are separate apps, so these are plain links (full page loads).
  nav: features.map((f) => ({ label: FEATURES[f].label, href: FEATURES[f].path })),
});

/** Home page cards. Starter copy: replace with the client's own words. */
const SECTIONS: Record<Feature, { description: string; links: { label: string; href: string }[] }> = {
  shop: {
    description: 'Browse our products and order online.',
    links: [{ label: 'Shop all', href: '/products' }],
  },
  blog: {
    description: 'News, stories and guides.',
    links: [{ label: 'Read the blog', href: '' }],
  },
  scheduling: {
    description: 'Pick a service and a time that suits you.',
    links: [{ label: 'Book now', href: '/book' }],
  },
};

/** One card per feature this site has; links are relative to the feature's path. */
export const sections = features.map((f) => ({
  title: FEATURES[f].label,
  href: FEATURES[f].path,
  description: SECTIONS[f].description,
  links: SECTIONS[f].links.map((l) => ({ ...l, href: FEATURES[f].path + l.href })),
}));
