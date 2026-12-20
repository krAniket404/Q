import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import InsightCards, { Insight, mixKinds } from '../src/components/home/InsightCards';
import { THEMES } from '../src/theme/themes';

const hike = (text: string): Insight => ({ kind: 'hike', icon: 'trending-up', title: 'Subscription went up', figure: 231, rupee: true, unit: 'was ₹37', from: 37, text });
const items: Insight[] = [hike('A'), hike('B'), { kind: 'late', icon: 'weather-night', title: 'Late nights', figure: 10, unit: 'purchases', share: 0.2, text: 'Between 10 PM and 4 AM.' }, { kind: 'sweep', icon: 'piggy-bank-outline', title: 'Money left over', figure: 1632, rupee: true, text: 'Unspent.' }];

test('one of each kind comes before repeats', () => {
  expect(mixKinds(items).map(i => i.kind)).toEqual(['hike', 'late', 'sweep', 'hike']);
});

test('cards show their figures and the left-over money can be moved to a goal', async () => {
  const onSweep = jest.fn(); let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => { r = ReactTestRenderer.create(<InsightCards items={items} onSweep={onSweep} theme={THEMES.q} />); });
  const text = r!.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string')).join(' ');
  ['What Q sees', '231', 'was ₹37', 'Late nights', '1,632'].forEach(t => expect(text).toContain(t));
  await ReactTestRenderer.act(() => { r!.root.findAll(n => n.props.accessibilityLabel === 'Move it to a goal' && typeof n.props.onPress === 'function')[0].props.onPress(); });
  expect(onSweep).toHaveBeenCalledWith(1632);
  await ReactTestRenderer.act(() => r!.unmount());
});
