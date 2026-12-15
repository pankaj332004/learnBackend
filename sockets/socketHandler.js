// backend/sockets/socketHandler.js
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const appEmitter = require("../events/appEmitter");
const { logError } = require("../utils/logger");

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "*",
      credentials: true,
    },
  });

  // 1. Socket authentication middleware (runs once during handshake)
  io.use((socket, next) => {
    try {
      const authHeader = (socket.handshake.headers?.authorization || "").trim();
      const headerToken = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : authHeader;

      const token = socket.handshake.auth?.token || headerToken;

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const secret =
        process.env.JWT_ACCESS_SECRET ||
        process.env.ACCESS_TOKEN_SECRET ||
        process.env.JWT_SECRET;

      const decoded = jwt.verify(token, secret);
      const userId = decoded.id || decoded._id || decoded.userId;

      if (!userId) {
        return next(new Error("Invalid token payload"));
      }

      socket.userId = String(userId);
      return next();
    } catch (err) {
      return next(new Error(`Auth failed: ${err.message}`));
    }
  });

  // 2. Forward order status updates to the customer's private room
  appEmitter.on("order.statusUpdated", (payload) => {
    io.to(`user:${payload.customerId}`).emit("orderStatus", payload);
  });

  // 3. Handle individual client connections
  io.on("connection", (socket) => {
    const userRoom = `user:${socket.userId}`;
    socket.join(userRoom);
    console.log(`[Socket.IO] Connected: ${socket.id} joined ${userRoom}`);

    socket.on("clientPing", (data) => {
      socket.emit("serverReply", {
        message: "Live WebSocket connection active",
        userId: socket.userId,
        received: data,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("disconnect", (reason) => {
      console.log(`[Socket.IO] Disconnected: ${socket.id} (${reason})`);
    });

    socket.on("error", (err) => {
      logError(err, { context: "socket.io", socketId: socket.id });
    });
  });

  return io;
}

module.exports = { initSocket };