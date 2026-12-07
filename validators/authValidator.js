const Joi = require("joi");

const registerSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50).required(),
    email: Joi.string().trim().lowercase().email().required(),
    password: Joi.string()
        .min(8)
        .max(64)
        .pattern(/[A-Z]/, "uppercase letter")
        .pattern(/[0-9]/, "number")
        .required()
        .messages({
            "string.pattern.name": "Password must include at least one {#name}",
        }),
});

const loginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
    password: Joi.string().required(),
});

module.exports = {
    registerSchema,
    loginSchema,
};