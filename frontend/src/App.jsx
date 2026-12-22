import React, { useEffect, useState } from 'react';
import './styles.css';

const formatPrice = value => value.toLocaleString(undefined, { maximumSignificantDigits: 10 });

async function getJSON(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) {
    throw new Error(response.status === 429
      ? "Market data rate limit reached. Try again in a minute."
      : "Market data is temporarily unavailable.");
  }
  return response.json();
}

const FIAT_LABEL = {
  usd: "USD",
  inr: "INR",
  eur: "EUR",
  gbp: "GBP",
  aed: "AED",
  aud: "AUD"
};

export default function App() {
  const [coins, setCoins] = useState([]);
  const [fromCoin, setFromCoin] = useState("");
  const [toFiat, setToFiat] = useState("inr");
  const [amount, setAmount] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [selectedCoinDetails, setSelectedCoinDetails] = useState(null);
  const [dark, setDark] = useState(false);

  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  // Keep the coin list in INR while the selected quote uses the requested fiat.
  useEffect(() => {
    if (coins.length) return;
    const controller = new AbortController();
    setError("");
    getJSON("/api/coins?limit=5000&convert=INR", controller.signal)
      .then(data => {
        if (!Array.isArray(data) || !data.length) throw new Error("No coins available.");
        setCoins(data);
        setFromCoin(data[0].id);
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [coins.length, retry]);

  useEffect(() => {
    if (!fromCoin) return;
    const controller = new AbortController();
    setResult(null);
    setSelectedCoinDetails(null);
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ ids: fromCoin, convert: FIAT_LABEL[toFiat] });
    getJSON('/api/price?' + params, controller.signal)
      .then(data => {
        if (!Number.isFinite(data[fromCoin]?.prices?.[toFiat])) {
          throw new Error("Price unavailable for this currency.");
        }
        if (!controller.signal.aborted) setSelectedCoinDetails(data[fromCoin]);
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fromCoin, toFiat, retry]);

  const price = selectedCoinDetails?.id === fromCoin ? selectedCoinDetails?.prices?.[toFiat] : null;
  const validAmount = amount !== "" && Number(amount) >= 0 && Number.isFinite(price * Number(amount));
  const convert = () => {
    if (Number.isFinite(price) && validAmount) setResult(formatPrice(price * Number(amount)));
  };

  const filtered = Array.isArray(coins)
    ? coins.filter(c => {
        const q = searchQ.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.symbol.toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <div className={dark ? "app-wrap dark" : "app-wrap"}>
      <header className="top">
        <div className="brand">
          <span className="mark">C</span> Crypto Converter
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 13 }}>Dark</label>
          <input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} />
        </div>
      </header>

      <main className="grid">
        <aside className="card left">
          {!coins.length && !error && <p role="status">Loading coins…</p>}
          <h3>Coins</h3>
          <input placeholder="Search coin" value={searchQ} onChange={e => setSearchQ(e.target.value)} />

          <div className="coin-list">
            {filtered.slice(0, 200).map(c => (
              <div key={c.id} className="coin-item" onClick={() => setFromCoin(c.id)}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <img loading="lazy" alt="" src={c.image} width="28" height="28" />
                  <div>
                    <div className="name">{c.name}</div>
                    <div className="small-muted">{c.symbol.toUpperCase()}</div>
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <div className="small-muted">
                    {c.current_price.inr == null ? "—" : "₹" + formatPrice(c.current_price.inr)}
                  </div>
                  <button className="btn small">Use</button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="card right">
          <h2>Convert</h2>
          {error && <p role="alert">{error}{" "}
            <button className="btn small" onClick={() => setRetry(v => v + 1)}>Retry</button>
          </p>}

          <div className="converter">
            <div style={{ flex: 1 }}>
              <label>From (crypto)</label>
              <select value={fromCoin} onChange={e => setFromCoin(e.target.value)}>
                {coins.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.symbol.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ width: 160 }}>
              <label>To (fiat)</label>
              <select value={toFiat} onChange={e => setToFiat(e.target.value)}>
                <option value="inr">🇮🇳 INR</option>
                <option value="usd">🇺🇸 USD</option>
                <option value="eur">🇪🇺 EUR</option>
                <option value="gbp">🇬🇧 GBP</option>
                <option value="aed">🇦🇪 AED</option>
                <option value="aud">🇦🇺 AUD</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label>Amount</label>
            <input type="number" min="0" step="any" value={amount} onChange={e => { setAmount(e.target.value); setResult(null); }} />
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={loading || !Number.isFinite(price) || !validAmount} onClick={convert}>Convert</button>
            <button className="btn secondary" onClick={() => { setAmount(1); setResult(null); }}>
              Reset
            </button>
          </div>

          <div style={{ marginTop: 18 }}>
            <div className="section-title">Result</div>
            <div className="big" aria-live="polite">
              {loading ? "Loading..." : result ? `${FIAT_LABEL[toFiat]} ${result}` : "—"}
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            {Number.isFinite(price) && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <strong>{selectedCoinDetails.symbol}</strong>
                <span>{FIAT_LABEL[toFiat]} {formatPrice(price)}</span>
                {selectedCoinDetails.change24h != null &&
                  <span>{selectedCoinDetails.change24h.toFixed(2)}% (24h)</span>}
              </div>
            )}
            <p className="footer-note">Market data from <a href="https://coinmarketcap.com/" target="_blank" rel="noreferrer">CoinMarketCap</a></p>
          </div>
        </section>
      </main>
    </div>
  );
}
