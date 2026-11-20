import { Router } from 'express';
import authRoutes from './authRoutes';
import partnerRoutes from './partnerRoutes';
import autopilotRoutes from './autopilotRoutes';
import expertRoutes from './expertRoutes';

const router = Router();
router.use(authRoutes);
router.use(partnerRoutes);
router.use(autopilotRoutes);
router.use(expertRoutes);

export default router;
