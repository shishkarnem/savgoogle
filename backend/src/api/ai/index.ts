import { Router } from 'express';
import aiCoreRoutes from './aiCoreRoutes';
import aiCalculatorRoutes from './aiCalculatorRoutes';
import aiSandboxRoutes from './aiSandboxRoutes';

const router = Router();
router.use(aiCoreRoutes);
router.use(aiCalculatorRoutes);
router.use(aiSandboxRoutes);

export default router;

