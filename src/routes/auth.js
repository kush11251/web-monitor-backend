const express = require('express');
const router = express.Router();
const { signup, login, logout, changePassword, refreshToken } = require('../controllers/authController');

const authMiddleware = require('../middleware/authMiddleware');

// POST /api/auth/signup
router.post('/signup', signup);

// POST /api/auth/login
router.post('/login', login);

router.post('/logout', authMiddleware, logout);
router.post('/change-password', authMiddleware, changePassword);
router.post('/refresh-token', refreshToken) // No authMiddleware - uses refresh token from body

module.exports = router;
