// backend/routes/webhookRoutes.js
const express = require("express");
const { handleShippingWebhook } = require("../controllers/webhookController");

const router = express.Router();

router.post("/shipping", handleShippingWebhook);

module.exports = router;