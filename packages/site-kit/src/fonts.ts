import { IBM_Plex_Mono, Inter } from 'next/font/google';

/**
 * Fonts for the default Basis brand: Inter (400, 500, 600) and IBM Plex Mono (400).
 * The brand file references them as var(--font-body) / var(--font-mono). If a client's
 * brand uses other fonts, load them here (or in the app) under the same variable names.
 */
export const bodyFont = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

// Mono is rarely above the fold: don't preload it.
export const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-mono',
  preload: false,
});
