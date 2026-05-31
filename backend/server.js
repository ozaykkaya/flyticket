const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const citiesRouter = require('./routes/cities');
const flightsRouter = require('./routes/flights');
const ticketsRouter = require('./routes/tickets');
const adminRouter = require('./routes/admin');

const app = express();
app.use(cors());
app.use(express.json());

// Serve the frontend files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/api-status', (req, res) => {
  res.json({ message: 'FlyTicket API running' });
});

app.use('/cities', citiesRouter);
app.use('/flights', flightsRouter);
app.use('/tickets', ticketsRouter);
app.use('/admin', adminRouter);

// Fallback — serve index.html for any unknown route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || 'Server error'
  });
});

const port = process.env.PORT || 5000;

// Auto-seed on first run
const seed = require('./seed');
seed().then(() => {
  app.listen(port, () => {
    console.log('');
    console.log('===========================================');
    console.log('  FlyTicket basariyla basladi!');
    console.log('===========================================');
    console.log(`  Tarayicida ac: http://localhost:${port}`);
    console.log('  Kapatmak icin: CTRL+C');
    console.log('===========================================');
    console.log('');
  });
}).catch(err => {
  console.error('Seed hatasi:', err.message);
  // Start anyway even if seed fails
  app.listen(port, () => {
    console.log(`FlyTicket API listening on port ${port}`);
  });
});
