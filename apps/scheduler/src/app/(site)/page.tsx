import { listServices } from '@site-templates/booking';
import { formatDuration, formatPrice } from '@site-templates/booking/format';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Card, CardGrid, Container, Heading, Stack, Text } from '@swargo/design-system';
import { connection } from 'next/server';
import { site } from '@/site.config';

export default async function HomePage() {
  // Rendered on each request: the services come from the database.
  await connection();
  const services = await listServices();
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
          <ButtonLink href="/book" size="lg">
            Book an appointment
          </ButtonLink>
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
                description={`${formatDuration(service.durationMinutes)} · ${formatPrice(service.price)}`}
                footer={<TextLink href={`/book?service=${service.id}`}>Book {service.name.toLowerCase()}</TextLink>}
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
