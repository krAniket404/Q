import React from 'react';
import renderer, { act } from 'react-test-renderer';
import ErrorBoundary from '../src/components/ErrorBoundary';
import Text from '../src/components/ui/Text';

let explode = true;
const Bomb = () => { if (explode) throw new Error('boom'); return <Text>fine</Text>; };
const words = (n: any): string => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(words).join('') : words(n.children));

beforeEach(() => { explode = true; jest.spyOn(console, 'error').mockImplementation(() => {}); jest.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => jest.restoreAllMocks());

test('a screen that throws is replaced by a calm page, not a closed app', () => {
  const onError = jest.fn();
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<ErrorBoundary onError={onError}><Bomb /></ErrorBoundary>); });
  expect(words(r.toJSON())).toMatch(/Something went wrong/);
  expect(words(r.toJSON())).toMatch(/Your data is safe/);
  expect(onError).toHaveBeenCalledTimes(1);
});

test('Try again draws the screen again', () => {
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<ErrorBoundary><Bomb /></ErrorBoundary>); });
  explode = false;
  act(() => { r.root.findByProps({ accessibilityLabel: 'Try again' }).props.onPress(); });
  expect(words(r.toJSON())).toBe('fine');
});

test('when nothing fails it is invisible', () => {
  explode = false;
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<ErrorBoundary><Bomb /></ErrorBoundary>); });
  expect(words(r.toJSON())).toBe('fine');
});

test('text follows the phone size up to 1.3x and no further, unless a screen says otherwise', () => {
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<Text>hi</Text>); });
  expect((r.toJSON() as any).props.maxFontSizeMultiplier).toBe(1.3);
  act(() => { r = renderer.create(<Text maxFontSizeMultiplier={2}>hi</Text>); });
  expect((r.toJSON() as any).props.maxFontSizeMultiplier).toBe(2);
});
