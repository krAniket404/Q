import { categorizeMerchant, categoryFor, unsortedPayees } from '../src/lib/categorizer';

test.each([
  ['Sree Super M', 'Groceries'], ['Balaji Kirana', 'Groceries'], ['Dmart', 'Groceries'], ['Swiggy Instamart', 'Groceries'],
  ['Juice Fy', 'Dining & Delivery'], ['Sathish Food', 'Dining & Delivery'], ['Sri Tiffins', 'Dining & Delivery'], ['Swiggy', 'Dining & Delivery'],
  ['Sai Medical Store', 'Health'], ['Tsrtc', 'Travel'], ['Uber', 'Travel'], ['Amazon', 'Shopping'], ['Jio', 'Bills'], ['Netflix', 'Entertainment'], ['Style Salon', 'Personal Care'],
])('%s is %s', (name, category) => expect(categorizeMerchant(name)).toBe(category));

test('people are not mistaken for shops', () => {
  ['Nicolas D', 'Martin Raj', 'Chaitanya K', 'Basuki Nath', 'Teja Reddy', 'Spandana', 'Unknown', ''].forEach(n => expect([n, categorizeMerchant(n)]).toEqual([n, 'Other']));
});

test('a personal choice wins, one payment before one payee, and never spreads across Unknown', () => {
  expect(categoryFor({ merchant: 'Uber' }, { Uber: 'Bills' })).toBe('Bills');
  expect(categoryFor({ id: '1', merchant: 'Uber' }, { Uber: 'Bills' }, { 1: 'Health' })).toBe('Health');
  expect(categoryFor({ id: '2', merchant: 'Unknown' }, { Unknown: 'Health' }, { 1: 'Health' })).toBe('Other');
  expect(categoryFor({ merchant: 'Ravi' }, { Ravi: 'Food' })).toBe('Dining & Delivery');
});

test('unsorted payees are grouped, biggest first, without sorted ones, income or Unknown', () => {
  const t = (merchant: string, amount: number, category = 'Other', type = 'debit') => ({ merchant, amount, category, type, date: new Date(), bank: '', raw: '' }) as any;
  expect(unsortedPayees([t('A', 10), t('B', 50), t('A', 20), t('C', 99), t('Unknown', 500), t('D', 9, 'Bills'), t('E', 9, 'Other', 'credit')], { C: 'Other' }))
    .toEqual([{ merchant: 'B', total: 50, count: 1 }, { merchant: 'A', total: 30, count: 2 }]);
});
