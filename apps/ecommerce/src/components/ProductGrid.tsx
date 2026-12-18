import { shopConfig } from '@site-templates/shop/config';
import { fromCents } from '@site-templates/shop/money';
import type { CatalogProduct } from '@site-templates/shop/product';
import { CardGrid, ProductCard } from '@swargo/design-system';
import Link from 'next/link';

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
            currency: shopConfig.currency,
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
        />
      ))}
    </CardGrid>
  );
}
