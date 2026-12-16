import { basePath } from '../base-path';
import type { Product } from './types';

/**
 * Where products come from. The template ships a sample catalog; for a client, implement
 * Catalog against their commerce backend or CMS and export it as `catalog`.
 */
export interface Catalog {
  list(): Promise<Product[]>;
  getBySlug(slug: string): Promise<Product | undefined>;
  getById(id: string): Promise<Product | undefined>;
}

const img = (slug: string, title: string) => [
  { src: `${basePath}/products/${slug}.svg`, alt: title },
  { src: `${basePath}/products/${slug}-alt.svg`, alt: `${title}, another view` },
];

const sizes = { name: 'Size', values: ['S', 'M', 'L', 'XL'].map((v) => ({ value: v, label: v })) };

const sample: Product[] = [
  {
    id: 'p1', slug: 'canvas-tote', title: 'Canvas Tote', vendor: 'Goods & Co.', price: 38,
    description: 'Heavyweight cotton canvas with an inside pocket. Carries a week of groceries.',
    images: img('canvas-tote', 'Canvas Tote'), options: [], rating: { value: 4.7, count: 128 },
    badge: { label: 'Bestseller', tone: 'primary' },
  },
  {
    id: 'p2', slug: 'linen-shirt', title: 'Linen Shirt', vendor: 'Goods & Co.', price: 89, compareAt: 110,
    description: 'Breathable washed linen, relaxed fit.',
    images: img('linen-shirt', 'Linen Shirt'), rating: { value: 4.5, count: 42 },
    options: [
      { name: 'Color', values: [{ value: 'sage', label: 'Sage', color: '#a8b8a0' }, { value: 'sand', label: 'Sand', color: '#d9c6a5' }] },
      { ...sizes, values: sizes.values.map((v) => (v.value === 'XL' ? { ...v, soldOut: true } : v)) },
    ],
  },
  {
    id: 'p3', slug: 'wool-beanie', title: 'Wool Beanie', vendor: 'Goods & Co.', price: 32,
    description: 'Merino wool rib knit. Warm, never itchy.',
    images: img('wool-beanie', 'Wool Beanie'), options: [], rating: { value: 4.8, count: 77 },
  },
  {
    id: 'p4', slug: 'ceramic-mug', title: 'Ceramic Mug', vendor: 'Goods & Co.', price: 24,
    description: 'Hand-glazed stoneware, 12 oz. Dishwasher safe.',
    images: img('ceramic-mug', 'Ceramic Mug'), options: [], badge: { label: 'New', tone: 'success' },
  },
  {
    id: 'p5', slug: 'leather-wallet', title: 'Leather Wallet', vendor: 'Goods & Co.', price: 65,
    description: 'Vegetable-tanned leather that darkens with use.',
    images: img('leather-wallet', 'Leather Wallet'), options: [], soldOut: true,
  },
  {
    id: 'p6', slug: 'cotton-socks', title: 'Cotton Socks (3 pack)', vendor: 'Goods & Co.', price: 18,
    description: 'Organic cotton, reinforced heel and toe.',
    images: img('cotton-socks', 'Cotton Socks'), options: [sizes],
  },
];

export const catalog: Catalog = {
  async list() {
    return sample;
  },
  async getBySlug(slug) {
    return sample.find((p) => p.slug === slug);
  },
  async getById(id) {
    return sample.find((p) => p.id === id);
  },
};
