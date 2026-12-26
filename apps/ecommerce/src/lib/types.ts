import type { CatalogProduct } from '@site-templates/shop/product';
import type { ImageData } from '@swargo/design-system';

/** A line in the browser's cart. Only variantId and quantity are sent to checkout. */
export interface CartLine {
  variantId: string;
  slug: string;
  title: string;
  /** The chosen options, e.g. [{ label: 'Color', value: 'Sage' }]. */
  options: { label: string; value: string }[];
  image?: ImageData;
  /** Cents, when added. Shown in the cart only: checkout re-prices from the database. */
  price: number;
  quantity: number;
}

/** What adding to the cart needs: a product without its page text, for lists. */
export type CartProduct = Omit<CatalogProduct, 'description' | 'seoTitle' | 'seoDescription'>;
