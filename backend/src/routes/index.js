import { Router } from "express";
import { cacheMiddleware } from "../middleware/cache.middleware.js";
import healthRoutes from "./health.routes.js";
import playerRoutes from "./player.routes.js";
import franchiseRoutes from "./franchise.routes.js";
import auctionRoutes from "./auction.routes.js";
import rankingRoutes from "./ranking.routes.js";
import advancedRoutes from "./advanced.routes.js";
import seasonRoutes from "./season.routes.js";
import recordsRoutes from "./records.routes.js";
import flashpointRoutes from "./flashpointRoutes.js";
import entityRoutes from "./entityRoutes.js";

const router = Router();

const cache6h = cacheMiddleware(21600);

router.use("/health", healthRoutes);
router.use("/players", cache6h, playerRoutes);
router.use("/franchises", cache6h, franchiseRoutes);
router.use("/auctions", cache6h, auctionRoutes);
router.use("/rankings", cache6h, rankingRoutes);
router.use("/analytics", cache6h, advancedRoutes);
router.use("/seasons", cache6h, seasonRoutes);
router.use("/records", cache6h, recordsRoutes);
router.use("/flashpoints", cache6h, flashpointRoutes);
router.use("/entities", cache6h, entityRoutes);

export default router;
