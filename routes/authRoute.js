const express = require("express");
const route = express.Router();

const { 
    loginController,
    registerController,
    profileController,
    refreshTokenController,
    logoutController
} =
require("../controllers/authController");

const {
    googleLoginController,
    googleCallbackController
} = 
require("../controllers/googleAuthController")

const { authenticateUser } = require("../middleware/authMiddleware")

route.post("/login", loginController);
route.post("/register", registerController);
route.post("/refresh", refreshTokenController)
route.post("/logout", logoutController);

route.get(
    "/profile",
    authenticateUser,
    profileController
);

// OAuth by google
route.get("/google", googleLoginController );

route.get("/google/callback", googleCallbackController);

module.exports = route;