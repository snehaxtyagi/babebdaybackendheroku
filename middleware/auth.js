const jwt = require('jsonwebtoken');

// Super secure admin credentials (environment variables me store karna)
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin_love_2024';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'NilakhiMyLove@2024';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_love_key_2024';

// Admin login middleware
const authenticateAdmin = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }
    req.admin = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

// Generate admin token
const generateAdminToken = (username) => {
  return jwt.sign(
    { username, role: 'admin' },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
};

// Validate admin credentials
const validateAdminCredentials = (username, password) => {
  return username === ADMIN_USERNAME && password === ADMIN_PASSWORD;
};

module.exports = {
  authenticateAdmin,
  generateAdminToken,
  validateAdminCredentials,
  ADMIN_USERNAME,
  ADMIN_PASSWORD
};
