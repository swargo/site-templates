import { CardGrid, ProductCard } from '@swargo/design-system';
import Link from 'next/link';
import type { Product } from '@/lib/types';

export function ProductGrid({ products, label, priorityRow = false }: { products: Product[]; label: string; priorityRow?: boolean }) {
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
          price={{ amount: product.price, compareAt: product.compareAt }}
          rating={product.rating}
          badge={product.badge}
          soldOut={product.soldOut}
          swatches={product.options
            .find((o) => o.name === 'Color')
            ?.values.flatMap((v) => (v.color ? [{ color: v.color, label: v.label }] : []))}
          headingLevel={3}
          linkAs={Link}
          imagePriority={priorityRow && i < 3}
        />
      ))}
    </CardGrid>
  );
}
