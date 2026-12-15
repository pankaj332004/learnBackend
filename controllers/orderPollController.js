// backend/controllers/orderPollController.js
const mongoose = require("mongoose");
const Order = require("../models/order.models");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/apiResponse");
const appEmitter = require("../events/appEmitter");

const POLL_TIMEOUT_MS = 25000; // Hold request open for up to 25 seconds

async function pollOrderStatus(req, res, next) {
  try {
    const { orderId } = req.params;
    const { lastStatus } = req.query;
    const customerId = String(req.user.id || req.user._id);

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      throw new AppError("Invalid order ID", 400);
    }

    const order = await Order.findById(orderId).select("status customer").lean();
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (req.user.role !== "admin" && String(order.customer) !== customerId) {
      throw new AppError("You are not authorized to view this order", 403);
    }

    // 1. Immediate return: status already changed before this poll request arrived
    if (lastStatus && order.status !== lastStatus) {
      return res
        .status(200)
        .json(successResponse("Order status updated", { orderId, status: order.status }));
    }

    // 2. Hold the HTTP request open until an update arrives or timeout hits
    let isFinished = false;

    const cleanup = () => {
      clearTimeout(timer);
      appEmitter.off("order.statusUpdated", onUpdate);
    };

    const onUpdate = (payload) => {
      if (isFinished || String(payload.orderId) !== String(orderId)) return;
      isFinished = true;
      cleanup();
      return res
        .status(200)
        .json(successResponse("Order status updated", { orderId, status: payload.status }));
    };

    const timer = setTimeout(() => {
      if (isFinished) return;
      isFinished = true;
      cleanup();
      return res
        .status(200)
        .json(successResponse("No update yet", { orderId, status: order.status }));
    }, POLL_TIMEOUT_MS);

    appEmitter.on("order.statusUpdated", onUpdate);

    // 3. Clean up if the client closes/cancels the request early
    req.on("close", () => {
      if (!isFinished) {
        isFinished = true;
        cleanup();
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { pollOrderStatus };