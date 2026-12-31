import { clientConfig } from '@site-templates/site-kit/config';
import { fromCents } from '@site-templates/shared/money';
import type { CatalogProduct } from '@site-templates/shop/product';
import { CardGrid, ProductCard } from '@swargo/design-system';
import Link from 'next/link';
import type { CartProduct } from '@/lib/types';
import { QuickAdd } from '../QuickAdd';

/** Leaves the page text out of what goes to the browser. */
const forCart = ({ description, seoTitle, seoDescription, ...product }: CatalogProduct): CartProduct => product;

export function ProductGrid({ products, label, priorityRow = false }: { products: CatalogProduct[]; label: string; priorityRow?: boolean }) {
  return (
    <CardGrid size="md" label={label}>
      {products.map((product, i) => (
        <ProductCard
          key={product.id}
          href={`/products/${product.slug}`}
          title={product.title}
          vendor={product.vendor}
          image={product.images[0]}
          hoverImage={product.images[1]}
          imageRatio="1:1"
          price={{
            amount: fromCents(product.price),
            compareAt: product.compareAtPrice && fromCents(product.compareAtPrice),
            currency: clientConfig.currency,
            prefix: product.priceVaries ? 'From' : undefined,
          }}
          badge={product.badge ? { label: product.badge, tone: 'primary' } : undefined}
          soldOut={product.soldOut}
          swatches={product.options
            .flatMap((o) => o.values)
            .flatMap((v) => (v.swatch ? [{ color: v.swatch, label: v.label }] : []))}
          headingLevel={3}
          linkAs={Link}
          imagePriority={priorityRow && i < 3}
          mediaAction={!product.soldOut && <QuickAdd product={forCart(product)} />}
        />
      ))}
    </CardGrid>
  );
}
