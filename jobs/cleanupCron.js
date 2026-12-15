//jobs/cleanupCron.js
const cron = require("node-cron");
const RefreshToken = require("../models/refreshToken.models");
const Product = require("../models/product");
const { logError } = require("../utils/logger");

let isRunning = false;

async function runCleanupTasks() {
    if(isRunning) {
        console.log("[Cron] Previous cleanup job still running. Skipping this tick");
        return;
    }

    isRunning = true;

    try {
        // Task 1: Delete expired refresh tokens from the MongoDB collection
        const now = new Date();
        const tokenResult = await RefreshToken.deleteMany({
            expiresAt: { $lt: now },  
        });

        console.log(
            `[Cron] Token cleanup complete: removed ${tokenResult.deletedCount} expired refresh token(s).`
        );

        // Task 2: Check for products running low on stock (<= 5 units)
        const lowStockProducts = await Product.find({ 
            $or: [
                { stock: { $lte: 5 } },
                { "variants.stock": { $lte: 5 } }
            ],
        })
        .select("name stock variants")
        .lean();

        if (lowStockProducts.length > 0) {
            console.log(
                `[Cron] Low-stock alert: ${lowStockProducts.length} product(s) have 5 or fewer items left.`
            );
        } else {
            console.log("[Cron] Stock check complete: all products sufficiently stocked.");
        }
    }
    catch (err) {
        logError(err, { context: "cron:cleanup" });
    }
    finally {
        isRunning = false;
    }
}

function startCleanupCron() {
  // Runs every day at 2:00 AM IST ("0 2 * * *")
  cron.schedule("0 2 * * *", runCleanupTasks, {
    timezone: "Asia/Kolkata",
  });

  console.log("[Cron] Scheduled daily cleanup job for 02:00 AM IST");
}

module.exports = { startCleanupCron, runCleanupTasks };