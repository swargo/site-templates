import { Breadcrumbs, Container, Heading, Media, Price, Rating, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { catalog } from '@/lib/catalog';
import { AddToCart } from './AddToCart';
import styles from './page.module.css';

export async function generateStaticParams() {
  return (await catalog.list()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await catalog.getBySlug((await params).slug);
  return product ? { title: product.title, description: product.description } : {};
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await catalog.getBySlug((await params).slug);
  if (!product) notFound();
  const [main, ...rest] = product.images;

  return (
    <Container paddingBlock={{ smui: 6, lgui: 10 }}>
      <Stack gap={6}>
        <Breadcrumbs linkAs={Link} items={[{ label: 'Shop all', href: '/products' }, { label: product.title }]} />
        <div className={styles.layout}>
          <Stack gap={3}>
            {main && <Media src={main.src} alt={main.alt} ratio="1:1" rounded priority />}
            {rest.map((image) => (
              <Media key={image.src} src={image.src} alt={image.alt} ratio="1:1" rounded />
            ))}
          </Stack>
          <Stack gap={6} className={styles.details}>
            <Stack gap={2}>
              {product.vendor && <Text tone="muted">{product.vendor}</Text>}
              <Heading level={1} size="4xl">
                {product.title}
              </Heading>
              <Price amount={product.price} compareAt={product.compareAt} size="lg" />
              {product.rating && <Rating value={product.rating.value} count={product.rating.count} />}
            </Stack>
            <Text>{product.description}</Text>
            <AddToCart product={product} />
          </Stack>
        </div>
      </Stack>
    </Container>
  );
}
