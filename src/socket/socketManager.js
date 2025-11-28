const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

let io;

// Store connected users: { userId: Set<socketId> } - support multiple connections per user
const connectedUsers = new Map();

/**
 * Initialize Socket.IO server
 */
function initializeSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "*",
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  // Authentication middleware
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.uuid;
      // console.log("Socket decoded:", decoded);
      // console.log("Socket authenticated for user:", socket.userId);
      next();
    } catch (err) {
      next(new Error("Invalid authentication token"));
    }
  });

  io.on("connection", (socket) => {
    // console.log("New socket connection established");
    // console.log("Socket details: ", socket.id, socket.userId);
    const userId = socket.userId;
    // console.log(`✅ User connected: ${userId} (Socket: ${socket.id})`);

    // Store user connection (support multiple connections per user)
    if (!connectedUsers.has(userId)) {
      connectedUsers.set(userId, new Set());
    }
    connectedUsers.get(userId).add(socket.id);

    // Join user-specific room
    socket.join(`user:${userId}`);

    // Handle disconnection
    socket.on("disconnect", () => {
      // console.log(`❌ User disconnected: ${userId} (Socket: ${socket.id})`);
      const userSockets = connectedUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          connectedUsers.delete(userId);
        }
      }
    });

    // Optional: Handle client requesting initial data
    socket.on("request:analytics", () => {
      // console.log(`📊 Analytics requested by user: ${userId}`);
    });
  });

  // console.log("🔌 Socket.IO initialized");
  return io;
}

/**
 * Emit monitor ping update to specific user
 */
function emitMonitorUpdate(userId, monitorData) {
  if (!io) return;
  
  io.to(`user:${userId}`).emit("monitor:update", {
    timestamp: new Date(),
    monitor: monitorData
  });
}

/**
 * Emit complete analytics update to specific user
 */
function emitAnalyticsUpdate(userId, analyticsData) {
  if (!io) return;
  
  io.to(`user:${userId}`).emit("analytics:update", {
    timestamp: new Date(),
    data: analyticsData
  });
}

/**
 * Emit monitor status change
 */
function emitMonitorStatusChange(userId, monitorId, status) {
  if (!io) return;
  
  io.to(`user:${userId}`).emit("monitor:status", {
    timestamp: new Date(),
    monitorId,
    status
  });
}

/**
 * Check if user is connected
 */
function isUserConnected(userId) {
  return connectedUsers.has(userId) && connectedUsers.get(userId).size > 0;
}

/**
 * Get Socket.IO instance
 */
function getIO() {
  if (!io) {
    throw new Error("Socket.IO not initialized");
  }
  return io;
}

module.exports = {
  initializeSocket,
  emitMonitorUpdate,
  emitAnalyticsUpdate,
  emitMonitorStatusChange,
  isUserConnected,
  getIO
};
