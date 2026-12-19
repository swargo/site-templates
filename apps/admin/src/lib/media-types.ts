/** Upload rules shared by the browser (MediaUploader) and the server. No server-only code. */

import { field, z } from '@site-templates/shared/validation';

/** The alt text form field. */
export const altSchema = z.object({ alt: field.altText });

/** Accepted image types and the extension each is saved with. */
export const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
} as const;

export type ImageType = keyof typeof EXTENSIONS;
export const IMAGE_TYPES = Object.keys(EXTENSIONS) as ImageType[];
export const isImageType = (type: string): type is ImageType => type in EXTENSIONS;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const TOO_BIG = 'Images must be 10 MB or smaller.';
export const ALLOWED_TYPES_TEXT = 'JPEG, PNG, WebP, AVIF or GIF';
