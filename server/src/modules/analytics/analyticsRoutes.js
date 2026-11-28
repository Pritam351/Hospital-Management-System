import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import {
  getPlatformAnalytics,
  getFinancialOverview,
  getHospitalAnalytics,
  getAccountantAnalytics,
} from "./analyticsController.js";

const router = express.Router();

router.use(authenticate);

// Super Admin platform-wide analytics (unchanged)
router.get("/platform", authorize("SUPER_ADMIN"), getPlatformAnalytics);
router.get("/financial", authorize("SUPER_ADMIN"), getFinancialOverview);

// Hospital Admin own-hospital operational & financial analytics
router.get("/hospital", authorize("HOSPITAL_ADMIN"), getHospitalAnalytics);

// Accountant own-hospital financial analytics
router.get("/accountant", authorize("ACCOUNTANT"), getAccountantAnalytics);

export default router;
