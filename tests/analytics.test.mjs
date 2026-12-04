import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/analytics.js', import.meta.url), 'utf8');
function browser({ url = 'https://reset.example/', referrer = '', storage = new Map(), blockedStorage = false } = {}) {
  let now = 1_000_000;
  const listeners = {}, scripts = [], timers = [];
  const document = {
    currentScript: { dataset: { openpanelClientId: 'public-test-id' } },
    documentElement: { lang: 'en' }, hidden: false, referrer,
    addEventListener: (name, fn) => { listeners[name] = fn; },
    createElement: () => ({}), head: { appendChild: node => scripts.push(node) },
  };
  const window = { setInterval: fn => timers.push(fn) };
  class Element {
    constructor(target) { this.target = target; }
    closest(selector) { return this.target[selector] || null; }
  }
  const context = vm.createContext({
    window, document, location: new URL(url), URL, Element,
    Date: { now: () => now },
    sessionStorage: {
      getItem(key) { if (blockedStorage) throw Error('blocked'); return storage.get(key) ?? null; },
      setItem(key, value) { if (blockedStorage) throw Error('blocked'); storage.set(key, value); },
    },
  });
  vm.runInContext(source, context);
  return {
    window, document, context, scripts, storage,
    filter: window.op.q[0][1].filter,
    global: () => window.op.q.find(item => item[0] === 'setGlobalProperties')[1],
    events: () => window.op.q.filter(item => item[0] === 'track'),
    tick(ms) { now += ms; timers.forEach(fn => fn()); },
    hidden(value) { document.hidden = value; listeners.visibilitychange(); },
    navigate(value) { context.location = new URL(value); },
    click(target) { listeners.click({ target: new Element(target) }); },
  };
}

test('paid landing captures all campaign dimensions and strips unrelated query/fragment', () => {
  const b = browser({ url: 'https://reset.example/zh-CN?utm_source=reddit&utm_medium=paid_social&utm_campaign=launch&utm_content=creative_a&utm_term=ai&utm_id=123&other=private#secret' });
  const properties = b.global();
  assert.equal(properties.utm_source, 'reddit');
  assert.equal(properties.utm_medium, 'paid_social');
  assert.equal(properties.utm_campaign, 'launch');
  assert.equal(properties.utm_content, 'creative_a');
  assert.equal(properties.utm_term, 'ai');
  assert.equal(properties.utm_id, '123');
  assert.equal(properties.landing_page, 'https://reset.example/zh-CN');
  assert.equal(b.scripts[0].src, 'https://openpanel.dev/op1.js');
});

test('conversion retains campaign across navigation and full document reloads', () => {
  const b = browser({ url: 'https://reset.example/?utm_source=x&utm_medium=paid_social&utm_campaign=launch' });
  b.navigate('https://reset.example/guides');
  b.window.agyTrack('telegram_click');
  assert.equal(b.events()[0][2].utm_source, 'x');
  b.navigate('https://reset.example/guides');
  b.window.agyTrack('telegram_click');
  assert.equal(b.events()[1][2].utm_source, 'x');
  const next = browser({ url: 'https://reset.example/zh-CN', storage: b.storage });
  assert.equal(next.global().utm_campaign, 'launch');
});

test('new campaign replaces the old campaign and clears old creative dimensions', () => {
  const b = browser({ url: 'https://reset.example/?utm_source=x&utm_medium=paid_social&utm_content=old' });
  b.navigate('https://reset.example/?utm_source=reddit&utm_medium=paid_social');
  b.window.agyTrack('telegram_click');
  assert.equal(b.events()[0][2].utm_source, 'reddit');
  assert.equal(b.events()[0][2].utm_content, '');
});

test('attribution expires after 30 minutes of inactivity', () => {
  const b = browser({ url: 'https://reset.example/?utm_source=x' });
  b.navigate('https://reset.example/guides');
  b.tick(31 * 60 * 1000);
  b.window.agyTrack('telegram_click');
  assert.equal(b.events().at(-1)[2].utm_source, 'direct');
});

