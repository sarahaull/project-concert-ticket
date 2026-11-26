const express = require("express");

const {
    getAllReviews,
    getReviewById,
    getReviewsByEvent,
    getReviewsByUser,
    createReview,
    updateReview,
    deleteReview,
} = require("../controllers/reviewController");

const router = express.Router();

router.get("/", getAllReviews);

router.get("/event/:eventId", getReviewsByEvent);

router.get("/user/:userId", getReviewsByUser);

router.get("/:id", getReviewById);

router.post("/", createReview);

router.put("/:id", updateReview);

router.delete("/:id", deleteReview);

module.exports = router;