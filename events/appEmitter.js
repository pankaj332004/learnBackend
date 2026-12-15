const EventEmitter = require("events");
const { logError } = require("../utils/logger");

const appEmitter = new EventEmitter({ captureRejections: true });

appEmitter.on("error", (err) => {
  logError(err, { context: "appEmitter" });
});

module.exports = appEmitter;