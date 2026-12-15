// backend/listeners/orderListeners.js
const appEmitter = require("../events/appEmitter");
const { enqueueOrderJobs } = require("../queues/orderQueue");
const { logError } = require("../utils/logger");

appEmitter.on("order.created", async ({ orderId, customerId, items = [], status }) => {
  try {
    console.log(
      `[Event: order.created] Order: ${orderId} | Customer: ${customerId} | Items: ${items.length} | Status: ${status || "pending"}`
    );
    console.log(`[Listener] Enqueuing jobs for Order ${orderId}`);

    await enqueueOrderJobs({ orderId, customerId, items });
  } catch (err) {
    console.error("[Listener Error]", err.message);
    logError(err, null, 500);
  }
});

appEmitter.on("order.statusUpdated", async ({ orderId, customerId, status }) => {
  try {
    console.log(
      `[Event: order.statusUpdated] Order: ${orderId} | Customer: ${customerId} | Status: ${status}`
    );
  } catch (err) {
    logError(err, null, 500);
  }
});