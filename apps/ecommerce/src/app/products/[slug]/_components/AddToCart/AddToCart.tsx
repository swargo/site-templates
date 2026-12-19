'use client';

import { shopConfig } from '@site-templates/shop/config';
import { fromCents } from '@site-templates/shop/money';
import { findVariant, type CatalogProduct } from '@site-templates/shop/product';
import { Button, Field, OptionPicker, Price, QuantityInput, Stack, toast } from '@swargo/design-system';
import { useState, type ReactNode } from 'react';
import { useCart } from '@/components/CartProvider';

/**
 * The price, option pickers and add-to-cart button. `children` (the description) sits
 * between the price and the options.
 */
export function AddToCart({ product, children }: { product: CatalogProduct; children?: ReactNode }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  // Start on the first variant that's in stock.
  const [selected, setSelected] = useState<string[]>(
    () => (product.variants.find((v) => v.available) ?? product.variants[0])?.optionValueIds ?? [],
  );
  const variant = findVariant(product, selected);
  // A value is unavailable only when no variant with it is in stock; other combinations stay choosable.
  const inStock = (index: number, valueId: string) => product.variants.some((v) => v.available && v.optionValueIds[index] === valueId);

  const handleAdd = () => {
    if (!variant) return;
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
    toast({ title: 'Added to cart', description: `${quantity} × ${product.title}`, tone: 'success' });
  };

  const price = variant ?? { price: product.price, compareAtPrice: product.compareAtPrice };
  return (
    <Stack gap={6}>
      <Price
        amount={fromCents(price.price)}
        compareAt={price.compareAtPrice && fromCents(price.compareAtPrice)}
        currency={shopConfig.currency}
        size="lg"
      />
      {children}
      {product.options.map((option, index) => (
        <OptionPicker
          key={option.id}
          legend={option.name}
          name={option.name}
          variant={option.values.some((v) => v.swatch) ? 'swatch' : 'button'}
          value={selected[index]}
          onChange={(e) => setSelected((s) => s.map((id, i) => (i === index ? e.target.value : id)))}
          options={option.values.map((v) => ({ value: v.id, label: v.label, color: v.swatch, disabled: !inStock(index, v.id) }))}
        />
      ))}
      {variant?.available ? (
        <>
          <Field label="Quantity">
            <QuantityInput value={quantity} onChange={setQuantity} min={1} max={shopConfig.maxQuantity} />
          </Field>
          <Button size="lg" fullWidth onClick={handleAdd}>
            Add to cart
          </Button>
        </>
      ) : (
        <Button disabled fullWidth size="lg">
          {product.soldOut || variant ? 'Sold out' : 'Unavailable'}
        </Button>
      )}
    </Stack>
  );
}
