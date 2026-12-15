// backend/pubsub/subscribers.js
const { createRedisClient } = require("../config/redis");
const appEmitter = require("../events/appEmitter");
const { ORDER_STATUS_CHANNEL } = require("./publisher");
const { logError } = require("../utils/logger");

function initOrderSubscriber() {
  const subscriberClient = createRedisClient("subscriber");

  subscriberClient.subscribe(ORDER_STATUS_CHANNEL, (err, count) => {
    if (err) {
      console.error("[PubSub:Subscriber] Subscribe error:", err.message);
      logError(err, null, 500);
      return;
    }
    console.log(
      `[PubSub:Subscriber] Subscribed to "${ORDER_STATUS_CHANNEL}" (${count} active channel)`
    );
  });

  subscriberClient.on("message", (channel, rawMessage) => {
    if (channel !== ORDER_STATUS_CHANNEL) return;

    try {
      const data = JSON.parse(rawMessage);

      // Ignore messages published by this same process to avoid duplicate emits
      if (data.sourcePid === process.pid) return;

      console.log(
        `[PubSub:Subscriber] Received "${data.status}" for Order ${data.orderId} -> forwarding to appEmitter`
      );

      appEmitter.emit("order.statusUpdated", {
        orderId: data.orderId,
        customerId: data.customerId,
        status: data.status,
      });
    } catch (err) {
      console.error("[PubSub:Subscriber] Invalid message payload:", err.message);
      logError(err, null, 500);
    }
  });

  return subscriberClient;
}

module.exports = { initOrderSubscriber };