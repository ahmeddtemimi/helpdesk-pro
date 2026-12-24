import { Router } from "express";
import { listUsers, updateUser } from "../controllers/usersController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";

const router = Router();

router.use(authenticate);
// Agents may list users (assign pickers); only admins may modify them.
router.get("/", authorize("ADMIN", "AGENT"), asyncHandler(listUsers));
router.patch("/:id", authorize("ADMIN"), asyncHandler(updateUser));

export default router;
