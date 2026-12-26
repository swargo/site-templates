'use client';

import { findVariant } from '@site-templates/shop/product';
import { toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useCart } from '@/components/CartProvider';
import type { CartProduct } from '@/lib/types';

export function useAddToCart() {
  const { add } = useCart();
  const router = useRouter();
  return (product: CartProduct, selected: string[], quantity = 1) => {
    const variant = findVariant(product, selected);
    if (!variant?.available) return;
    const image = product.images.find((i) => i.variantId === variant.id) ?? product.images[0];
    add({
      variantId: variant.id,
      slug: product.slug,
      title: product.title,
      image: image && { src: image.src, alt: image.alt },
      price: variant.price,
      quantity,
      options: product.options.map((option, i) => ({
        label: option.name,
        value: option.values.find((v) => v.id === selected[i])?.label ?? '',
      })),
    });
    toast({
      title: 'Added to cart',
      description: `${quantity} × ${product.title}`,
      tone: 'success',
      action: { label: 'View cart', onClick: () => router.push('/cart'), altText: 'Open the cart from the header.' },
    });
  };
}
