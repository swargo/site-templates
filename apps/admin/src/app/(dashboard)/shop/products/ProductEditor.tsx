'use client';

import { LIMITS, MAX_IMAGES, MAX_OPTIONS, optionCombinations, PRODUCT_STATUSES, productSchema, variantKey, type ProductInput } from '@site-templates/shop/schema';
import { inputProps, slugify, validate } from '@site-templates/shared/validation';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogClose,
  Field,
  IconButton,
  Input,
  Media,
  NativeSelect,
  Stack,
  Text,
  Textarea,
  toast,
} from '@swargo/design-system';
import { ArrowLeftIcon } from '@swargo/design-system/icons/ArrowLeftIcon';
import { ArrowRightIcon } from '@swargo/design-system/icons/ArrowRightIcon';
import { Trash2Icon } from '@swargo/design-system/icons/Trash2Icon';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { deleteProductAction, listPhotosAction, saveProductAction } from './actions';
import { StockAdjuster } from './StockAdjuster';
import styles from './products.module.css';

type Image = { id: string; url: string; alt: string };
type Option = ProductInput['options'][number];
type Variant = ProductInput['variants'][number];

const STATUS_OPTIONS = PRODUCT_STATUSES.map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }));

export const emptyProduct: ProductInput = {
  title: '',
  slug: '',
  description: '',
  status: 'draft',
  vendor: '',
  badge: '',
  seoTitle: '',
  seoDescription: '',
  taxCode: '',
  options: [],
  variants: [{ values: [], sku: '', price: '', compareAtPrice: '', trackStock: true, stock: '0' }],
  imageIds: [],
};

/**
 * One variant per combination of option values, in combination order. Variants that still
 * match keep their details (and id), each used once even while two values share a label
 * mid-edit; new combinations copy the first variant's price.
 */
function syncVariants(options: Option[], variants: Variant[]): Variant[] {
  const byKey = new Map<string, Variant[]>();
  for (const v of variants) byKey.set(variantKey(v.values), [...(byKey.get(variantKey(v.values)) ?? []), v]);
  const template = variants[0];
  return optionCombinations(options).map(
    (values) =>
      byKey.get(variantKey(values))?.shift() ?? {
        values,
        sku: '',
        price: template?.price ?? '',
        compareAtPrice: template?.compareAtPrice ?? '',
        trackStock: template?.trackStock ?? true,
        stock: '0',
      },
  );
}

/**
 * Which value of option `i` the variant at `position` has. Variants are kept in
 * combination order (see syncVariants), so a position decodes to one value per option.
 */
function valueIndexAt(options: Option[], position: number, i: number) {
  let rest = position;
  for (let j = options.length - 1; j > i; j--) rest = Math.floor(rest / options[j]!.values.length);
  return rest % options[i]!.values.length;
}

interface Props {
  id?: string;
  initial: ProductInput;
  images: Image[];
  /** Current stock per existing variant id (changes through adjustments). */
  stock?: Record<string, number>;
}

