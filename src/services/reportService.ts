import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { createBackupPayload } from './backupService';

interface ReportTransaction {
  date: string;
  type: 'income' | 'expense';
  title: string;
  category: string;
  amount: bigint;
  payment: string;
  note: string;
  mood: string;
}

function decimalAmount(amount: bigint): string {
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;
  const rupees = absolute / BigInt(100);
  const paise = absolute % BigInt(100);

  return `${negative ? '-' : ''}${rupees}.${String(paise).padStart(2, '0')}`;
}

async function getReportTransactions():
  Promise<ReportTransaction[]> {
  const { data } = await createBackupPayload();

  const categories = new Map(
    data.categories.map(row => [
      String(row.id), String(row.name),
    ])
  );

  const rows = data.transactions.map(
    (row): ReportTransaction => {
      const amount = row.amount_minor;

      if (
        typeof amount !== 'number' ||
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        (row.type !== 'income' && row.type !== 'expense')
      ) {
        throw new Error('Invalid financial record.');
      }

      return {
        date: String(row.transaction_date),
        type: row.type,
        title: String(row.title),
        category: categories.get(String(row.category_id))
          ?? 'Unknown',
        amount: BigInt(amount),
        payment: String(row.payment_method),
        note: String(row.note ?? ''),
        mood: String(row.mood ?? ''),
      };
    }
  );

  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

function csvCell(value: string): string {
  const dangerous = /^[=+@\-＝＋－＠]/u.test(value.trimStart())
    || value.startsWith('\t')
    || value.startsWith('\r')
    || value.startsWith('\n');

  const safe = dangerous ? "'" + value : value;

  return '"' + safe.replace(/"/g, '""') + '"';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function shareReport(
  uri: string, mimeType: string
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is unavailable.');
  }

  await Sharing.shareAsync(uri, {
    mimeType,
    dialogTitle: 'Save financial report',
  });
}

export async function exportTransactionsCsv(): Promise<void> {
  const rows = await getReportTransactions();

  const lines = [
    'Date,Type,Title,Category,Amount (INR),Payment Method,Note,Mood',
    ...rows.map(row => [
      row.date,
      row.type,
      row.title,
      row.category,
      decimalAmount(row.amount),
      row.payment,
      row.note,
      row.mood,
    ].map(csvCell).join(',')),
  ];

  const file = new File(
    Paths.cache,
    `budget-tracker-transactions-${Date.now()}.csv`
  );

  file.create();

  await file.write('\uFEFF' + lines.join('\r\n'));

  await shareReport(file.uri, 'text/csv');
}

export async function exportFinancialPdf(): Promise<void> {
  const rows = await getReportTransactions();

  let income = BigInt(0);
  let expenses = BigInt(0);

  const categories = new Map<string, bigint>();

  for (const row of rows) {
    if (row.type === 'income') {
      income += row.amount;
    } else {
      expenses += row.amount;

      categories.set(
        row.category,
        (categories.get(row.category) ?? BigInt(0)) + row.amount
      );
    }
  }

  const net = income - expenses;

  const topCategories = [...categories.entries()]
    .sort((a, b) => a[1] === b[1]
      ? 0 : a[1] > b[1] ? -1 : 1)
    .slice(0, 10);

  const categoryHtml = topCategories.map(([name, amount]) =>
    `<tr><td>${escapeHtml(name)}</td>
    <td class="money">₹${decimalAmount(amount)}</td></tr>`
  ).join('');

  const transactionHtml = rows.slice(0, 100).map(row =>
    `<tr>
      <td>${escapeHtml(row.date)}</td>
      <td>${escapeHtml(row.title)}</td>
      <td>${escapeHtml(row.category)}</td>
      <td class="${row.type} money">
        ${row.type === 'income' ? '+' : '-'}₹${decimalAmount(row.amount)}
      </td>
    </tr>`
  ).join('');

  const period = rows.length
    ? `${rows[rows.length - 1].date} to ${rows[0].date}`
    : 'No transactions';

  const generated = new Date().toLocaleString('en-IN');

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  @page { margin: 28px; }
  body { font-family: Arial, sans-serif; color: #172b25; }
  h1, h2 { color: #087f5b; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { padding: 9px; border-bottom: 1px solid #ddd; text-align: left; overflow-wrap: anywhere; }
  th { background: #e8f4ee; }
  tr { break-inside: avoid; }
  .money { text-align: right; }
  .income { color: #16803d; }
  .expense { color: #dc2626; }
  .summary { background: #edf7f2; padding: 16px; }
</style>
</head>
<body>
<h1>Budget Tracker</h1>
<h2>Financial Report</h2>

<p>Period: ${escapeHtml(period)}</p>
<p>Generated: ${escapeHtml(generated)}</p>

<div class="summary">
  <p>Total income: ₹${decimalAmount(income)}</p>
  <p>Total expenses: ₹${decimalAmount(expenses)}</p>
  <p><strong>Net savings: ₹${decimalAmount(net)}</strong></p>
  <p>Total transactions: ${rows.length}</p>
</div>

<h2>Top spending categories</h2>
<table>
<thead><tr><th>Category</th><th>Amount</th></tr></thead>
<tbody>${categoryHtml}</tbody>
</table>

<h2>Latest ${Math.min(rows.length, 100)} transactions</h2>
<table>
<thead><tr>
<th>Date</th><th>Title</th><th>Category</th><th>Amount</th>
</tr></thead>
<tbody>${transactionHtml}</tbody>
</table>

<p>Totals cover all recorded income and expenses.
Opening balances and transfers are excluded.
For full transaction history, export CSV.</p>
</body>
</html>`;

  const result = await Print.printToFileAsync({ html });

  await shareReport(result.uri, 'application/pdf');
}
