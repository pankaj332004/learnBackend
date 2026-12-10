const express = require("express");

const route = express.Router();

const {
    getProductById,
    getProductsByName,
    createProduct,
    getAllProductsController,
    updateProductController,
    patchProductController,
    deleteProductController,
    getProductsWithOptionsController,
    increaseProductPriceController
} = require("../controllers/productController");

const requirePermission =
  require("../middleware/permissionMiddleware");

const {
    authenticateUser,
    requireAdmin
} = require("../middleware/authMiddleware");

const validate = require("../middleware/validateMiddleware");
const {
    productIdParamSchema,
    productNameParamSchema,
    createOrUpdateProductSchema,
    patchProductSchema,
    productOptionsQuerySchema,
} = require("../validators/productValidator");

route.get(
    "/options",
    validate(productOptionsQuerySchema, "query"),
    getProductsWithOptionsController
);
route.get("/",getAllProductsController);
route.get("/:id", validate(productIdParamSchema, "params"), getProductById);
route.get("/name/:name", validate(productNameParamSchema, "params"), getProductsByName);

route.post("/", 
    authenticateUser,
    requirePermission("product:create"),
    validate(createOrUpdateProductSchema),
    createProduct
);

route.post(
    "/:id/increase-price",
    authenticateUser,
    requirePermission("product:update"),
    validate(productIdParamSchema, "params"),
    increaseProductPriceController
);

route.put("/:id", 
    authenticateUser,
    requirePermission("product:update:own"),
    validate(createOrUpdateProductSchema),
    updateProductController
);

route.patch("/:id",
    authenticateUser,
    requirePermission("product:update:own"),
    validate(patchProductSchema),
    patchProductController
);

route.delete(
    "/:id",
    authenticateUser,
    requireAdmin,
    requirePermission("product:delete"),
    deleteProductController
);

module.exports = route