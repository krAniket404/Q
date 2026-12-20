import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import ConsentScreen from '../src/screens/ConsentScreen';
import { CONSENT_SHORT, POLICY_SECTIONS, POLICY_VERSION, consentIsCurrent, consentRecord, CONTACT_EMAIL } from '../src/lib/legal';
import { THEMES } from '../src/theme/themes';

const theme: any = Object.values(THEMES)[0];
const allText = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' | ');
const by = (r: ReactTestRenderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

describe('consent record', () => {
  test('missing, damaged or old-version consent does not count', () => {
    expect(consentIsCurrent(null)).toBe(false); expect(consentIsCurrent('')).toBe(false); expect(consentIsCurrent('{bad')).toBe(false);
    expect(consentIsCurrent(JSON.stringify({ version: '1999-01-01' }))).toBe(false);
  });
  test('a fresh record counts', () => { expect(consentIsCurrent(consentRecord())).toBe(true); expect(JSON.parse(consentRecord()).version).toBe(POLICY_VERSION); });
});

describe('policy text', () => {
  test('short consent is short and says what matters', () => {
    expect(CONSENT_SHORT.length).toBeLessThan(500);
    expect(CONSENT_SHORT).toMatch(/bank and UPI/); expect(CONSENT_SHORT).toMatch(/one-time passwords/); expect(CONSENT_SHORT).toMatch(/never sold/);
  });
  test('every section has text, and the contact placeholder is filled in', () => {
    expect(POLICY_SECTIONS.length).toBeGreaterThan(5);
    POLICY_SECTIONS.forEach(s => { expect(s.body.length).toBeGreaterThan(0); s.body.forEach(p => expect(p).not.toContain('{{contact}}')); });
    expect(POLICY_SECTIONS.flatMap(s => s.body).join(' ')).toContain(CONTACT_EMAIL);
  });
  test('what it says matches what the app does: no raw message upload, no selling', () => {
    const t = POLICY_SECTIONS.flatMap(s => s.body).join(' ');
    expect(t).toMatch(/not uploaded/); expect(t).toMatch(/do not sell/);
  });
});

describe('consent screen', () => {
  test('shows the short text, agrees, and opens the full policy', async () => {
    const onAgree = jest.fn(); let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<ConsentScreen theme={theme} onAgree={onAgree} />); });
    expect(allText(r)).toContain('Before we read your messages'); expect(allText(r)).toContain('never sold');
    await ReactTestRenderer.act(async () => { by(r, 'Read the full privacy policy').props.onPress(); });
    expect(allText(r)).toContain('What Q reads on your phone');
    await ReactTestRenderer.act(async () => { by(r, 'I agree and continue').props.onPress(); });
    expect(onAgree).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(() => r.unmount());
  });
});