/** Create or edit a product: details, photos, options, variants (price, SKU, stock) and search listing. */
export function ProductEditor({ id, initial, images, stock = {} }: Props) {
  const router = useRouter();
  const [product, setProduct] = useState(() => ({ ...initial, variants: syncVariants(initial.options, initial.variants) }));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [slugEdited, setSlugEdited] = useState(Boolean(id));
  const [pending, startTransition] = useTransition();
  /** Photos the form can show: the product's own, plus any picked from the library. */
  const [knownImages, setKnownImages] = useState(images);

  const set = (patch: Partial<ProductInput>) => setProduct((p) => ({ ...p, ...patch }));
  /** Editing a field clears its error. */
  const clearError = (path: string) =>
    setErrors((prev) => {
      if (!(path in prev)) return prev;
      const next = { ...prev };
      delete next[path];
      return next;
    });
  const text = (name: 'title' | 'slug' | 'description' | 'vendor' | 'badge' | 'seoTitle' | 'seoDescription' | 'taxCode') => ({
    name,
    value: product[name] ?? '',
    invalid: Boolean(errors[name]),
    onChange: (e: { target: { value: string } }) => {
      clearError(name);
      set({ [name]: e.target.value });
    },
  });

  // Options: any change to their values regenerates the variant list.
  const setOptions = (options: Option[], variants = product.variants) => {
    // Errors point at rows by position, which just changed.
    setErrors({});
    set({ options, variants: syncVariants(options, variants) });
  };
  const updateOption = (i: number, patch: Partial<Option>) => setOptions(product.options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const addOption = () =>
    setOptions(
      [...product.options, { name: '', values: [{ label: 'Default', swatch: '' }] }],
      // Existing variants take the new option's first value, so they keep their details.
      product.variants.map((v) => ({ ...v, values: [...v.values, 'Default'] })),
    );
  const removeOption = (i: number) =>
    setOptions(
      product.options.filter((_, j) => j !== i),
      product.variants.map((v) => ({ ...v, values: v.values.filter((_, j) => j !== i) })),
    );
  /** The variants that have value `k` of option `i` (by position, not label: labels can repeat mid-edit). */
  const hasValue = (position: number, i: number, k: number) => valueIndexAt(product.options, position, i) === k;
  const renameValue = (i: number, k: number, label: string) => {
    const options = product.options.map((o, j) => (j === i ? { ...o, values: o.values.map((v, l) => (l === k ? { ...v, label } : v)) } : o));
    // Variants follow the rename instead of being replaced.
    const variants = product.variants.map((v, p) => (hasValue(p, i, k) ? { ...v, values: v.values.map((x, j) => (j === i ? label : x)) } : v));
    setOptions(options, variants);
  };
  const updateVariant = (i: number, patch: Partial<Variant>) => {
    for (const key of Object.keys(patch)) clearError(`variants.${i}.${key}`);
    set({ variants: product.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) });
  };

  const save = () => {
    const checked = validate(productSchema, product);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    startTransition(async () => {
      const result = await saveProductAction(product, id);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      toast({ title: id ? 'Product saved' : 'Product added', tone: 'success' });
      if (id) router.refresh();
      else router.push(`/shop/products/${result.id}`);
    });
  };

  const selected = product.imageIds.map((imageId) => knownImages.find((img) => img.id === imageId)).filter((img) => img !== undefined);
  const moveImage = (i: number, by: number) => {
    const ids = [...product.imageIds];
    [ids[i], ids[i + by]] = [ids[i + by]!, ids[i]!];
    set({ imageIds: ids });
  };
  const errorCount = Object.keys(errors).length;
  const fieldError = (path: string): ReactNode => errors[path] && <Text size="sm" className={styles.error}>{errors[path]}</Text>;

  return (
    // Not a <form>: the stock dialogs inside have their own forms, and forms can't nest.
    <div>
      <Stack gap={6}>
        {errorCount > 0 && <Alert tone="danger">{errors.variants ?? 'Fix the highlighted fields, then save again.'}</Alert>}

        <Card title="Details" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Title" error={errors.title} required>
              <Input
                {...text('title')}
                maxLength={LIMITS.title}
                onChange={(e) => {
                  clearError('title');
                  if (!slugEdited) clearError('slug');
                  set({ title: e.target.value, ...(!slugEdited && { slug: slugify(e.target.value) }) });
                }}
              />
            </Field>
            <Field label="URL name" hint={`The product's address: /shop/products/${product.slug || 'url-name'}`} error={errors.slug} required>
              <Input
                {...text('slug')}
                {...inputProps.slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  clearError('slug');
                  set({ slug: e.target.value });
                }}
              />
            </Field>
            <Field label="Description" error={errors.description}>
              <Textarea {...text('description')} rows={5} autoGrow />
            </Field>
            <Stack direction="row" gap={4} wrap>
              <Field label="Status" hint="Only active products show in the shop.">
                <NativeSelect name="status" value={product.status} options={STATUS_OPTIONS} onChange={(e) => set({ status: e.target.value as ProductInput['status'] })} />
              </Field>
              <Field label="Vendor" error={errors.vendor}>
                <Input {...text('vendor')} maxLength={LIMITS.vendor} />
              </Field>
              <Field label="Badge" hint="A short label on the product card, like New." error={errors.badge}>
                <Input {...text('badge')} maxLength={LIMITS.badge} />
              </Field>
            </Stack>
          </Stack>
        </Card>

        <Card title="Photos" description="The first photo shows in lists. Upload new photos on the Media page." headingLevel={2}>
          <Stack gap={4}>
            {selected.length > 0 && (
              <ul className={styles.photos}>
                {selected.map((img, i) => (
                  <li key={img.id}>
                    <Stack gap={2}>
                      <Media src={img.url} alt={img.alt} ratio="1:1" rounded />
                      <Stack direction="row" gap={1} justify="center">
                        <IconButton icon={ArrowLeftIcon} label={`Move photo ${i + 1} earlier`} variant="ghost" size="sm" disabled={i === 0} onClick={() => moveImage(i, -1)} />
                        <IconButton icon={Trash2Icon} label={`Remove photo ${i + 1}`} variant="ghost" size="sm" onClick={() => set({ imageIds: product.imageIds.filter((x) => x !== img.id) })} />
                        <IconButton
                          icon={ArrowRightIcon}
                          label={`Move photo ${i + 1} later`}
                          variant="ghost"
                          size="sm"
                          disabled={i === selected.length - 1}
                          onClick={() => moveImage(i, 1)}
                        />
                      </Stack>
                    </Stack>
                  </li>
                ))}
              </ul>
            )}
            {fieldError('imageIds')}
            <div>
              <PhotoPicker
                selected={product.imageIds}
                onChange={(imageIds, library) => {
                  setKnownImages((known) => [...known, ...library.filter((img) => !known.some((k) => k.id === img.id))]);
                  set({ imageIds });
                }}
              />
            </div>
          </Stack>
        </Card>

        <Card title="Options" description="Like Size or Color. Each combination becomes a variant with its own price and stock." headingLevel={2}>
          <Stack gap={6}>
            {product.options.map((option, i) => (
              <fieldset key={option.id ?? `new-${i}`} className={styles.option}>
                <Stack gap={3}>
                  <Stack direction="row" gap={2} align="end">
                    <Field label={`Option ${i + 1} name`} error={errors[`options.${i}.name`]}>
                      <Input value={option.name} placeholder="Size" maxLength={LIMITS.label} onChange={(e) => updateOption(i, { name: e.target.value })} />
                    </Field>
                    <IconButton icon={Trash2Icon} label={`Remove option ${option.name || i + 1}`} variant="ghost" onClick={() => removeOption(i)} />
                  </Stack>
                  <Text size="sm" tone="muted">
                    Values{option.values.some((v) => v.swatch) || /colou?r/i.test(option.name) ? ', with an optional swatch color' : ''}
                  </Text>
                  {option.values.map((value, k) => (
                    <Stack key={value.id ?? `new-${k}`} gap={1}>
                      <div className={styles.valueRow}>
                        <Input
                          value={value.label}
                          aria-label={`${option.name || 'Option'} value ${k + 1}`}
                          invalid={Boolean(errors[`options.${i}.values.${k}.label`])}
                          maxLength={LIMITS.label}
                          onChange={(e) => renameValue(i, k, e.target.value)}
                        />
                        <input
                          type="color"
                          aria-label={`Swatch color for ${value.label || `value ${k + 1}`}`}
                          value={value.swatch || '#ffffff'}
                          onChange={(e) =>
                            updateOption(i, { values: option.values.map((v, l) => (l === k ? { ...v, swatch: e.target.value } : v)) })
                          }
                        />
                        <IconButton
                          icon={Trash2Icon}
                          label={`Remove ${value.label || `value ${k + 1}`}`}
                          variant="ghost"
                          size="sm"
                          disabled={option.values.length === 1}
                          onClick={() => {
                            const values = option.values.filter((_, l) => l !== k);
                            setOptions(
                              product.options.map((o, j) => (j === i ? { ...o, values } : o)),
                              product.variants.filter((_, p) => !hasValue(p, i, k)),
                            );
                          }}
                        />
                      </div>
                      {fieldError(`options.${i}.values.${k}.label`) ?? fieldError(`options.${i}.values.${k}.swatch`)}
                    </Stack>
                  ))}
                  <div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateOption(i, { values: [...option.values, { label: `Value ${option.values.length + 1}`, swatch: '' }] })}
                    >
                      Add value
                    </Button>
                  </div>
                </Stack>
              </fieldset>
            ))}
            {product.options.length < MAX_OPTIONS && (
              <div>
                <Button variant="secondary" onClick={addOption}>
                  Add option
                </Button>
              </div>
            )}
          </Stack>
        </Card>

        <Card title={product.options.length ? 'Variants' : 'Price and stock'} headingLevel={2}>
          <div className={styles.variants}>
            <table>
              <thead>
                <tr>
                  {product.options.length > 0 && <th scope="col">Variant</th>}
                  <th scope="col">Price</th>
                  <th scope="col">Original price</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Track stock</th>
                  <th scope="col">Stock</th>
                </tr>
              </thead>
              <tbody>
                {product.variants.map((variant, i) => {
                  const name = variantKey(variant.values) || 'This product';
                  const path = (key: string) => `variants.${i}.${key}`;
                  const current = variant.id ? stock[variant.id] : undefined;
                  return (
                    <tr key={variant.id ?? variantKey(variant.values)}>
                      {product.options.length > 0 && (
                        <th scope="row">
                          {name}
                          {fieldError(`variants.${i}`)}
                        </th>
                      )}
                      <td>
                        <Input
                          {...inputProps.price}
                          aria-label={`Price, ${name}`}
                          value={variant.price}
                          invalid={Boolean(errors[path('price')])}
                          onChange={(e) => updateVariant(i, { price: e.target.value })}
                        />
                        {fieldError(path('price'))}
                      </td>
                      <td>
                        <Input
                          {...inputProps.price}
                          aria-label={`Original price before a sale, ${name}`}
                          value={variant.compareAtPrice ?? ''}
                          invalid={Boolean(errors[path('compareAtPrice')])}
                          onChange={(e) => updateVariant(i, { compareAtPrice: e.target.value })}
                        />
                        {fieldError(path('compareAtPrice'))}
                      </td>
                      <td>
                        <Input
                          aria-label={`SKU, ${name}`}
                          value={variant.sku ?? ''}
                          maxLength={LIMITS.sku}
                          invalid={Boolean(errors[path('sku')])}
                          onChange={(e) => updateVariant(i, { sku: e.target.value })}
                        />
                        {fieldError(path('sku'))}
                      </td>
                      <td>
                        <Checkbox aria-label={`Track stock, ${name}`} checked={variant.trackStock} onChange={(e) => updateVariant(i, { trackStock: e.target.checked })} />
                      </td>
                      <td>
                        {!variant.trackStock ? (
                          <Text tone="muted">Not tracked</Text>
                        ) : current === undefined ? (
                          <>
                            <Input
                              {...inputProps.stock}
                              aria-label={`Starting stock, ${name}`}
                              value={variant.stock}
                              invalid={Boolean(errors[path('stock')])}
                              onChange={(e) => updateVariant(i, { stock: e.target.value })}
                            />
                            {fieldError(path('stock'))}
                          </>
                        ) : (
                          <Stack direction="row" gap={2} align="center">
                            <Text tone={current === 0 ? 'danger' : undefined}>{current.toLocaleString('en-US')}</Text>
                            <StockAdjuster variantId={variant.id!} name={name} stock={current} />
                          </Stack>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Search and tax" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Search title" hint="Shown in search results and browser tabs. Leave empty to use the title." error={errors.seoTitle}>
              <Input {...text('seoTitle')} maxLength={LIMITS.seoTitle} />
            </Field>
            <Field label="Search description" hint="Leave empty to use the description." error={errors.seoDescription}>
              <Textarea {...text('seoDescription')} rows={2} maxLength={LIMITS.seoDescription} />
            </Field>
            <Field label="Stripe tax code" hint="Leave empty for general goods. Find codes in Stripe's tax code list." error={errors.taxCode}>
              <Input {...text('taxCode')} placeholder="txcd_99999999" />
            </Field>
          </Stack>
        </Card>

        <Stack direction="row" gap={3} justify="between" wrap>
          <Button disabled={pending} onClick={save}>
            {pending ? 'Saving…' : id ? 'Save changes' : 'Add product'}
          </Button>
          {id && (
            <ConfirmDialog
              title="Delete this product?"
              description="This can’t be undone. Products that have been ordered can only be archived."
              confirmLabel="Delete"
              trigger={<Button variant="danger">Delete product</Button>}
              onConfirm={async () => (await deleteProductAction(id))?.error}
            />
          )}
        </Stack>
      </Stack>
    </div>
  );
}

/** Choose photos from the media library, loaded when the picker opens. */
function PhotoPicker({ selected, onChange }: { selected: string[]; onChange: (imageIds: string[], library: Image[]) => void }) {
  const [library, setLibrary] = useState<Image[]>();
  const [picked, setPicked] = useState(selected);
  const toggle = (imageId: string) => setPicked((p) => (p.includes(imageId) ? p.filter((x) => x !== imageId) : [...p, imageId]));
  const open = async () => {
    setPicked(selected);
    setLibrary(await listPhotosAction());
  };
  return (
    <Dialog
      title="Choose photos"
      description={
        !library ? 'Loading photos…' : library.length ? `Pick up to ${MAX_IMAGES}, in the order they should show.` : 'Upload photos on the Media page first.'
      }
      size="lg"
      onOpenChange={(isOpen) => isOpen && open()}
      trigger={<Button variant="secondary">{selected.length ? 'Change photos' : 'Choose photos'}</Button>}
      footer={
        <Stack direction="row" gap={3} justify="end">
          <DialogClose>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose>
            <Button
              disabled={!library}
              // Photos already on the product stay picked even if they're older than the loaded library.
              onClick={() => onChange(picked.slice(0, MAX_IMAGES), library ?? [])}
            >
              Use {picked.length === 1 ? '1 photo' : `${picked.length} photos`}
            </Button>
          </DialogClose>
        </Stack>
      }
    >
      <ul className={styles.photos}>
        {library?.map((img) => (
          <li key={img.id}>
            <button type="button" className={styles.pick} aria-pressed={picked.includes(img.id)} aria-label={img.alt || 'Untitled photo'} onClick={() => toggle(img.id)}>
              <Media src={img.url} alt="" ratio="1:1" rounded />
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
