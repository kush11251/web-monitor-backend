const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  // console.log('Verifying token:', token);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // attach minimal user info to req.user
    // console.log('Token decoded:', decoded);
    const user = await User.findOne({uuid: decoded.uuid}).select('-password');
    // console.log('User fetched from DB:', user);
    if (!user || user.isDeleted) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    req.user = user;
    next();
  } catch (err) {
    console.error('auth error', err);
    return res.status(401).json({ success: false, message: 'Token invalid or expired' });
  }
};

module.exports = authMiddleware;
