const Joi = require("joi");

// Reusable MongoDB ObjectId check (24-character hex string)
const productIdParamSchema = Joi.object({
    id: Joi.string().hex().length(24).required().messages({
        "string.hex": "Invalid product ID",
        "string.length": "Invalid product ID",
    }),
});

const productNameParamSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
});

// POST / and PUT /:id
const createOrUpdateProductSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    price: Joi.number().positive().strict().required(),
});

// PATCH /:id (at least one of name or price required)
const patchProductSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100),
    price: Joi.number().positive().strict(),
}).min(1).messages({
    "object.min": "Provide at least one field to update",
});

// GET /options (Joi automatically converts valid numeric query strings to numbers)
const productOptionsQuerySchema = Joi.object({
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    name: Joi.string().trim().max(100),
    sort: Joi.string().trim().max(50),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
});

module.exports = {
    productIdParamSchema,
    productNameParamSchema,
    createOrUpdateProductSchema,
    patchProductSchema,
    productOptionsQuerySchema,
};