// backend/controllers/orderStreamController.js
const appEmitter = require("../events/appEmitter");

function streamOrderUpdates(req, res) {
  const customerId = String(req.user.id || req.user._id);

  // 1. Set the 3 headers that turn a normal HTTP response into an SSE stream
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // 2. Send an immediate confirmation event so the client knows the stream is open
  res.write(`event: connected\n`);
  res.write(
    `data: ${JSON.stringify({ message: "Listening for live order updates", customerId })}\n\n`
  );

  // 3. Listen for order status changes and push ONLY to the matching customer
  const onOrderUpdated = (payload) => {
    if (String(payload.customerId) === customerId) {
      res.write(`event: orderStatus\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  appEmitter.on("order.statusUpdated", onOrderUpdated);

  // 4. Heartbeat every 25 seconds so proxies/browsers keep the idle stream alive
  const heartbeat = setInterval(() => {
    res.write(`: heartbeat\n\n`);
  }, 25000);

  // 5. Clean up listeners and timers when the client closes the connection
  req.on("close", () => {
    clearInterval(heartbeat);
    appEmitter.off("order.statusUpdated", onOrderUpdated);
    res.end();
  });
}

module.exports = { streamOrderUpdates };