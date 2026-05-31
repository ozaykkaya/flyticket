const express = require('express');
const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function generateTicketId() {
  return 'TK-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
}

// GET /tickets — list all tickets (Admin only)
router.get('/', requireAdmin, (req, res, next) => {
  try {
    const tickets = db.find('tickets');
    // Populate flight data for each ticket
    const result = tickets.map(t => {
      const flight = db.findById('flights', t.flight_id);
      return { ...t, flight };
    });
    // Sort by creation date descending (newest first)
    result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /tickets — book a ticket
router.post('/', (req, res, next) => {
  try {
    const { passenger_name, passenger_surname, passenger_email, flight_id, seat_number } = req.body;

    if (!passenger_name || !passenger_surname || !passenger_email || !flight_id) {
      throw httpError(400, 'Yolcu bilgileri ve uçuş ID gerekli.');
    }

    const normalizedEmail = passenger_email.trim().toLowerCase();

    // Check flight exists
    const flight = db.findById('flights', flight_id);
    if (!flight) throw httpError(404, 'Uçuş bulunamadı.');

    // Check available seats
    if (flight.seats_available <= 0) throw httpError(400, 'Bu uçuşta boş koltuk kalmadı.');

    // Check seat taken
    if (seat_number) {
      const seatTaken = db.findOne('tickets', { flight_id, seat_number });
      if (seatTaken) throw httpError(409, 'Seçilen koltuk zaten dolu.');
    }

    // Decrease available seats
    db.update('flights', flight_id, { seats_available: flight.seats_available - 1 });

    // Create ticket
    const ticket = db.insert('tickets', {
      ticket_id: generateTicketId(),
      passenger_name,
      passenger_surname,
      passenger_email: normalizedEmail,
      flight_id,
      seat_number: seat_number || undefined
    });

    res.status(201).json({ ticket, flight });
  } catch (err) {
    next(err);
  }
});

// GET /tickets/:email — list tickets by email
router.get('/:email', (req, res, next) => {
  try {
    const email = decodeURIComponent(req.params.email).trim().toLowerCase();
    const tickets = db.find('tickets', { passenger_email: email });

    // Populate flight data
    const result = tickets.map(t => {
      const flight = db.findById('flights', t.flight_id);
      return { ...t, flight };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
