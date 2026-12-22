// Node 18+ handlers shared by Express and Vercel. No credentials go to the browser.
const currencies = new Set(['INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD']);

async function marketData(endpoint, params) {
  const key = process.env.CMC_API?.trim();
  const base = 'https://pro-api.coinmarketcap.com' + (key ? '' : '/public-api');
  const url = new URL(base + '/v3/cryptocurrency/' + endpoint + '/latest');
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: key ? { 'X-CMC_PRO_API_KEY': key } : {},
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Object.assign(new Error('Market request failed'), { status: response.status });
  const { data } = await response.json();
  if (!Array.isArray(data) || !data.length) throw new Error('Missing market data');
  return data;
}

function handle(load, maxAge) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).json({ error: 'Use GET' });
    }
    const query = new URL(req.url, 'http://localhost').searchParams;
    const currency = (query.get('convert') || 'INR').toUpperCase();
    if (!currencies.has(currency)) return res.status(400).json({ error: 'Unsupported currency' });
    try {
      const result = await load(query, currency);
      if (!result) return res.status(400).json({ error: 'Invalid market query' });
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=' + maxAge);
      return res.status(200).json(result);
    } catch (error) {
      // Never return upstream details or headers to a public client.
      if (error.status === 429) {
        res.setHeader('Retry-After', '60');
        return res.status(429).json({ error: 'Market data rate limit reached. Try again in a minute.' });
      }
      console.warn('Market data unavailable', error.status || error.name);
      return res.status(502).json({ error: 'Market data is temporarily unavailable. Please retry.' });
    }
  };
}

exports.coins = handle(async (query, currency) => {
  const limit = Number(query.get('limit') || 5000);
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000) return;
  const data = await marketData('listings', { start: 1, limit, convert: currency });
  return data.map(coin => {
    const quote = coin.quote?.find(item => item.symbol === currency);
    return {
      id: coin.slug, symbol: coin.symbol, name: coin.name, cmc_id: coin.id,
      image: 'https://s2.coinmarketcap.com/static/img/coins/64x64/' + coin.id + '.png',
      market_cap: quote?.market_cap ?? null,
      current_price: { [currency.toLowerCase()]: quote?.price ?? null },
      change24h: quote?.percent_change_24h ?? null
    };
  });
}, 120);

exports.price = handle(async (query, currency) => {
  const slug = query.get('ids');
  const symbol = query.get('symbol');
  if (!/^[a-z0-9][a-z0-9.-]{0,127}$/i.test(slug || symbol || '')) return;
  const selector = slug ? { slug } : { symbol };
  const data = await marketData('quotes', { ...selector, convert: currency });
  return Object.fromEntries(data.map(coin => {
    const quote = coin.quote?.find(item => item.symbol === currency);
    return [coin.slug, {
      id: coin.slug, name: coin.name, symbol: coin.symbol,
      prices: { [currency.toLowerCase()]: quote?.price ?? null },
      change24h: quote?.percent_change_24h ?? null
    }];
  }));
}, 30);
