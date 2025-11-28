const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI not defined in env');
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri, {
      // mongoose 7 has sensible defaults; keep options minimal
    });
    // console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
