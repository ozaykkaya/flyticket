const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const cities = db.find('cities');
  cities.sort((a, b) => a.city_name.localeCompare(b.city_name, 'tr'));
  res.json(cities);
});

module.exports = router;
