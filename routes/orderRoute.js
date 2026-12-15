const express = require("express");
const route  = express.Router()

const {
    getOrderById,
    getOrderByStatus,
    createOrderController,
    getMyOrderByIdController,
    getMyOrdersController
} = require("../controllers/orderController");

const { streamOrderUpdates } = require("../controllers/orderStreamController");
const { pollOrderStatus } = require("../controllers/orderPollController");

const{
    authenticateUser,
    requireAdmin
} = require("../middleware/authMiddleware");

// customer
route.get("/stream", authenticateUser, streamOrderUpdates);
route.get(
    "/:orderId/poll",
    authenticateUser,
    pollOrderStatus
)
route.post(
    "/",
    authenticateUser,
    createOrderController
);
route.get(
    "/my-orders", 
    authenticateUser, 
    getMyOrdersController
);

route.get(
  "/:orderId",
  authenticateUser,
  getMyOrderByIdController
);

// admin
route.get(
    "/admin/:id",
    authenticateUser,
    requireAdmin, 
    getOrderById
);
route.get(
    "/admin/status/:status",
    authenticateUser,
    requireAdmin,  
    getOrderByStatus
);


module.exports = route;