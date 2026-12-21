import cors from "cors";
import express from "express";
import { config } from "./config";
import { errorHandler } from "./middleware/error";
import { analyticsRouter } from "./routes/analytics";
import { assetsRouter } from "./routes/assets";
import { authRouter } from "./routes/auth";
import { inventoryRouter } from "./routes/inventory";
import { requestsRouter } from "./routes/requests";
import { usersRouter } from "./routes/users";
import { workOrdersRouter } from "./routes/workOrders";

export const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/assets", assetsRouter);
app.use("/api/maintenance-requests", requestsRouter);
app.use("/api/work-orders", workOrdersRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/analytics", analyticsRouter);

app.use(errorHandler);
