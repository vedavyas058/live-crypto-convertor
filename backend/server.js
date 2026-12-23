const express = require('express');
const cors = require('cors');
require('dotenv').config();
const market = require('./market');

const app = express();
app.use(cors());
app.use(express.static(require('node:path').join(__dirname, '../frontend/dist')));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/coins', market.coins);
app.get('/api/price', market.price);

const port = process.env.PORT || 5001;
app.listen(port, '0.0.0.0', () => console.log('Backend running on port ' + port));
