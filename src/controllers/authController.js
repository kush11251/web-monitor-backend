const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const jwt = require('jsonwebtoken');

const saltRounds = parseInt(process.env.SALT_ROUNDS || '10', 10);

exports.signup = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email already in use" });
    }

    const hashed = await bcrypt.hash(password, saltRounds);

    const user = new User({
      uuid: uuidv4(),
      email: email.toLowerCase(),
      password: hashed,
      name
    });

    const { accessToken, refreshToken } = generateToken(user);

    user.refreshToken = refreshToken;
    await user.save();

    res.status(201).json({
      success: true,
      message: "User created",
      data: {
        user: {
          uuid: user.uuid,
          email: user.email,
          name: user.name,
          role: user.role
        },
        accessToken,
        refreshToken
      }
    });
  } catch (err) {
    console.error("signup error", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const { accessToken, refreshToken } = generateToken(user);

    user.refreshToken = refreshToken;
    await user.save();

    res.json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          uuid: user.uuid,
          email: user.email,
          name: user.name,
          role: user.role
        },
        accessToken,
        refreshToken
      }
    });
  } catch (err) {
    console.error("login error", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.logout = async (req, res) => {
  try {
    // No server-side token invalidation needed in stateless JWT
    return res.json({
      success: true,
      message: "Logout successful. Please remove token on client side."
    });
  } catch (err) {
    console.error("logout error", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password required"
      });
    }

    const user = await User.findOne({ uuid: req.user.uuid });

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect"
      });
    }

    // Hash new password
    const saltRounds = parseInt(process.env.SALT_ROUNDS || "10", 10);
    const hashed = await bcrypt.hash(newPassword, saltRounds);

    user.password = hashed;
    await user.save();

    return res.json({
      success: true,
      message: "Password updated successfully"
    });

  } catch (err) {
    console.error("change password error", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken)
      return res.status(400).json({ success: false, message: "Refresh token required" });

    const user = await User.findOne({ refreshToken });
    if (!user)
      return res.status(403).json({ success: false, message: "Invalid refresh token" });

    // verify refresh token
    try {
      jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      
      const { accessToken, refreshToken: newRefresh } = generateToken(user);

      // update stored refresh token
      user.refreshToken = newRefresh;
      await user.save();

      return res.json({
        success: true,
        message: "Token refreshed",
        data: { accessToken, refreshToken: newRefresh }
      });
    } catch (err) {
      return res.status(403).json({ success: false, message: "Token expired or invalid" });
    }
  } catch (err) {
    console.error("refresh token error", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

