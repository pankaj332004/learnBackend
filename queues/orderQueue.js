// backend/queues/orderQueue.js
const { Queue } = require("bullmq");
const { redisConnection, bullmqConnection } = require("../config/redis");
const { logError } = require("../utils/logger");

const ORDER_QUEUE_NAME = "order-jobs";

const orderQueue = new Queue(ORDER_QUEUE_NAME, {
  connection: bullmqConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

orderQueue.on("error", (err) => {
  console.error(`[Queue:${ORDER_QUEUE_NAME}] Connection error:`, err.message);
  logError(err, null, 500);
});

async function enqueueOrderJobs({ orderId, customerId, items = [] }) {
  try {
    console.log(`[Queue:${ORDER_QUEUE_NAME}] Redis status: ${redisConnection.status}`);

    await orderQueue.add(
      "sendOrderConfirmation",
      { orderId, customerId, itemCount: items.length },
      { jobId: `confirm-${orderId}` }
    );

    await orderQueue.add(
      "autoCancelUnpaidOrder",
      { orderId, customerId },
      {
        delay: 30 * 1000,
        jobId: `autocancel-${orderId}`,
      }
    );

    const counts = await orderQueue.getJobCounts("waiting", "delayed");
    console.log(
      `[Queue:${ORDER_QUEUE_NAME}] Enqueued jobs for Order ${orderId} | Waiting: ${counts.waiting}, Delayed: ${counts.delayed}`
    );
  } catch (err) {
    console.error(`[Queue:${ORDER_QUEUE_NAME}] Failed:`, err.message);
    logError(err, null, 500);
  }
}

module.exports = { orderQueue, ORDER_QUEUE_NAME, enqueueOrderJobs };