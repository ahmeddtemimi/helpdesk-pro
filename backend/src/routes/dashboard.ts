import { Router } from "express";
import {
  dashboardStats,
  listActivity,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/dashboardController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";

const router = Router();

router.use(authenticate);
router.get("/dashboard/stats", asyncHandler(dashboardStats));
router.get("/notifications", asyncHandler(listNotifications));
router.patch("/notifications/:id/read", asyncHandler(markNotificationRead));
router.post("/notifications/read-all", asyncHandler(markAllNotificationsRead));
router.get("/activity", authorize("ADMIN", "AGENT"), asyncHandler(listActivity));

export default router;
