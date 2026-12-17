import type { BrandName } from '@swargo/design-system';
import { IBM_Plex_Mono, Inter } from 'next/font/google';

/*
 * Fonts per brand. A brand file in the design system names its fonts as CSS variables
 * (e.g. fonts.body = 'var(--font-body), system-ui, sans-serif'); this file loads the files
 * for them. next/font needs every font declared here at build time, so adding a client
 * whose brand uses new fonts means adding loaders below and an entry in `brandFonts`.
 */

// Basis (the default): Inter 400/500/600 and IBM Plex Mono 400.
const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
// Mono is rarely above the fold: don't preload it.
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: '400', variable: '--font-mono', preload: false });

const defaultFonts = [inter, plexMono];

// Example for a client brand with its own fonts:
//   const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-heading', display: 'swap' });
//   ...and in brandFonts:  acme: [inter, fraunces, plexMono],
const brandFonts: Partial<Record<BrandName, { variable: string }[]>> = {};

/** The class names that set this brand's font variables; put them on <html>. */
export function fontClassNames(brand: BrandName) {
  return (brandFonts[brand] ?? defaultFonts).map((f) => f.variable).join(' ');
}
