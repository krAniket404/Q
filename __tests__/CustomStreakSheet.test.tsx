import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CustomStreakSheet from '../src/components/home/CustomStreakSheet';
import { THEMES } from '../src/theme/themes';

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
const theme = THEMES.q;
const press = (root: renderer.ReactTestRenderer, label: string) => act(() => { root.root.findByProps({ accessibilityLabel: label, accessibilityRole: 'button' }).props.onPress(); });

test('asks for a shop name, then saves the streak', () => {
  const onSave = jest.fn();
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<CustomStreakSheet visible onClose={() => {}} onSave={onSave} theme={theme} />); });
  press(r, 'Start streak');
  expect(onSave).not.toHaveBeenCalled();
  expect(JSON.stringify(r.toJSON())).toMatch(/shop or app name/);
  act(() => { r.root.findByProps({ placeholder: 'Swiggy, Zomato' }).props.onChangeText('Swiggy, Zomato'); });
  press(r, 'Start streak');
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onSave.mock.calls[0][0]).toMatchObject({ kind: 'merchant', keywords: ['Swiggy', 'Zomato'], goalDays: 7, name: 'No Swiggy or Zomato' });
});

test('no-spend streak needs nothing else', () => {
  const onSave = jest.fn();
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<CustomStreakSheet visible onClose={() => {}} onSave={onSave} theme={theme} />); });
  press(r, 'No spend day'); press(r, 'Start streak');
  expect(onSave.mock.calls[0][0].kind).toBe('nospend');
});
