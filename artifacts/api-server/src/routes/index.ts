import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import walletsRouter from "./wallets";
import transactionsRouter from "./transactions";
import cryptoRouter from "./crypto";
import cardsRouter from "./cards";
import kycRouter from "./kyc";
import dashboardRouter from "./dashboard";
import strigaRouter from "./striga";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(walletsRouter);
router.use(transactionsRouter);
router.use(cryptoRouter);
router.use(cardsRouter);
router.use(kycRouter);
router.use(dashboardRouter);
router.use(strigaRouter);

export default router;
