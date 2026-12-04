
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth");
const requireSuperAdmin = require("../middleware/requireSuperAdmin");

const sadminController = require("../controllers/sadminController");
const bannerController = require("../controllers/bannerController");
const uploadBanner = require("../middleware/uploadBanner");
const payoutController = require("../controllers/payoutController");

router.use(verifyToken, requireSuperAdmin);

console.log("=== CEK PAYOUT CONTROLLER ===");
console.log({
  getWallet: typeof payoutController.getWallet,
  getBankAccounts: typeof payoutController.getBankAccounts,
  createBankAccount: typeof payoutController.createBankAccount,
  deleteBankAccount: typeof payoutController.deleteBankAccount,
  requestPayout: typeof payoutController.requestPayout,
  listPayouts: typeof payoutController.listPayouts,
  reviewPayout: typeof payoutController.reviewPayout,
  getPayoutSummary: typeof payoutController.getPayoutSummary,
  updateCommission: typeof payoutController.updateCommission,
});

router.get("/summary", sadminController.getPlatformSummary);



// Wallet platform dan pencairan dana Super Admin
router.get("/payout/wallet", payoutController.getWallet);

router.get(
  "/payout/bank-accounts",
  payoutController.getBankAccounts
);

router.post(
  "/payout/bank-accounts",
  payoutController.createBankAccount
);

router.delete(
  "/payout/bank-accounts/:id",
  payoutController.deleteBankAccount
);

router.post(
  "/payout/request",
  payoutController.requestPayout
);

router.get(
  "/payout/requests",
  payoutController.listPayouts
);

router.get(
  "/payout/summary",
  payoutController.getPayoutSummary
);

router.put(
  "/payout/commission",
  payoutController.updateCommission
);

router.patch(
  "/payout/requests/:id/review",
  payoutController.reviewPayout
);



router.get("/banners", bannerController.getAdminBanners);
router.post(
  "/banners",
  uploadBanner.single("banner"),
  bannerController.createBanner
);
router.put(
  "/banners/:id",
  uploadBanner.single("banner"),
  bannerController.updateBanner
);
router.delete("/banners/:id", bannerController.deleteBanner);

router.get("/users", sadminController.getUsers);
router.post("/users", sadminController.createUser);
router.put("/users/:id", sadminController.updateUser);
router.delete("/users/:id", sadminController.deleteUser);

router.get("/users/recent", sadminController.getRecentUsers);


router.get("/events/recent", sadminController.getRecentEvents);
router.get(
  "/transactions/recent",
  sadminController.getRecentTransactions
);


router.get(
  "/event-approvals",
  sadminController.getEventApprovals
);

router.patch(
  "/events/:id/approval",
  sadminController.reviewEvent
);


router.get("/reports", sadminController.getReports);


router.get(
  "/settings/profile",
  sadminController.getSuperAdminProfile
);

router.put(
  "/settings/profile",
  sadminController.updateSuperAdminProfile
);

router.put(
  "/settings/change-password",
  sadminController.changeSuperAdminPassword
);

module.exports = router;
