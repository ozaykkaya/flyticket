const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

const router = express.Router();

router.post('/login', (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      const error = new Error('Kullanıcı adı ve şifre gerekli.');
      error.status = 400;
      throw error;
    }

    const admin = db.findOne('admins', { username });
    if (!admin) {
      const error = new Error('Geçersiz admin bilgileri.');
      error.status = 401;
      throw error;
    }

    const isMatch = bcrypt.compareSync(password, admin.password);
    if (!isMatch) {
      const error = new Error('Geçersiz admin bilgileri.');
      error.status = 401;
      throw error;
    }

    const secret = process.env.JWT_SECRET || 'flyticket_secret_key';
    const token = jwt.sign(
      { adminId: admin._id, username: admin.username },
      secret,
      { expiresIn: '24h' }
    );

    res.json({ token, username: admin.username });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
