const express = require("express");
const router = express.Router();

const {
  getProfile,
  updateProfile,
  getEventStats,
   changePassword,
  getMyEvents,
  getEventBookings,
  getOrganizerApplication,
  submitOrganizerApplication,
  getOrganizerApplications,
  reviewOrganizerApplication,
} = require("../controllers/organizerController");

const verifyToken = require("../middleware/auth");
const uploadProfile = require("../middleware/uploadProfile");

if (typeof verifyToken !== "function") {
  throw new Error("Middleware verifyToken tidak valid.");
}

router.use(verifyToken);

const onlySuperAdmin = (req, res, next) => {
  if (req.user?.role !== "super_admin") {
    return res.status(403).json({
      success: false,
      message: "Akses hanya untuk Super Admin.",
    });
  }
  next();
};


router.get("/profile", getProfile);
router.put(
  "/profile",
  uploadProfile.single("avatar"),
  updateProfile
);router.get("/stats", getEventStats);
router.get("/events", getMyEvents);
router.get("/bookings", getEventBookings);


router.get("/application/me", getOrganizerApplication);
router.post("/application", submitOrganizerApplication);

router.get("/applications", onlySuperAdmin, getOrganizerApplications);
router.patch("/applications/:id/review", onlySuperAdmin, reviewOrganizerApplication);
router.patch("/change-password", verifyToken, changePassword);

module.exports = router;
