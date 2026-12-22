# Live Crypto Converter

Search up to 5,000 cryptocurrencies and convert an amount to INR, USD, EUR, GBP, AED or AUD. The list shows INR prices. Each selection requests a quote in the chosen currency from CoinMarketCap. Market prices can change between requests.

## Deploy on Vercel

The Vercel setup is on the `vercel-deploy` branch. To deploy it directly with the Vercel CLI, check out that branch, sign in, and run `vercel --prod` from the repository root. Confirm the intended account and project when prompted.

For automatic deployments from GitHub, use the branch containing `vercel.json` as the production branch.

1. [Import the existing GitHub repository](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fvedavyas058%2Flive-crypto-convertor). If the import uses `main`, make sure the deployment changes have been merged there first.
2. Keep the **Root Directory** at the repository root (`./`). Leave build settings at their defaults so Vercel reads `vercel.json`.
3. Select **Deploy**. Open the site and verify that the coin list and conversion load. You can check a single quote at `/api/price?ids=bitcoin&convert=INR`.

Vercel builds the React app into `frontend/dist` and serves the two Node functions in `api/`. The frontend calls them on the same domain. A separate Render server is optional.

## CoinMarketCap

Without a key, the server uses the [public API](https://coinmarketcap.com/api/documentation/pro-api-reference/keyless-public-api), which has shared rate limits. Vercel can cache the list for two minutes and individual quotes for 30 seconds.

For a personal API allowance, add `CMC_API` in the Vercel project's **Settings → Environment Variables** for Production and redeploy. Use a fresh key if an earlier key was ever public. Keep secrets out of Git and never add a `VITE_` prefix to this key.

## Local development

Use Node.js 22 or newer. Run each block from the repository root in a separate terminal. For a local key, optionally create `backend/.env` with a single `CMC_API` entry.

```sh
npm ci --prefix backend
npm start --prefix backend
```

```sh
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open the URL printed by Vite. It forwards API calls to port 5001. Run `node --test backend/market.test.js` for offline tests.

## Optional Render service

For a standalone API, choose Node, root directory `backend`, build command `npm ci` and start command `npm start`. The health check path is `/`. The service reads Render's assigned port and its own optional `CMC_API` variable. The Vercel deployment uses its own server functions.
