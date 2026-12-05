// Usage: node scripts/check-live.mjs <url>
// Checks a deployed (or local) build at phone width: weights, overflow, key labels, emergency screens.
// Vercel previews are login-protected: set VERCEL_AUTOMATION_BYPASS_SECRET to let the script in.
import { chromium } from '@playwright/test';

const url = process.argv[2];
if (!url) {
  console.error('usage: node scripts/check-live.mjs <url>');
  process.exit(2);
}

const ALLOWED_WEIGHTS = ['400', '600', '700'];
const failures = [];
const fail = (msg) => failures.push(msg);

const browser = await chromium.launch({ channel: 'chrome' });
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: secret ? { 'x-vercel-protection-bypass': secret } : {},
});
const page = await context.newPage();
await page.goto(url, { waitUntil: 'networkidle' });

if (!(await page.title()).includes('AnesthAssist')) {
  fail('page is not the app (login wall? set VERCEL_AUTOMATION_BYPASS_SECRET)');
} else {
  // Runs in the page: weights of text-bearing elements, sideways overflow, small uppercase text.
  const scan = () =>
    page.evaluate(() => {
      const weights = new Set();
      const smallCaps = [];
      document.querySelectorAll('body *').forEach((el) => {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
        const cs = getComputedStyle(el);
        weights.add(cs.fontWeight);
        if (cs.textTransform === 'uppercase' && parseFloat(cs.fontSize) <= 15 && el.textContent.trim().length > 3)
          smallCaps.push(el.textContent.trim().slice(0, 30));
      });
      const d = document.documentElement;
      return { weights: [...weights], overflow: d.scrollWidth > d.clientWidth, smallCaps };
    });

  const judge = (name, r) => {
    const extra = r.weights.filter((w) => !ALLOWED_WEIGHTS.includes(w));
    if (extra.length) fail(`${name}: font weights ${extra.join(', ')}`);
    if (r.overflow) fail(`${name}: horizontal overflow`);
    // The AnesthAssist wordmark is the one intentional small uppercase.
    const caps = r.smallCaps.filter((t) => !/anesthassist/i.test(t));
    if (caps.length) fail(`${name}: small uppercase text: ${caps.slice(0, 3).join(' | ')}`);
  };

  if (!(await page.getByText('Anesthesia type').first().isVisible())) fail('home: "Anesthesia type" label missing');
  judge('home', await scan());

  await page.getByRole('button', { name: /sos/i }).first().click();
  for (const tab of ['LAST', 'MH', 'CICO']) {
    await page.getByRole('radio', { name: tab, exact: true }).click();
    judge(tab, await scan());
  }
}

await browser.close();
if (failures.length) {
  console.error(`FAIL ${url}\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`OK ${url}: weights 400/600/700 only, no overflow, no small uppercase on home, LAST, MH, CICO`);
