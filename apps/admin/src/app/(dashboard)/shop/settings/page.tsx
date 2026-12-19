import { getShopSettings, listShippingRates } from '@site-templates/shop';
import { MAX_ACTIVE_SHIPPING_RATES } from '@site-templates/shop/schema';
import { centsToInput } from '@site-templates/shared/validation';
import { Badge, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/session';
import { Money } from '../_components/Money';
import { DeleteRateButton } from './_components/DeleteRateButton';
import { ShippingRateForm } from './_components/ShippingRateForm';
import { ShipToForm } from './_components/ShipToForm';

export const metadata: Metadata = { title: 'Shop settings' };

type Rate = Awaited<ReturnType<typeof listShippingRates>>[number];
const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
function delivery({ minDays: min, maxDays: max }: Rate) {
  if (min !== null && max !== null && min !== max) return `${min}–${max} days`;
  const only = min ?? max;
  return only === null ? '' : days(only);
}

export default async function ShopSettingsPage() {
  await requireAdmin();
  const [rates, settings] = await Promise.all([listShippingRates({ activeOnly: false }), getShopSettings()]);

  const columns: TableColumn<Rate>[] = [
    { key: 'name', header: 'Name', cell: (r) => r.name },
    { key: 'price', header: 'Price', align: 'end', cell: (r) => (r.amount ? <Money cents={r.amount} /> : 'Free') },
    { key: 'free', header: 'Free over', align: 'end', cell: (r) => (r.freeOver === null ? '' : <Money cents={r.freeOver} />) },
    { key: 'days', header: 'Delivery', cell: delivery },
    { key: 'status', header: 'Status', cell: (r) => (r.active ? <Badge tone="success">Offered</Badge> : <Badge>Off</Badge>) },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (r) => (
        <Stack direction="row" gap={1} justify="end">
          <ShippingRateForm
            rate={{
              id: r.id,
              name: r.name,
              amount: centsToInput(r.amount),
              freeOver: r.freeOver === null ? '' : centsToInput(r.freeOver),
              minDays: r.minDays?.toString() ?? '',
              maxDays: r.maxDays?.toString() ?? '',
              active: r.active,
            }}
          />
          <DeleteRateButton id={r.id} name={r.name} />
        </Stack>
      ),
    },
  ];

  return (
    <Stack gap={8}>
      <Table
        title="Shipping rates"
        description={`Choices at checkout. Up to ${MAX_ACTIVE_SHIPPING_RATES} can be offered at once. Sales tax is added by Stripe.`}
        actions={<ShippingRateForm />}
        columns={columns}
        rows={rates}
        getRowKey={(r) => r.id}
        empty={<Text>No shipping rates yet. Add one so customers can check out.</Text>}
      />
      <ShipToForm countries={settings.shipToCountries} />
    </Stack>
  );
}
