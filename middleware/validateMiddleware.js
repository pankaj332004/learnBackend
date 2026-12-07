const { errorResponse } = require("../utils/apiResponse");

const validate = (schema, property = "body") => (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
        abortEarly: false,
        stripUnknown: true,
    });

    if (error) {
        const message = error.details.map((d) => d.message).join(", ");
        return res.status(400).json(errorResponse(message));
    }

    req[property] = value;
    next();
};

module.exports = validate;