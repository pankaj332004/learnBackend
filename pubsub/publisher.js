// backend/pubsub/publisher.js
const { redisConnection } = require("../config/redis");
const { logError } = require("../utils/logger");

const ORDER_STATUS_CHANNEL = "order:status:updates";

async function publishOrderStatusUpdate({ orderId, customerId, status }) {
  try {
    const payload = {
      orderId: String(orderId),
      customerId: String(customerId),
      status,
      sourcePid: process.pid,
      timestamp: new Date().toISOString(),
    };

    await redisConnection.publish(ORDER_STATUS_CHANNEL, JSON.stringify(payload));

    console.log(
      `[PubSub:Publisher] Broadcasted "${status}" for Order ${orderId} on "${ORDER_STATUS_CHANNEL}"`
    );
  } catch (err) {
    console.error("[PubSub:Publisher] Publish failed:", err.message);
    logError(err, null, 500);
  }
}

module.exports = { ORDER_STATUS_CHANNEL, publishOrderStatusUpdate };