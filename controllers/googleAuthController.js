const googleClient = require("../config/googleOAuth");
const User = require("../models/user.models");
const RefreshToken = require("../models/refreshToken.models");
const generateToken = require("../utils/generateToken");
const generateRefreshToken = require("../utils/generateRefreshToken");
const hashToken = require("../utils/hashToken");
const { sanitizeText } = require("../utils/sanitize");
const AppError = require("../utils/AppError");
const crypto = require("crypto")

const {
    successResponse,
    errorResponse
} = require("../utils/apiResponse");

const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

// Redirect user to Google
const googleLoginController = async (req, res) => {
    try {
        // Generate a random state value
        const state = crypto.randomBytes(32).toString("hex");

        // Generate PKCE Code Verifier
        const codeVerifier = crypto.randomBytes(32).toString("base64url");

        // Generate PKCE Code Challenge
        const codeChallenge = crypto
            .createHash("sha256")
            .update(codeVerifier)
            .digest("base64url");


        // Create a unique cookie name for this OAuth attempt
        const transactionCookieName = `googleOAuth_${state}`;

        // Store this attempt's PKCE verifier in its own cookie
        res.cookie(transactionCookieName, codeVerifier, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 5 * 60 * 1000,
            path: "/api/v1/auth",
            priority: "high"
        });


        // Generate Google authorization URL
        const authorizationUrl = googleClient.generateAuthUrl({
            access_type: "offline",
            scope: ["openid", "email", "profile"],
            prompt: "consent",
            state,

            code_challenge: codeChallenge,
            code_challenge_method: "S256"
        });

        return res.redirect(authorizationUrl);

    } catch (error) {
        console.error("Google login error:", error.message);

        // return res.status(500).json(
        //     errorResponse("Unable to initiate Google login")
        // );
        next(error);
    }
};

// Handle Google callback

const googleCallbackController = async (req, res) => {
    try {
        const { code, error } = req.query;

        const { state } = req.query;

        // Handle Google authorization error
        if (error) {
            return res.status(400).json(
                errorResponse("Google authorization failed")
            );
        }

        // Check whether state exists
        // Validate state format
        if (
            typeof state !== "string" ||
            !/^[a-f0-9]{64}$/.test(state)
        ) {
            return res.status(403).json(
                errorResponse("Invalid OAuth state")
            );
        }

        // Find the cookie belonging to this login attempt
        const transactionCookieName = `googleOAuth_${state}`;

        const codeVerifier = req.cookies?.[transactionCookieName];

        // Clear only this login attempt's cookie
        res.clearCookie(transactionCookieName, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/api/v1/auth"
        });

        // Check whether the matching verifier exists
        if (!codeVerifier) {
            return res.status(403).json(
                errorResponse("Invalid OAuth transaction. Please try again.")
            );
        }

        if (typeof code !== "string" || !code) {
            return res.status(400).json(
                errorResponse("Authorization code not received")
            );
        }
        
        // Exchange authorization code with Code Verifier
        const { tokens } = await googleClient.getToken({
            code,
            codeVerifier
        });

        if (!tokens.id_token) {
            return res.status(400).json(
                errorResponse("Google ID token not received")
            );
        }

        // Verify Google ID token
        const ticket = await googleClient.verifyIdToken({
            idToken: tokens.id_token,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        const {
            sub,
            email,
            name,
            email_verified
        } = payload;

        // Check verified email
        if (!email || !email_verified) {
            return res.status(401).json(
                errorResponse("Google email is not verified")
            );
        }

        // 3. Find user using Google ID
        let user = await User.findOne({
            googleId: sub
        });

        // 4. Create user if not found
        if (!user) {
            const normalizedEmail = email.trim().toLowerCase();

            const existingUser = await User.findOne({
                email: normalizedEmail
            });

            // Do not automatically link an existing password account
            if (existingUser) {
                return res.status(409).json(
                    errorResponse(
                        "An account with this email already exists. Please log in using your existing method."
                    )
                );
            }

            const cleanName = name ? sanitizeText(name).trim() : "";
            
            user = await User.create({
                name: cleanName || normalizedEmail,
                email: normalizedEmail,
                googleId: sub,
                role: "customer"
            });
        }

        // 5. Generate our application's JWT tokens
        const accessToken = generateToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        // 6. Save refresh token in MongoDB
        const expiresAt = new Date(
            Date.now() + REFRESH_TOKEN_TTL_MS
        );

        await RefreshToken.create({
            userId: user._id,
            token: hashToken(refreshToken),
            expiresAt
        });

        // 7. Send response and set HTTP-only cookie
        return res
            .status(200)
            .cookie("refreshToken", refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                maxAge: REFRESH_TOKEN_TTL_MS,
                path: "/api/v1/auth"
            })
            .json(
                successResponse("Google login successful", {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    accessToken
                })
            );

    } catch (error) {
        console.error("Google callback error:", error.message);

        // return res.status(500).json(
        //     errorResponse("Google authentication failed")
        // );
        next(error);
    }
};


module.exports = {
    googleLoginController,
    googleCallbackController
};