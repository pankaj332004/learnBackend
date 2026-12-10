// services/orderCheckoutExample.js
async function calculateOrderTotal(cartItems, discountCode, dbLookup) {
    // 1. Input assumption: cartItems must be a non-empty array
    if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new Error("Cart cannot be empty");
    }

    let subtotal = 0;

    for (const item of cartItems) {
        // 2. Code assumption: if item or item.price is missing/wrong type,
        // arithmetic or property access fails
        if (typeof item.price !== "number" || typeof item.quantity !== "number") {
            throw new Error("Invalid item price or quantity");
        }
        subtotal += item.price * item.quantity;
    }

    // 3. External dependency assumption: dbLookup might reject (network/DB down)
    const discount = discountCode ? await dbLookup(discountCode) : { percent: 0 };

    return subtotal - (subtotal * discount.percent) / 100;
}

module.exports = { calculateOrderTotal };