const jwt = require('jsonwebtoken');

module.exports = function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : null;

  if (!token) {
    const error = new Error('Admin yetkisi gerekli.');
    error.status = 401;
    return next(error);
  }

  try {
    const secret = process.env.JWT_SECRET || 'flyticket_secret_key';
    const payload = jwt.verify(token, secret);
    req.admin = payload;
    return next();
  } catch (err) {
    const error = new Error('Geçersiz veya süresi dolmuş token.');
    error.status = 401;
    return next(error);
  }
};
