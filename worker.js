require("dotenv").config();
const mongoose = require("mongoose");
const { bullmqConnection } = require("./config/redis");
const { ORDER_QUEUE_NAME } = require("./queues/orderQueue");
const { logError } = require("./utils/logger");
const { publishOrderStatusUpdate } = require("./pubsub/publisher");

// Match your exact model filenames in ./models/
const Order = require("./models/order.models");    
const Product = require("./models/product");
const { Worker } = require("bullmq");

async function startWorker() {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI)
    console.log("[Worker] Connected to MongoDB");

    // create BullMQ  Worker listening to the "order-jobs" queue
    const orderWorker = new Worker(
        ORDER_QUEUE_NAME,
        async (job) => {
            const { orderId, customerId, itemCount } = job.data;

            if(job.name === "sendOrderConfirmation"){
                // Simulate sending confirmation email / receipt
                console.log(
                    `[Worker: sendOrderConfirmation] Sent receipt for Order ${orderId} to Customer ${customerId} (${itemCount} item(s))`
                );
                return { confirmed: true, orderId};
            }
            if (job.name === "autoCancelUnpaidOrder") {
        const order = await Order.findById(orderId);

        if (!order) {
          console.log(`[Worker:autoCancel] Order ${orderId} not found, skipping`);
          return { skipped: true, reason: "not_found" };
        }

        // Only auto-cancel if the order is still unpaid ("pending")
        if (order.status !== "pending") {
          console.log(
            `[Worker:autoCancel] Order ${orderId} is already "${order.status}", keeping order`
          );
          return { skipped: true, status: order.status };
        }

        // Restore reserved product stock
        for (const item of order.items || []) {
          const prodId = item.product || item.productId;
          if (prodId && item.quantity) {
            await Product.findByIdAndUpdate(prodId, {
              $inc: { stock: item.quantity },
            });
          }
        }

        order.status = "cancelled";
        await order.save();

        console.log(
          `[Worker:autoCancel] Auto-cancelled unpaid Order ${orderId} and restored stock`
        );

        // Broadcast cancellation to server.js via Redis Pub/Sub
        await publishOrderStatusUpdate({
          orderId: order._id,
          customerId: order.customer || order.user || customerId,
          status: "cancelled",
        });
        
        return { cancelled: true, orderId };
      }
    },
    {
      connection: bullmqConnection,
      concurrency: 5, // Process up to 5 jobs in parallel
    }
  );

  orderWorker.on("completed", (job) => {
    console.log(`[Worker] Completed job "${job.name}" (ID: ${job.id})`);
  });

  orderWorker.on("failed", (job, err) => {
    console.error(`[Worker] Failed job "${job?.name}" (ID: ${job?.id}):`, err.message);
    logError(err, null, 500);
  });

  console.log(`[Worker] Listening for jobs on queue "${ORDER_QUEUE_NAME}"...`);

  // Graceful shutdown when pressing Ctrl + C
  const shutdown = async () => {
    console.log("\n[Worker] Shutting down...");
    await orderWorker.close();
    await mongoose.connection.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((err) => {
  console.error("[Worker] Startup failed:", err.message);
  process.exit(1);
});
