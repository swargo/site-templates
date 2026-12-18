import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Container, Heading, Stack } from '@swargo/design-system';
import { ProductGrid } from '@/components/ProductGrid';
import { getProducts } from '@/lib/catalog';
import { site } from '@/site.config';

export default async function HomePage() {
  const { products } = await getProducts({ pageSize: 3 });
  return (
    <>
      <Container as="section" paddingBlock={{ smui: 12, lgui: 20 }} background="surface">
        <Stack gap={6} align="start">
          <Heading level={1} size="5xl">
            {site.description}
          </Heading>
          <ButtonLink href="/products" size="lg">
            Shop all products
          </ButtonLink>
        </Stack>
      </Container>
      <Container as="section" paddingBlock={{ smui: 10, lgui: 16 }}>
        <Stack gap={8}>
          <Stack direction="row" justify="between" align="baseline" wrap gap={4}>
            <Heading level={2} size="3xl">
              New arrivals
            </Heading>
            <TextLink href="/products">View all</TextLink>
          </Stack>
          <ProductGrid products={products} label="New arrivals" priorityRow />
        </Stack>
      </Container>
    </>
  );
}
