import { detectSubscriptionLeaks } from '../src/lib/behavioralEngine';

const charges = (merchant: string, list: [number, number][]) => // [days ago, amount]
  list.map(([ago, amount], i) => ({ id: `${merchant}${i}`, merchant, amount, date: new Date(Date.now() - ago * 864e5), type: 'debit', category: 'Other', bank: '', raw: '' })) as any[];
const rises = (merchant: string, list: [number, number][]) => detectSubscriptionLeaks(charges(merchant, list)).leaks.filter(l => l.type === 'price_hike');

test('ordinary repeat payments are not price rises', () => {
  expect(rises('Mangayarkara', [[2, 30], [5, 15]])).toEqual([]);                      // a shop, days apart
  expect(rises('Mangayarkara', [[2, 30], [32, 15]])).toEqual([]);                     // twice, a month apart by chance
  expect(rises('Sree Super M', [[1, 598], [31, 62], [61, 240]])).toEqual([]);         // monthly, but never a steady price
  expect(rises('Shop', [[1, 60], [31, 50], [40, 50]])).toEqual([]);                   // steady price, irregular days
  expect(rises('Unknown', [[1, 300], [31, 80], [61, 80]])).toEqual([]);               // different payees share this name
});

test('a real subscription that gets dearer is reported', () => {
  expect(rises('Netflix', [[3, 649], [33, 499]])).toEqual([expect.objectContaining({ amount: 649, previousAmount: 499 })]);
  expect(rises('Anytime Gym', [[3, 1200], [33, 1000], [64, 1000]])).toHaveLength(1);
  expect(rises('Netflix', [[3, 499], [33, 499]])).toEqual([]);                        // same price
  expect(rises('Netflix', [[3, 649], [8, 499]])).toEqual([]);                         // not a billing period apart
});
