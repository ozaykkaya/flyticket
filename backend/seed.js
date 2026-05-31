const bcrypt = require('bcryptjs');
const db = require('./db');
const cities = require('./data/cities');

async function seed() {
  // Seed cities
  const existingCities = db.find('cities');
  if (existingCities.length === 0) {
    for (const city of cities) {
      db.upsert('cities', 'city_id', city.city_id, city);
    }
    console.log('81 sehir yuklendi.');
  }

  // Seed admin
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';

  const existingAdmin = db.findOne('admins', { username });
  if (!existingAdmin) {
    const hashed = await bcrypt.hash(password, 10);
    db.insert('admins', { username, password: hashed });
    console.log('Admin kullanicisi olusturuldu.');
  }
}

module.exports = seed;
