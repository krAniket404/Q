import fs from 'fs';
import path from 'path';
import { parseBankSMS } from '../src/lib/smsParser';

/**
 * How well does the parser read REAL messages? Put 30 to 50 of your own bank messages, with the digits that identify you removed
 * (account numbers, names, phone numbers), in test-data/real-sms.json using the shape of real-sms.example.json, then run:
 *   npx jest __tests__/RealSms.test.ts
 * The file is ignored by git, so your messages are never uploaded. Without it this test is skipped.
 */
const FILE = path.join(__dirname, '..', 'test-data', 'real-sms.json');
const have = fs.existsSync(FILE);
const maybe = have ? test : test.skip;

maybe('the parser reads at least 90% of real messages correctly', () => {
  const rows: any[] = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const misses: string[] = [];
  let right = 0;
  rows.forEach((r, i) => {
    const got = parseBankSMS(r.text);
    const ok = r.type === 'ignore'
      ? got === null
      : !!got && got.type === r.type && Math.round(got.amount) === Math.round(r.amount) && (!r.merchant || (got.merchant || '').toLowerCase().includes(String(r.merchant).toLowerCase()));
    if (ok) right++; else misses.push(`#${i + 1} expected ${r.type} ${r.amount ?? ''} ${r.merchant ?? ''} | got ${got ? `${got.type} ${got.amount} ${got.merchant}` : 'nothing'}`);
  });
  const pct = Math.round((right / rows.length) * 100);
  // eslint-disable-next-line no-console
  console.log(`Parser accuracy: ${right}/${rows.length} (${pct}%)\n${misses.join('\n')}`);
  expect(pct).toBeGreaterThanOrEqual(90);
});

test('the example file stays valid, so the shape is always documented', () => {
  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test-data', 'real-sms.example.json'), 'utf8'));
  expect(ex.length).toBeGreaterThan(1);
  ex.forEach((r: any) => expect(['debit', 'credit', 'ignore']).toContain(r.type));
  const rows = ex.map((r: any) => parseBankSMS(r.text));
  expect(rows[0]?.type).toBe('debit');
  expect(rows[2]).toBeNull();
});
