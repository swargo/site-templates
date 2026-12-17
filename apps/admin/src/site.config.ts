import { defineSite, getClient } from '@site-templates/site-kit';

export const site = defineSite({ name: `${getClient().name} admin`, nav: [] });
