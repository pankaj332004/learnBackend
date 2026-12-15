const { redisConnection } = require("./config/redis");
require("dotenv").config();
require("./listeners/orderListeners");
const { initOrderSubscriber } = require("./pubsub/subscribers")

const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const swaggerUi = require("swagger-ui-express")
const cookieParser = require("cookie-parser")

const swaggerDocument = require("./docs/swagger.json")
const { errorResponse } = require("./utils/apiResponse");
const { logError } = require("./utils/logger");
const { AppError } = require("./utils/AppError");
const { startCleanupCron } = require("./jobs/cleanupCron");
const { initSocket } = require("./sockets/socketHandler");

const productRoutes = require("./routes/productRoute");
const orderRoutes = require("./routes/orderRoute");
const userRoutes = require("./routes/userRoutes");
const productV2Routes = require("./routes/productV2Route");
const authRoute = require("./routes/authRoute");
const sessionRoute = require("./routes/sessionRoute");
const cookieRoute = require("./routes/cookieRoute");
const jwtRoute = require("./routes/jwtRoute")
const webhookRoutes = require("./routes/webhookRoute");

const {sessionMiddleware} = require("./middleware/session.middleware");
const { errorHandler, notFound } = require("./middleware/errorHandler");

// Fail fast if critical environment variables are missing
const requiredEnv = ["MONGO_URI", "JWT_REFRESH_SECRET"];
for (const key of requiredEnv) {
    if (!process.env[key]) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
}

const  app = express();
const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGINS = process.env.CLIENT_URL || ["http://localhost:5173"];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const allowedList = Array.isArray(ALLOWED_ORIGINS)
    ? ALLOWED_ORIGINS
    : String(ALLOWED_ORIGINS)
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean);

//1. Proxy trust & secure HTTP headers
app.set("trust proxy", 1);
app.use(helmet());

// 2. Strict CORS with credentials for http-only cookies
app.use(
    cors({
        origin: ALLOWED_ORIGINS,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    })
);

// body size limit & parsers
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(sessionMiddleware);

//4. Global rate limiting  & Origin-based CSRF protection on /api routes
const apilimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: errorResponse("Too many requests, please try again later."),
});

const csrfProtection = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) {
        return next();
    }
    const origin = req.get("Origin");
    if (origin && !allowedList.includes(origin)) {
        return next(new AppError("Forbidden: invalid request origin", 403));
    }
    next();
};

app.use("/api", apilimiter, csrfProtection);

// Session test routes
app.get("/test-session", (req, res) => {
    req.session.testValue = "Session is working";

    res.json({
        success: true,
        sessionId: req.sessionID,
        sessionValue: req.session.testValue
    });
});

app.get("/check-session", (req, res) => {
    res.json({
        sessionId: req.sessionID,
        sessionValue: req.session.testValue || null
    });
});

// API routes
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/products", productRoutes);
app.use("/api/v2/products", productV2Routes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/sessions", sessionRoute);
app.use("/api/v1/cookies", cookieRoute);
app.use("/api/v1/jwt", jwtRoute);
app.use("/api/v1/webhooks", webhookRoutes);

app.get("/test-error", (req, res, next) => {
    next(new Error("Something went wrong"));
});

app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument)
);

app.use(notFound);
app.use(errorHandler);



mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully");
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });

startCleanupCron();
initOrderSubscriber();

const server = http.createServer(app);
const io = initSocket(server);

server.listen(PORT, () => {
    console.log(`App listening on the port ${PORT}`);
});

function handleFatalError(err, origin) {
    logError(err, null, 500);
    console.error(`Shutting down due to ${origin}`);

    server.close(async () => {
        try {
            await mongoose.connection.close();
        } catch (closeErr) {
            console.error("Error closing MongoDB connection:", closeErr.message);
        }
        process.exit(1);
    });

    // Force-exit if keep-alive sockets delay server.close()
    setTimeout(() => {
        process.exit(1);
    }, 5000).unref();
}

process.on("unhandledRejection", (reason) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    handleFatalError(error, "unhandledRejection");
});

process.on("uncaughtException", (err) => {
    handleFatalError(err, "uncaughtException");
});