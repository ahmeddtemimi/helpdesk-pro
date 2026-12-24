import { Router } from "express";
import {
  createAttachment,
  createComment,
  createTicket,
  deleteTicket,
  exportTicketsCsv,
  getTicket,
  listTickets,
  updateTicket,
} from "../controllers/ticketsController";
import { authenticate } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";

const router = Router();

router.use(authenticate);
router.get("/", asyncHandler(listTickets));
// Must be registered before "/:id" so "export.csv" is not treated as an id.
router.get("/export.csv", asyncHandler(exportTicketsCsv));
router.post("/", asyncHandler(createTicket));
router.get("/:id", asyncHandler(getTicket));
router.patch("/:id", asyncHandler(updateTicket));
router.delete("/:id", asyncHandler(deleteTicket));
router.post("/:id/comments", asyncHandler(createComment));
router.post("/:id/attachments", asyncHandler(createAttachment));

export default router;
