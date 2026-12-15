// backend/config/redis.js
require("dotenv").config();
const Redis = require("ioredis");
const { logError } = require("../utils/logger");

if (!process.env.REDIS_URL) {
  throw new Error("Missing REDIS_URL in .env");
}

const parsedUrl = new URL(process.env.REDIS_URL.trim());
const isTls = parsedUrl.protocol === "rediss:";

const bullmqConnection = {
  host: parsedUrl.hostname,
  port: Number(parsedUrl.port) || 6379,
  username: parsedUrl.username ? decodeURIComponent(parsedUrl.username) : undefined,
  password: parsedUrl.password ? decodeURIComponent(parsedUrl.password) : undefined,
  tls: isTls ? { servername: parsedUrl.hostname } : undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

function createRedisClient(clientName = "default") {
  const client = new Redis({ ...bullmqConnection });

  client.on("ready", () => {
    console.log(`[Redis:${clientName}] Connected and ready`);
  });

  client.on("error", (err) => {
    console.error(`[Redis:${clientName}] Connection error:`, err.message);
    logError(err, null, 500);
  });

  return client;
}

const redisConnection = createRedisClient("main");

module.exports = { redisConnection, createRedisClient, bullmqConnection };