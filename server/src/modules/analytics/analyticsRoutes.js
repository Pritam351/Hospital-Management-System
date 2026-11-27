import express from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { getPlatformAnalytics, getFinancialOverview } from "./analyticsController.js";

const router = express.Router();

router.use(authenticate, authorize("SUPER_ADMIN"));
router.get("/platform", getPlatformAnalytics);
router.get("/financial", getFinancialOverview);

export default router;
