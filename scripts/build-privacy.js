// Builds docs/privacy.html from src/legal/policy.json.  Usage: node scripts/build-privacy.js you@example.com
const fs = require('fs'); const path = require('path');
const policy = require('../src/legal/policy.json');
const email = process.argv[2];
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('Give your contact email:  node scripts/build-privacy.js you@example.com'); process.exit(1); }
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fill = t => esc(t.split('{{contact}}').join(email)).replace(new RegExp(esc(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), `<a href="mailto:${email}">${esc(email)}</a>`);
const body = policy.sections.map(s => `<h2>${esc(s.heading)}</h2>\n${s.body.map(p => `<p>${fill(p)}</p>`).join('\n')}`).join('\n');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(policy.title)}</title>
<style>:root{color-scheme:light dark}body{font:16px/1.65 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:24px 16px 64px;background:#0b0d10;color:#e8eaed}h1{font-size:28px}h2{font-size:18px;margin-top:32px}p{color:#b8bdc6}a{color:#6ee7b7}small{color:#8a909a}@media (prefers-color-scheme:light){body{background:#fff;color:#111}p{color:#333}small{color:#666}a{color:#047857}}</style></head><body>
<h1>${esc(policy.title)}</h1><p><small>Version ${esc(policy.version)}</small></p><p>${esc(policy.intro)}</p>
${body}
</body></html>`;
fs.mkdirSync(path.join(__dirname, '..', 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'privacy.html'), html);
console.log('Wrote docs/privacy.html. Upload it to your website so it is reachable at the POLICY_URL in src/lib/legal.ts.');
