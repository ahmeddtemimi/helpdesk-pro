import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import ticketRoutes from "./routes/tickets";
import assetRoutes from "./routes/assets";
import dashboardRoutes from "./routes/dashboard";
import { errorHandler, notFoundHandler } from "./middleware/error";

const app = express();

// CORS with credentials so the frontend can send the httpOnly auth cookie.
// CLIENT_ORIGIN is a comma-separated allowlist (defaults to local Next.js).
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (curl, Postman) with no Origin header.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api", dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
