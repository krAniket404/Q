import policy from '../legal/policy.json';

/** Replace before the app goes to testers. scripts/pre-release-check.js stops the build while this is a placeholder. */
export const CONTACT_EMAIL = 'qfice366@gmail.com';
/** Where the same policy is hosted on the web (docs/privacy.html). Play Store needs a public link. */
export const POLICY_URL = 'https://q-marketing-website.vercel.app/privacy.html';
export const CONSENT_KEY = 'consent_v1';

export const POLICY_VERSION: string = policy.version;
export const CONSENT_SHORT: string = policy.consentShort;
const fill = (t: string) => t.split('{{contact}}').join(CONTACT_EMAIL);
export const POLICY_TITLE: string = policy.title;
export const POLICY_INTRO: string = policy.intro;
export const POLICY_SECTIONS: { heading: string; body: string[] }[] = policy.sections.map(s => ({ heading: s.heading, body: s.body.map(fill) }));

export const consentRecord = () => JSON.stringify({ version: POLICY_VERSION, at: new Date().toISOString() });
/** Consent counts only if it was given to the current version of the policy. */
export function consentIsCurrent(stored: string | null | undefined): boolean {
  if (!stored) { return false; }
  try { return JSON.parse(stored)?.version === POLICY_VERSION; } catch { return false; }
}
