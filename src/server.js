require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const userRoutes = require("./routes/user");
const monitorRoutes = require("./routes/monitor");
const { initializeMonitors } = require("./utils/scheduler");
const { initializeSocket } = require("./socket/socketManager");

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
initializeSocket(server);

// connect DB
connectDB().then(() => {
  // Initialize active monitors after DB connection
  initializeMonitors();
});

// middlewares
app.use(cors());
app.use(express.json()); // body parser

// routes
app.use('/api/auth', authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/monitor", monitorRoutes);

// health check
app.get('/', (req, res) => res.json({ success: true, message: 'API running' }));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  // console.log(`🚀 Server running on port ${PORT}`);
  // console.log(`🔌 WebSocket server ready`);
});
