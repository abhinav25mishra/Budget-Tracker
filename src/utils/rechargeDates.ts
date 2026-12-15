const DAY_MS = 86_400_000;

export function isRechargeDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  if (value.slice(0, 4) < '1000') {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function todayRechargeDate(): string {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function addRechargeDays(
  date: string,
  days: number
): string {
  if (!isRechargeDate(date) || !Number.isSafeInteger(days)) {
    throw new Error('Invalid date or validity.');
  }

  const result = new Date(
    Date.parse(`${date}T00:00:00Z`) + days * DAY_MS
  ).toISOString().slice(0, 10);

  if (!isRechargeDate(result)) {
    throw new Error('Date is outside the supported range.');
  }

  return result;
}

export function daysUntilExpiry(expiry: string): number {
  if (!isRechargeDate(expiry)) {
    throw new Error('Invalid expiry date.');
  }

  return (
    Date.parse(`${expiry}T00:00:00Z`) -
    Date.parse(`${todayRechargeDate()}T00:00:00Z`)
  ) / DAY_MS;
}

export function rechargeReminderTime(
  expiry: string,
  leadDays: number
): number {
  const date = addRechargeDays(expiry, -leadDays);
  const [year, month, day] = date.split('-').map(Number);

  return new Date(year, month - 1, day, 9, 0, 0).getTime();
}