test('paid click identifiers infer Google/Bing source without storing their values', () => {
  for (const [id, expected] of [['gclid', 'google'], ['wbraid', 'google'], ['gbraid', 'google'], ['msclkid', 'bing']]) {
    const b = browser({ url: `https://reset.example/?${id}=secret-click-id` });
    assert.equal(b.global().utm_source, expected);
    assert.equal(b.global().utm_medium, 'cpc');
    assert.ok(!JSON.stringify(b.global()).includes('secret-click-id'));
  }
});

test('referral and direct visits have explicit attribution', () => {
  assert.equal(browser().global().utm_source, 'direct');
  const b = browser({ referrer: 'https://news.ycombinator.com/item?id=123#private' });
  assert.equal(b.global().utm_source, 'news.ycombinator.com');
  assert.equal(b.global().utm_medium, 'referral');
  assert.equal(b.global().entry_referrer, 'https://news.ycombinator.com/item');
});

test('private pages never load the SDK and client navigations stop events', () => {
  for (const path of ['/advertise?session_id=cs_private', '/advertise/manage', '/zh-CN/advertise/manage', '/?email=a@example.com', '/api/email/action?token=private']) {
    const b = browser({ url: `https://reset.example${path}` });
    b.window.agyTrack('telegram_click');
    assert.equal(b.events().length, 0, path);
    assert.equal(b.scripts.length, 0, path);
    assert.equal(b.filter({ type: 'track', payload: { properties: {} } }), false, path);
  }
  const b = browser();
  b.navigate('https://reset.example/advertise/manage');
  b.window.agyTrack('checkout_started');
  assert.equal(b.events().length, 0);
});

test('SDK payloads keep UTM but strip arbitrary query data from paths and referrers', () => {
  const b = browser();
  const event = { type: 'track', payload: { name: 'screen_view', properties: {
    __path: 'https://reset.example/?utm_source=x&unrelated=private#fragment',
    __referrer: 'https://example.com/?sensitive=private',
  } } };
  assert.equal(b.filter(event), true);
  assert.equal(event.payload.properties.__path, 'https://reset.example/?utm_source=x');
  assert.equal(event.payload.properties.__referrer, 'https://example.com/');
});

test('analytics works with blocked storage and never loads on previews', () => {
  const b = browser({ blockedStorage: true, url: 'https://reset.example/?utm_source=x' });
  b.window.agyTrack('telegram_click');
  assert.equal(b.events()[0][2].utm_source, 'x');
  const local = browser({ url: 'http://localhost:3000/?utm_source=test' });
  local.window.agyTrack('telegram_click');
  assert.equal(local.scripts.length, 0);
  assert.equal(local.events().length, 0);
  assert.equal(local.filter({ type: 'track', payload: { properties: {} } }), false);
});

test('engagement counts only visible time, fires once, and remains deduplicated after reload', () => {
  const b = browser();
  b.tick(10000);
  b.hidden(true);
  b.tick(60000);
  b.hidden(false);
  b.tick(19999);
  assert.equal(b.events().length, 0);
  b.tick(1);
  b.tick(5000);
  assert.equal(b.events().filter(e => e[1] === 'engaged_visit').length, 1);
  const reload = browser({ storage: b.storage });
  reload.tick(35000);
  assert.equal(reload.events().filter(e => e[1] === 'engaged_visit').length, 0);
});

test('explicit event attributes send safe dimensions, without duplicate outbound clicks', () => {
  const b = browser();
  b.click({ '[data-analytics-event]': { dataset: { analyticsEvent: 'sponsor_click', product: 'Example', placement: 'slot_1', email: 'private' } } });
  assert.equal(b.events().length, 1);
  assert.equal(b.events()[0][1], 'sponsor_click');
  assert.equal(b.events()[0][2].product, 'Example');
  assert.equal(b.events()[0][2].email, undefined);
  b.click({ 'a[href]': { href: 'https://example.com/?unrelated=private', hasAttribute: () => false } });
  assert.equal(b.events()[1][2].destination, 'https://example.com/');
  b.window.agyTrack('unapproved_event');
  assert.equal(b.events().length, 2);
});
