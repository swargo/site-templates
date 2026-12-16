import type { ImageData } from '@swargo/design-system';

export interface ProductOption {
  /** e.g. "Size" */
  name: string;
  values: { value: string; label: string; color?: string; soldOut?: boolean }[];
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  vendor?: string;
  price: number;
  compareAt?: number;
  images: ImageData[];
  options: ProductOption[];
  rating?: { value: number; count: number };
  badge?: { label: string; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' };
  soldOut?: boolean;
}

/** A line in the cart, keyed by product and chosen options. */
export interface CartLine {
  key: string;
  productId: string;
  slug: string;
  title: string;
  image?: ImageData;
  /** Price when added; checkout always re-prices from the catalog. */
  price: number;
  options: { label: string; value: string }[];
  quantity: number;
}
