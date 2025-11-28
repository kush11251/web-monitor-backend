const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  uuid: { type: String, required: true, unique: true }, // external id via uuid
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  name: { type: String },
  role: { type: String, default: 'user' },
  isDeleted: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  refreshToken: { type: String, default: null },
}, { timestamps: true });

// optional: indexes, pre hooks if needed

module.exports = mongoose.model('User', userSchema);
