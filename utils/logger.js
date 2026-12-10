// utils/logger.js
const SENSITIVE_KEYS = new Set([
    "password",
    "token",
    "accessToken",
    "refreshToken",
    "codeVerifier",
    "authorization",
    "cookie",
]);

function redactObject(obj) {
    if (!obj || typeof obj !== "object") return obj;

    const safeCopy = {};
    for (const [key, value] of Object.entries(obj)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
            safeCopy[key] = "[REDACTED]";
        } else {
            safeCopy[key] = value;
        }
    }
    return safeCopy;
}

function logError(err, req = null, statusCode = 500) {
    const entry = {
        timestamp: new Date().toISOString(),
        level: statusCode >= 500 ? "error" : "warn",
        statusCode,
        method: req ? req.method : undefined,
        path: req ? req.originalUrl : undefined,
        userId: req && req.user ? req.user.id : undefined,
        query: req ? redactObject(req.query) : undefined,
        message: err && err.message ? err.message : String(err),
        stack: statusCode >= 500 && err && err.stack ? err.stack : undefined,
    };

    if (statusCode >= 500) {
        console.error(JSON.stringify(entry));
    } else {
        console.warn(JSON.stringify(entry));
    }
}

module.exports = { logError, redactObject };