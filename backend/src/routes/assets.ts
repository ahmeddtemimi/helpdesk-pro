import { Router } from "express";
import {
  assignAsset,
  createAsset,
  deleteAsset,
  getAsset,
  listAssets,
  returnAsset,
  updateAsset,
} from "../controllers/assetsController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";

const router = Router();

router.use(authenticate);
// Every authenticated user can browse assets; managing them is ADMIN|AGENT,
// deleting is ADMIN only.
router.get("/", asyncHandler(listAssets));
router.post("/", authorize("ADMIN", "AGENT"), asyncHandler(createAsset));
router.get("/:id", asyncHandler(getAsset));
router.patch("/:id", authorize("ADMIN", "AGENT"), asyncHandler(updateAsset));
router.delete("/:id", authorize("ADMIN"), asyncHandler(deleteAsset));
router.post("/:id/assign", authorize("ADMIN", "AGENT"), asyncHandler(assignAsset));
router.post("/:id/return", authorize("ADMIN", "AGENT"), asyncHandler(returnAsset));

export default router;
