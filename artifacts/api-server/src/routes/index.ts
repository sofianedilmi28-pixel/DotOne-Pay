import { Router } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import walletsRouter from "./wallets";
import transactionsRouter from "./transactions";
import cryptoRouter from "./crypto";
import cardsRouter from "./cards";
import kycRouter from "./kyc";
import dashboardRouter from "./dashboard";
import strigaRouter from "./striga";
import adminRouter from "./admin";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

// ── Public routes (no auth required) ─────────────────────────────────────────
router.use(healthRouter);   // GET /healthz
router.use(authRouter);     // POST /auth/login, /auth/register, GET /auth/me, POST /auth/logout

// ── Protected routes (JWT required for everything below) ─────────────────────
router.use(requireAuth);

router.use(usersRouter);
router.use(walletsRouter);
router.use(transactionsRouter);
router.use(cryptoRouter);
router.use(cardsRouter);
router.use(kycRouter);
router.use(dashboardRouter);
router.use(strigaRouter);

// ── Admin routes (auth + admin role required) ─────────────────────────────────
const adminProtectedRouter = Router();
adminProtectedRouter.use(requireAdmin);
adminProtectedRouter.use(adminRouter);
router.use(adminProtectedRouter);

export default router;
