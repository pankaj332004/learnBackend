const {calculateLineItemsTotal} = require('../services/orderPricingService');
const {successResponse} = require('../utils/apiResponse');

async function previewOrderPricing(req, res, next) {
    try {
        const  total = calculateLineItemsTotal(req.body.items);
        return res.status(200).json(
            successResponse("Order pricing calculated successfully", { total })
        );
    } catch (error) {
        next(error);
    }
}

module.exports = {
    previewOrderPricing
};