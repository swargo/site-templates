import '@swargo/design-system/styles.css';
import { DSProvider, Toaster } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { bodyFont, monoFont } from './fonts';
import type { SiteConfig } from './site-config';

/**
 * The <html>/<body> of every template: the design system's base styles, the client's
 * brand and its fonts. Use it as the whole body of app/layout.tsx.
 */
export function SiteRoot({ site, children }: { site: SiteConfig; children: ReactNode }) {
  return (
    // The font classes must sit on <html>, where the brand's variables are set.
    <html lang="en" className={`${bodyFont.variable} ${monoFont.variable}`}>
      <body>
        <DSProvider brand={site.brand}>
          {children}
          <Toaster />
        </DSProvider>
      </body>
    </html>
  );
}
