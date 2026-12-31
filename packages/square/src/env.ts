import { SquareEnvironment } from 'square';

/** A required setting, with a pointer to the setup docs when it's missing. */
function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set: see "Square" in docs/new-client.md.`);
  return value;
}

/**
 * Which Square the site talks to: SQUARE_ENVIRONMENT, sandbox when unset so local and preview
 * databases never write to a business's real till. Any other value is an error rather than
 * a silent sandbox, so a typo on the live site can't send real orders nowhere.
 */
export function squareEnvironment() {
  const value = process.env.SQUARE_ENVIRONMENT?.trim().toLowerCase() || 'sandbox';
  if (value !== 'sandbox' && value !== 'production') throw new Error(`SQUARE_ENVIRONMENT is "${value}": use sandbox or production.`);
  return value;
}

export const squareBaseUrl = () => (squareEnvironment() === 'production' ? SquareEnvironment.Production : SquareEnvironment.Sandbox);

export const squareEnv = {
  applicationId: () => required('SQUARE_APPLICATION_ID'),
  applicationSecret: () => required('SQUARE_APPLICATION_SECRET'),
  locationId: () => required('SQUARE_LOCATION_ID'),
  webhookSignatureKey: () => required('SQUARE_WEBHOOK_SIGNATURE_KEY'),
  webhookUrl: () => required('SQUARE_WEBHOOK_URL'),
  tokenKey: () => required('SQUARE_TOKEN_KEY'),
};

/**
 * Square's application ids start with "sandbox-" in the sandbox. A mismatch means a
 * production app is pointed at the sandbox or the other way round.
 */
export function environmentMismatch(applicationId: string, environment = squareEnvironment()) {
  const sandboxId = applicationId.startsWith('sandbox-');
  return environment === 'sandbox' ? !sandboxId : sandboxId;
}
