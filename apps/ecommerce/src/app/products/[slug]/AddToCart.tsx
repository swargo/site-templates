'use client';

import { Button, OptionPicker, QuantityInput, Stack, toast, Field } from '@swargo/design-system';
import { useState } from 'react';
import { useCart } from '@/components/CartProvider';
import type { Product } from '@/lib/types';

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  // Start with each option's first available value.
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(product.options.map((o) => [o.name, o.values.find((v) => !v.soldOut)?.value ?? ''])),
  );

  if (product.soldOut) {
    return (
      <Button disabled fullWidth size="lg">
        Sold out
      </Button>
    );
  }

  const handleAdd = () => {
    add({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      image: product.images[0],
      price: product.price,
      quantity,
      options: product.options.map((o) => ({
        label: o.name,
        value: o.values.find((v) => v.value === selected[o.name])?.label ?? '',
      })),
    });
    toast({ title: 'Added to cart', description: `${quantity} × ${product.title}`, tone: 'success' });
  };

  return (
    <Stack gap={6}>
      {product.options.map((option) => (
        <OptionPicker
          key={option.name}
          legend={option.name}
          name={option.name}
          variant={option.values.some((v) => v.color) ? 'swatch' : 'button'}
          value={selected[option.name]}
          onChange={(e) => setSelected((s) => ({ ...s, [option.name]: e.target.value }))}
          options={option.values.map((v) => ({ value: v.value, label: v.label, color: v.color, disabled: v.soldOut }))}
        />
      ))}
      <Field label="Quantity">
        <QuantityInput value={quantity} onChange={setQuantity} min={1} max={99} />
      </Field>
      <Button size="lg" fullWidth onClick={handleAdd}>
        Add to cart
      </Button>
    </Stack>
  );
}
