const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth");
const refundController = require("../controllers/refundController");

router.use(verifyToken);

// Customer
router.post("/orders/:orderId", refundController.createRefundRequest);
router.get("/my", refundController.getMyRefundRequests);

// Super Admin
router.get("/", refundController.getAllRefundRequests);
router.patch("/:id/review", refundController.reviewRefundRequest);
router.patch("/:id/complete", refundController.completeRefund);

module.exports = router;
