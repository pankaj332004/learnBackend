// services/productLookupExample.js
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

async function findExistingProduct(productId, ProductModel) {
    // Operational error: client sent an ID that cannot be a valid ObjectId
    if (!mongoose.isValidObjectId(productId)) {
        throw new AppError("Invalid product ID format", 400);
    }

    const product = await ProductModel.findById(productId);

    // Operational error: ID format is valid, but no record exists in MongoDB
    if (!product) {
        throw new AppError("Product not found", 404);
    }

    return product;
}

module.exports = { findExistingProduct };