/*
 * The storefront's product types and helpers. No server code, so browser components
 * (the option picker, the cart) can import them.
 */

export interface CatalogImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  /** Shown when this variant is chosen. */
  variantId?: string;
}

export interface CatalogOption {
  id: string;
  name: string;
  values: { id: string; label: string; swatch?: string }[];
}

export interface CatalogVariant {
  id: string;
  price: number;
  compareAtPrice?: number;
  available: boolean;
  /** One value id per option, in option order. */
  optionValueIds: string[];
}

export interface CatalogProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  vendor?: string;
  badge?: string;
  seoTitle?: string;
  seoDescription?: string;
  images: CatalogImage[];
  options: CatalogOption[];
  variants: CatalogVariant[];
  /** The lowest variant price, and its compare-at price when on sale. */
  price: number;
  compareAtPrice?: number;
  /** True when the variants don't all cost the same, so cards can say "From". */
  priceVaries: boolean;
  soldOut: boolean;
}

/** The variant matching chosen option values (one id per option), if it exists. */
export function findVariant(product: Pick<CatalogProduct, 'variants'>, optionValueIds: string[]) {
  return product.variants.find((v) => v.optionValueIds.every((id, i) => id === optionValueIds[i]));
}
