export function parseRupeesToPaise(
  input: string
): number {
  const value = input.trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error(
      'Enter a valid amount with up to two decimal places.'
    );
  }

  if (value.length > 20) {
    throw new Error('Amount is too large.');
  }

  const [whole, fraction = ''] = value.split('.');

  const paise =
    BigInt(whole) * BigInt(100) +
    BigInt(fraction.padEnd(2, '0'));

  if (
    paise <= BigInt(0) ||
    paise > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new Error('Enter a valid positive amount.');
  }

  return Number(paise);
}

export function paiseToInput(
  amountMinor: number
): string {
  const amount = BigInt(amountMinor);

  const negative = amount < BigInt(0);

  const absolute = negative ? -amount : amount;

  const whole = absolute / BigInt(100);

  const fraction = (
    absolute % BigInt(100)
  ).toString().padStart(2, '0');

  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatTransactionAmount(
  amountMinor: number
): string {
  const value = paiseToInput(amountMinor);

  const [whole, fraction] = value.split('.');

  const formatted = Number(whole).toLocaleString(
    'en-IN'
  );

  return `₹${formatted}.${fraction}`;
}

export function getTodayLocalDate(): string {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    now.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
