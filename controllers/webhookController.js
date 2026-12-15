// backend/controllers/webhookController.js
const mongoose = require("mongoose");
const Order = require("../models/order.models");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/apiResponse");
const { logError } = require("../utils/logger");
const appEmitter = require("../events/appEmitter");

async function handleShippingWebhook(req, res, next) {
  try {
    // 1. Verify the shared secret header
    const incomingSecret = req.headers["x-webhook-secret"];
    const expectedSecret = process.env.SHIPPING_WEBHOOK_SECRET;

    if (!expectedSecret || incomingSecret !== expectedSecret) {
      throw new AppError("Unauthorized webhook request", 401);
    }

    // 2. Validate payload fields
    const { event, orderId } = req.body;

    if (!event || !orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      throw new AppError("Valid event and orderId are required", 400);
    }

    // 3. Process the "order.delivered" event idempotently
    if (event === "order.delivered") {
      const updatedOrder = await Order.findOneAndUpdate(
        { _id: orderId, status: { $ne: "delivered" } },
        { $set: { status: "delivered" } },
        { new: true }
      );

      if (!updatedOrder) {
        return res
          .status(200)
          .json(successResponse("Order already delivered or not found", null));
      }

      // Connect Step 3 to Step 1: announce status change to listeners & future SSE/WebSockets
      appEmitter.emit("order.statusUpdated", {
        orderId: String(updatedOrder._id),
        customerId: String(updatedOrder.customer),
        status: updatedOrder.status,
      });

      return res
        .status(200)
        .json(successResponse("Order marked as delivered via webhook", updatedOrder));
    }

    // Ignore unrecognized events gracefully with 200 OK
    return res.status(200).json(successResponse("Webhook event ignored", null));
  } catch (err) {
    logError(err, { context: "handleShippingWebhook" });
    return next(err);
  }
}

module.exports = { handleShippingWebhook };