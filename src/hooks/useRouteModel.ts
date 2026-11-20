import { useLocation } from 'react-router-dom';
import { DIRECT_ASSETS, getDirectFileUrl } from '../utils/fileStorage';

export interface RouteModelConfig {
  modelKey: string;
  modelUrl: string;
  modelName: string;
  baseAzimuth: number;
  basePolar: number;
  baseRadius: string;
  baseFov: string;
  baseTarget: string;
}

export const useRouteModel = (): RouteModelConfig => {
  const location = useLocation();
  const path = location.pathname.toLowerCase();

  // 1. Главная страница: robot full-optimized.glb (facing front)
  if (path === '/') {
    return {
      modelKey: 'biH5cJqb',
      modelUrl: getDirectFileUrl(12, DIRECT_ASSETS.MODEL_ROBOT_FULL),
      modelName: 'Робот SAV AI',
      baseAzimuth: 18,
      basePolar: 76,
      baseRadius: '105%',
      baseFov: '32deg',
      baseTarget: '-0.15m 0m 0m'
    };
  }

  // 2. Страница маркетплейса: robot armor-optimized.glb
  if (path.startsWith('/marketplace') || path.startsWith('/tproduct')) {
    return {
      modelKey: 'nqMEmOXd',
      modelUrl: getDirectFileUrl(13, DIRECT_ASSETS.MODEL_ROBOT_ARMOR),
      modelName: 'Робот в броне',
      baseAzimuth: 20,
      basePolar: 75,
      baseRadius: '105%',
      baseFov: '32deg',
      baseTarget: '-0.15m 0m 0m'
    };
  }

  // 2. Страница расчетов стоимости и калькулятор: robot armor-optimized.glb
  if (path.startsWith('/calculator')) {
    return {
      modelKey: 'nqMEmOXd',
      modelUrl: getDirectFileUrl('nqMEmOXd', DIRECT_ASSETS.MODEL_ROBOT_ARMOR),
      modelName: 'Робот в броне',
      baseAzimuth: 20,
      basePolar: 75,
      baseRadius: '105%',
      baseFov: '32deg',
      baseTarget: '-0.15m 0m 0m'
    };
  }

  // 3. Страница админки /system-admin: Mini robot-optimized.glb
  if (path.startsWith('/system-admin') || path.startsWith('/admin')) {
    return {
      modelKey: 'rMpyhQ37',
      modelUrl: getDirectFileUrl('rMpyhQ37', DIRECT_ASSETS.MODEL_MINI_ROBOT),
      modelName: 'Мини-робот',
      baseAzimuth: 15,
      basePolar: 76,
      baseRadius: '105%',
      baseFov: '32deg',
      baseTarget: '-0.15m 0m 0m'
    };
  }

  // 4. Партнерская программа и ИИ-Гренландия (/partner и подстраницы)
  if (
    path.startsWith('/partner') ||
    path.startsWith('/greenland') ||
    path.startsWith('/immigration') ||
    path.startsWith('/constitution')
  ) {
    return {
      modelKey: 'nqMEmOXd-partner',
      modelUrl: getDirectFileUrl(13, DIRECT_ASSETS.MODEL_ROBOT_ARMOR),
      modelName: 'Робот в броне',
      baseAzimuth: 20,
      basePolar: 75,
      baseRadius: '105%',
      baseFov: '32deg',
      baseTarget: '-0.15m 0m 0m'
    };
  }

  // 5. Страница /ai-seller и последующие: steampunk head-optimized.glb
  return {
    modelKey: 'IgenMnhJ',
    modelUrl: getDirectFileUrl('IgenMnhJ', DIRECT_ASSETS.MODEL_STEAMPUNK_HEAD),
    modelName: 'Ядро ИИ',
    baseAzimuth: 10,
    basePolar: 78,
    baseRadius: '105%',
    baseFov: '28deg',
    baseTarget: '-0.1m 0m 0m'
  };
};

export default useRouteModel;
