import { Card, CardGrid, Container, Heading, Stack, Text } from '@swargo/design-system';
import Link from 'next/link';
import { services } from '@/lib/services';
import { formatPrice } from '@/lib/format';
import { site } from '@/site.config';

export default function HomePage() {
  return (
    <>
      <Container as="section" paddingBlock={{ smui: 12, lgui: 20 }} background="surface">
        <Stack gap={6} align="start">
          <Heading level={1} size="5xl">
            {site.name}
          </Heading>
          <Text size="xl" tone="muted">
            {site.description}
          </Text>
          <Link href="/book">Book a session</Link>
        </Stack>
      </Container>

      <Container as="section" id="services" paddingBlock={{ smui: 10, lgui: 16 }}>
        <Stack gap={8}>
          <Heading level={2} size="3xl">
            Services
          </Heading>
          <CardGrid size="md" label="Services">
            {services.map((service) => (
              <Card
                key={service.id}
                headingLevel={3}
                title={service.name}
                description={`${service.durationMinutes} min · ${formatPrice(service.price)}`}
                footer={<Link href={`/book?service=${service.id}`}>Book {service.name.toLowerCase()}</Link>}
              >
                <Text>{service.description}</Text>
              </Card>
            ))}
          </CardGrid>
        </Stack>
      </Container>
    </>
  );
}
