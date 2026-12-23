import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { JSDOM } from 'jsdom';

await build({ configFile: false, logLevel: 'silent', build: { ssr: 'src/analytics.ts', outDir: 'work/analytics-tests' } });
const { startAnalytics, analyticsPath, externalReferrer, utmQuery, toolUse } = await import('../work/analytics-tests/analytics.js');
const views = win => win.dataLayer.map(value => Array.from(value)).filter(value => value[0] === 'event');

test('only production top-level pages load analytics once', () => {
  for (const host of ['localhost', 'preview.example.com']) {
    const { window } = new JSDOM('', { url: `https://${host}/en/` });
    startAnalytics(window);
    assert.equal(window.dataLayer, undefined);
    assert.equal(window.document.scripts.length, 0);
    window.close();
  }
  const { window } = new JSDOM('', { url: 'https://tools.integ.life/en/' });
  startAnalytics(window);
  startAnalytics(window);
  assert.equal(window.document.scripts.length, 1);
  assert.equal(views(window).length, 1);
  assert.deepEqual(views(window)[0][2].send_to, ['G-G9R5B7MNQX', 'G-S3SWEL5RC8']);
  const configs = window.dataLayer.map(value => Array.from(value)).filter(value => value[0] === 'config');
  assert.deepEqual(configs.map(value => value[1]), ['G-G9R5B7MNQX', 'G-S3SWEL5RC8']);
  assert.ok(configs.every(value => value[2].send_page_view === false));
  window.close();
});

test('history navigation counts once and excludes private URL data and titles', () => {
  const { window } = new JSDOM('<title>PRIVATE_TITLE</title>', { url: 'https://tools.integ.life/en/?q=PRIVATE_INPUT#PRIVATE_FRAGMENT' });
  startAnalytics(window);
  window.history.pushState({}, '', '/zh/?q=PRIVATE_QUERY');
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  window.history.replaceState({}, '', '/zh/?q=PRIVATE_REPLACEMENT');
  window.history.pushState({}, '', '/unknown/PRIVATE_PATH');
  assert.deepEqual(views(window).map(value => value[2].page_location), [
    'https://tools.integ.life/en/', 'https://tools.integ.life/zh/', 'https://tools.integ.life/not-found',
  ]);
  assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE_/);
  assert.equal(analyticsPath('/en'), '/en/');
  assert.equal(analyticsPath('/en/unknown-tool/'), '/not-found');
  window.close();
});

test('utm params and an external referrer origin reach the first page_view only', () => {
  assert.equal(utmQuery('?foo=bar&utm_medium=test&utm_source=sitecheck'), '?utm_source=sitecheck&utm_medium=test');
  assert.equal(externalReferrer('https://www.google.com/search?q=x', 'tools.integ.life'), 'https://www.google.com/');
  assert.equal(externalReferrer('https://tools.integ.life/zh/', 'tools.integ.life'), '');
  const { window } = new JSDOM('', { url: 'https://tools.integ.life/en/?utm_source=sitecheck&foo=bar&utm_medium=test', referrer: 'https://www.google.com/search?q=x' });
  startAnalytics(window);
  window.history.pushState({}, '', '/zh/');
  const configs = window.dataLayer.map(value => Array.from(value)).filter(value => value[0] === 'config');
  assert.ok(configs.every(value => value[2].page_referrer === 'https://www.google.com/'));
  assert.deepEqual(views(window).map(value => [value[2].page_location, value[2].page_referrer]), [
    ['https://tools.integ.life/en/?utm_source=sitecheck&utm_medium=test', 'https://www.google.com/'],
    ['https://tools.integ.life/zh/', ''],
  ]);
  assert.doesNotMatch(JSON.stringify(window.dataLayer), /foo/);
  window.close();
});

test('a same-host referrer is not sent', () => {
  const { window } = new JSDOM('', { url: 'https://tools.integ.life/en/', referrer: 'https://tools.integ.life/zh/' });
  startAnalytics(window);
  assert.equal(views(window)[0][2].page_referrer, '');
  window.close();
});

