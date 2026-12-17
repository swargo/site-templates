import { TextLink } from '@site-templates/site-kit/links';
import { Card, CardGrid, Container, Heading, Stack, Text } from '@swargo/design-system';
import { ArrowRightIcon } from '@swargo/design-system/icons/ArrowRightIcon';
import { sections, site } from '@/site.config';

export default function LandingPage() {
  return (
    <>
      <Container as="section" paddingBlock={{ smui: 12, lgui: 20 }} background="surface">
        <Stack gap={4}>
          <Heading level={1} size="5xl">
            {site.name}
          </Heading>
          <Text size="xl" tone="muted">
            {site.description}
          </Text>
        </Stack>
      </Container>
      <Container as="section" paddingBlock={{ smui: 10, lgui: 16 }}>
        <CardGrid size="lg" label="Sections">
          {sections.map((t) => (
            <Card
              key={t.href}
              variant="outlined"
              headingLevel={2}
              title={
                <TextLink href={t.href} native>
                  {t.title}
                </TextLink>
              }
              footer={
                <Stack direction="row" gap={4} wrap>
                  {t.links.map((l) => (
                    <TextLink key={l.href} href={l.href} native>
                      {l.label} <ArrowRightIcon />
                    </TextLink>
                  ))}
                </Stack>
              }
            >
              <Text>{t.description}</Text>
            </Card>
          ))}
        </CardGrid>
      </Container>
    </>
  );
}
