'use client';

import { clientConfig } from '@site-templates/site-kit/config';
import { shopConfig } from '@site-templates/shop/config';
import { fromCents } from '@site-templates/shared/money';
import { findVariant } from '@site-templates/shop/product';
import { Button, Field, OptionPicker, Price, QuantityInput, Stack } from '@swargo/design-system';
import { useState, type ReactNode } from 'react';
import { useAddToCart } from '@/hooks/useAddToCart';
import type { CartProduct } from '@/lib/types';

/**
 * The price, option pickers and add-to-cart button. `children` (the description) sits
 * between the price and the options.
 */
export function AddToCart({ product, children, onAdded }: { product: CartProduct; children?: ReactNode; onAdded?: () => void }) {
  const addToCart = useAddToCart();
  const [quantity, setQuantity] = useState(1);
  // Start on the first variant that's in stock.
  const [selected, setSelected] = useState<string[]>(
    () => (product.variants.find((v) => v.available) ?? product.variants[0])?.optionValueIds ?? [],
  );
  const variant = findVariant(product, selected);
  // A value is unavailable only when no variant with it is in stock; other combinations stay choosable.
  const inStock = (index: number, valueId: string) => product.variants.some((v) => v.available && v.optionValueIds[index] === valueId);

  const handleAdd = () => {
    addToCart(product, selected, quantity);
    onAdded?.();
  };

  const price = variant ?? { price: product.price, compareAtPrice: product.compareAtPrice };
  return (
    <Stack gap={6}>
      <Price
        amount={fromCents(price.price)}
        compareAt={price.compareAtPrice && fromCents(price.compareAtPrice)}
        currency={clientConfig.currency}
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
