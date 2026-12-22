const test = require('node:test');
const assert = require('node:assert/strict');
const coins = require('../api/coins');
const price = require('../api/price');

function request(handler, url, method = 'GET') {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
  return handler({ method, url }, res);
}

const coin = {
  slug: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', id: 1,
  quote: [{ symbol: 'INR', price: 42, percent_change_24h: 0 },
          { symbol: 'EUR', price: 12.25, percent_change_24h: 1.5 }]
};

for (const [keyed, handler, url] of [
  [false, coins, '/api/coins?limit=1'],
  [true, price, '/api/price?ids=bitcoin&convert=EUR']
]) {
  test(keyed ? 'Keyed price uses the selected currency' : 'Public listings need no key', async t => {
    const previous = process.env.CMC_API;
    t.after(() => {
      if (previous === undefined) delete process.env.CMC_API;
      else process.env.CMC_API = previous;
    });
    if (keyed) process.env.CMC_API = 'unit-test';
    else delete process.env.CMC_API;
    const stub = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [coin] }));
    const res = await request(handler, url);
    assert.equal(res.code, 200);
    const [upstream, options] = stub.mock.calls[0].arguments;
    assert.equal(upstream.origin, 'https://pro-api.coinmarketcap.com');
    assert.equal(upstream.pathname.startsWith('/public-api/'), !keyed);
    assert.equal(options.headers['X-CMC_PRO_API_KEY'], keyed ? 'unit-test' : undefined);
    assert.equal(JSON.stringify(res.body).includes('unit-test'), false);
    if (keyed) {
      assert.equal(upstream.searchParams.get('slug'), 'bitcoin');
      assert.equal(res.body.bitcoin.prices.eur, 12.25);
    } else {
      assert.equal(res.body[0].current_price.inr, 42);
      assert.equal(res.body[0].change24h, 0);
    }
  });
}

test('Bad parameters and unsupported methods never reach CoinMarketCap', async t => {
  const stub = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected request'); });
  assert.equal((await request(coins, '/api/coins?limit=5001')).code, 400);
  assert.equal((await request(price, '/api/price')).code, 400);
  assert.equal((await request(price, '/api/price?ids=bitcoin&convert=AAA')).code, 400);
  assert.equal((await request(coins, '/api/coins', 'POST')).code, 405);
  assert.equal(stub.mock.calls.length, 0);
});

test('Rate limits are returned without upstream details or public caching', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('private details', { status: 429 }));
  const result = await request(price, '/api/price?symbol=BTC');
  assert.equal(result.code, 429);
  assert.equal(result.headers['Cache-Control'], 'no-store');
  assert.equal(result.headers['Retry-After'], '60');
  assert.doesNotMatch(JSON.stringify(result.body), /private details/);
});
