import { Footer } from '@swargo/design-system';
import Link from 'next/link';
import type { SiteConfig } from './site-config';

export function SiteFooter({ site }: { site: SiteConfig }) {
  return (
    <Footer
      logo={site.name}
      tagline={site.footer?.tagline ?? site.description}
      columns={site.footer?.columns}
      legal={`© ${new Date().getFullYear()} ${site.name}`}
      linkAs={Link}
    />
  );
}
