const express = require('express');
const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function generateFlightId() {
  return 'FL-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function getHourRange(date) {
  const d = new Date(date);
  const start = new Date(d);
  start.setMinutes(0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return { start, end };
}

function validateAndCheckRules(payload, excludeId) {
  const { from_city, to_city, departure_time, arrival_time, price, seats_total, seats_available } = payload;

  if (!from_city || !to_city) throw httpError(400, 'Kalkış ve varış şehirleri gerekli.');
  if (from_city === to_city) throw httpError(400, 'Kalkış ve varış şehri aynı olamaz.');

  const dep = new Date(departure_time);
  const arr = new Date(arrival_time);
  if (isNaN(dep.getTime())) throw httpError(400, 'Geçersiz kalkış zamanı.');
  if (isNaN(arr.getTime())) throw httpError(400, 'Geçersiz varış zamanı.');
  if (dep >= arr) throw httpError(400, 'Varış zamanı kalkış zamanından sonra olmalıdır.');

  const p = Number(price);
  if (!Number.isFinite(p) || p < 0) throw httpError(400, 'Fiyat geçerli ve pozitif olmalıdır.');

  const st = Number(seats_total);
  if (!Number.isFinite(st) || st < 1) throw httpError(400, 'Toplam koltuk en az 1 olmalıdır.');

  const sa = seats_available !== undefined && seats_available !== '' && seats_available !== null
    ? Number(seats_available) : st;
  if (!Number.isFinite(sa) || sa < 0) throw httpError(400, 'Mevcut koltuk negatif olamaz.');
  if (sa > st) throw httpError(400, 'Mevcut koltuk toplam koltuğu aşamaz.');

  // Check city existence
  const cityCount = db.find('cities', {}).filter(
    c => c.city_id === from_city || c.city_id === to_city
  ).length;
  if (cityCount !== 2) throw httpError(400, 'Geçersiz şehir ID\'leri.');

  // Flight rule: no two flights from same city in same hour
  const { start: depStart, end: depEnd } = getHourRange(dep);
  const allFlights = db.find('flights');
  const depConflict = allFlights.find(f =>
    f._id !== excludeId &&
    f.from_city === from_city &&
    new Date(f.departure_time) >= depStart &&
    new Date(f.departure_time) < depEnd
  );
  if (depConflict) throw httpError(409, 'Bu şehirden aynı saatte başka bir uçuş zaten var.');

  // Flight rule: no two flights to same city in same hour
  const { start: arrStart, end: arrEnd } = getHourRange(arr);
  const arrConflict = allFlights.find(f =>
    f._id !== excludeId &&
    f.to_city === to_city &&
    new Date(f.arrival_time) >= arrStart &&
    new Date(f.arrival_time) < arrEnd
  );
  if (arrConflict) throw httpError(409, 'Bu şehre aynı saatte başka bir uçuş zaten varıyor.');

  return {
    from_city,
    to_city,
    departure_time: dep.toISOString(),
    arrival_time: arr.toISOString(),
    price: p,
    seats_total: st,
    seats_available: sa
  };
}

// GET /flights — list/search
router.get('/', (req, res, next) => {
  try {
    let flights = db.find('flights');

    if (req.query.from) {
      flights = flights.filter(f => f.from_city === req.query.from);
    }
    if (req.query.to) {
      flights = flights.filter(f => f.to_city === req.query.to);
    }
    if (req.query.date) {
      const parts = req.query.date.split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) throw httpError(400, 'Geçersiz tarih formatı. YYYY-MM-DD kullanın.');
      const [y, m, d] = parts;
      const start = new Date(y, m - 1, d, 0, 0, 0, 0);
      const end = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
      flights = flights.filter(f => {
        const dt = new Date(f.departure_time);
        return dt >= start && dt < end;
      });
    }

    flights.sort((a, b) => new Date(a.departure_time) - new Date(b.departure_time));
    res.json(flights);
  } catch (err) {
    next(err);
  }
});

// GET /flights/:id
router.get('/:id', (req, res, next) => {
  try {
    const flight = db.findById('flights', req.params.id);
    if (!flight) throw httpError(404, 'Uçuş bulunamadı.');
    res.json(flight);
  } catch (err) {
    next(err);
  }
});

// POST /flights — create (admin)
router.post('/', requireAdmin, (req, res, next) => {
  try {
    const validated = validateAndCheckRules({
      from_city: req.body.from_city,
      to_city: req.body.to_city,
      departure_time: req.body.departure_time,
      arrival_time: req.body.arrival_time,
      price: req.body.price,
      seats_total: req.body.seats_total,
      seats_available: req.body.seats_available !== undefined ? req.body.seats_available : req.body.seats_total
    }, null);

    const flight = db.insert('flights', {
      flight_id: generateFlightId(),
      ...validated
    });

    res.status(201).json(flight);
  } catch (err) {
    next(err);
  }
});

// PUT /flights/:id — update (admin)
router.put('/:id', requireAdmin, (req, res, next) => {
  try {
    const existing = db.findById('flights', req.params.id);
    if (!existing) throw httpError(404, 'Uçuş bulunamadı.');

    const merged = {
      from_city: req.body.from_city ?? existing.from_city,
      to_city: req.body.to_city ?? existing.to_city,
      departure_time: req.body.departure_time ?? existing.departure_time,
      arrival_time: req.body.arrival_time ?? existing.arrival_time,
      price: req.body.price ?? existing.price,
      seats_total: req.body.seats_total ?? existing.seats_total,
      seats_available: req.body.seats_available ?? existing.seats_available
    };

    const validated = validateAndCheckRules(merged, existing._id);
    const updated = db.update('flights', existing._id, validated);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /flights/:id — delete (admin)
router.delete('/:id', requireAdmin, (req, res, next) => {
  try {
    const removed = db.remove('flights', req.params.id);
    if (!removed) throw httpError(404, 'Uçuş bulunamadı.');
    res.json({ message: 'Uçuş silindi.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
