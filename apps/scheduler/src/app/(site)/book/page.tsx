import { listServices } from '@site-templates/booking';
import { Container, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { BookingFlow } from './_components/BookingFlow';

export const metadata: Metadata = { title: 'Book' };

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  // Rendered on each request: the services and times come from the database.
  await connection();
  const [{ service }, services] = await Promise.all([searchParams, listServices()]);

  return (
    <Container as="section" width="narrow" paddingBlock={{ smui: 10, lgui: 16 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Book an appointment
        </Heading>
        <BookingFlow services={services} initialServiceId={services.some((s) => s.id === service) ? service : undefined} />
      </Stack>
    </Container>
  );
}
