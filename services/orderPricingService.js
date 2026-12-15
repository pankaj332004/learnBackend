const AppError = require('../utils/AppError');

function calculateLineItemsTotal(items = []) {
    if (!Array.isArray(items) || items.length === 0) {
        throw new AppError("Items list is required", 400);
    }
    
    return items.reduce((sum, item) => {
        const price = Number(item.price);
        const quantity = Number(item.quantity);
        if(!Number.isFinite(price) || price < 0 || !Number.isFinite(quantity) || quantity < 0) {
            throw new AppError("Invalid item price or quantity", 400);
        }
        return sum + (price * quantity);
    }, 0);
}

module.exports = { calculateLineItemsTotal };