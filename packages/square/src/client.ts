import { SquareClient } from 'square';
import { squareBaseUrl } from './env';

/**
 * A Square API client acting for the business, with its OAuth access token. Square retries
 * failed requests itself; every write we make carries an idempotency key, so a retry can't
 * repeat a charge or an order.
 */
export const squareClient = (accessToken: string) => new SquareClient({ token: accessToken, environment: squareBaseUrl() });
