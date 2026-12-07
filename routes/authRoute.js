const express = require("express");
const route = express.Router();
const rateLimit = require("express-rate-limit");

const { errorResponse } = require("../utils/apiResponse");
const validate = require("../middleware/validateMiddleware");
const { registerSchema, loginSchema } = require("../validators/authValidator");

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: errorResponse("Too many login attempts. Please try again after 15 minutes."),
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: errorResponse("Too many accounts created from this IP. Try again later."),
});

const {
    loginController,
    registerController,
    profileController,
    refreshTokenController,
    logoutController
} = require("../controllers/authController");

const {
    googleLoginController,
    googleCallbackController
} = require("../controllers/googleAuthController");

const { authenticateUser } = require("../middleware/authMiddleware");

route.post("/login", loginLimiter, validate(loginSchema), loginController);
route.post("/register", registerLimiter, validate(registerSchema), registerController);
route.post("/refresh", refreshTokenController);
route.post("/logout", logoutController);

route.get(
    "/profile",
    authenticateUser,
    profileController
);

// OAuth by Google
route.get("/google", googleLoginController);
route.get("/google/callback", googleCallbackController);

module.exports = route;