test('the family GTM loader gets the sanitized page, follows route changes and never sends page_view', async () => {
  const { window } = new JSDOM('', { url: 'https://tools.integ.life/en/json-formatter/?q=PRIVATE_INPUT&utm_source=a', referrer: 'https://www.google.com/search?q=PRIVATE_QUERY' });
  const slug = analyticsPath('/en/json-formatter/') === '/not-found' ? null : 'json-formatter';
  startAnalytics(window);
  const plain = () => window.dataLayer.filter(value => typeof value.event === 'string');
  assert.equal(plain()[0].event, 'integ_init');
  assert.equal(plain()[0].integ.ga_id, 'G-G9R5B7MNQX');
  assert.equal(plain()[0].integ.kind, 'tool');
  assert.equal(plain()[0].integ.page_referrer, 'https://www.google.com/');
  assert.equal(plain()[0].integ.page_location, `https://tools.integ.life${slug ? '/en/json-formatter/' : '/not-found'}?utm_source=a`);
  window.history.pushState({}, '', '/zh/?q=PRIVATE_QUERY');
  assert.deepEqual(plain().at(-1).integ.page_location, 'https://tools.integ.life/zh/');
  assert.equal(plain().at(-1).event, 'integ_page');
  assert.equal(plain().at(-1).integ.page_referrer, '');
  toolUse(window);
  assert.equal(plain().at(-1).event, 'integ_page', 'no tool_use outside a tool page');
  if (slug) {
    window.history.pushState({}, '', '/en/json-formatter/');
    toolUse(window);
    assert.deepEqual(JSON.parse(JSON.stringify(plain().at(-1))), { event: 'integ_event', integ_ev: { name: 'tool_use', item: 'json-formatter' } });
  }
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.deepEqual(Array.from(window.document.scripts, s => s.src).filter(src => src.includes('gtm.js')), ['https://www.googletagmanager.com/gtm.js?id=GTM-WCW8475B']);
  assert.ok(!plain().some(value => value.event === 'page_view'));
  assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE_/);
  window.close();
});

test('internal devices: ?internal=1 sets the family cookie and nothing loads; ?internal=0 clears it', () => {
  const silent = window => {
    assert.equal(window.dataLayer, undefined);
    assert.equal(window.document.scripts.length, 0);
  };
  const { window: on } = new JSDOM('', { url: 'https://tools.integ.life/en/json-formatter/?internal=1' });
  startAnalytics(on);
  silent(on);
  assert.match(on.document.cookie, /(?:^|; )integ_internal=1(?:;|$)/);
  toolUse(on);
  silent(on);
  on.close();

  const { window: later } = new JSDOM('', { url: 'https://tools.integ.life/en/' });
  later.document.cookie = 'integ_internal=1; Domain=.integ.life; Path=/; Secure';
  startAnalytics(later);
  silent(later);
  later.close();

  const { window: off } = new JSDOM('', { url: 'https://tools.integ.life/en/?internal=0' });
  off.document.cookie = 'integ_internal=1; Domain=.integ.life; Path=/; Secure';
  startAnalytics(off);
  assert.doesNotMatch(off.document.cookie, /integ_internal/);
  assert.equal(views(off).length, 1);
  off.close();
});

test('VRAM calculator settings in the address never reach analytics', () => {
  const page = 'https://tools.integ.life/en/llm-vram-calculator/';
  const { window } = new JSDOM('', { url: `${page}?mode=fit&params=7.25&layers=full.32.2048&utm_source=a` });
  startAnalytics(window);
  window.history.replaceState(null, '', '/en/llm-vram-calculator/?hw=mac&mac=64&share=71&utm_source=a');
  window.history.pushState(null, '', '/en/llm-vram-calculator/?mode=fit&model=gemma-4-31b');
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  assert.deepEqual(views(window).map(value => value[2].page_location), [`${page}?utm_source=a`]);
  assert.doesNotMatch(JSON.stringify(window.dataLayer.map(value => typeof value.length === 'number' ? Array.from(value) : value)), /mode=|params|7\.25|2048|share|gemma/);
  window.close();
});
