import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useRouteModel } from '../hooks/useRouteModel';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          alt?: string;
          poster?: string;
          'auto-rotate'?: boolean;
          'auto-rotate-delay'?: string | number;
          'rotation-per-second'?: string;
          'camera-controls'?: boolean;
          'camera-orbit'?: string;
          'camera-target'?: string;
          'field-of-view'?: string;
          'shadow-intensity'?: string | number;
          'shadow-softness'?: string | number;
          exposure?: string | number;
          'interaction-prompt'?: string;
          'disable-zoom'?: boolean;
          'disable-pan'?: boolean;
          'disable-tap'?: boolean;
          'touch-action'?: string;
          loading?: 'auto' | 'lazy' | 'eager';
          reveal?: 'auto' | 'interaction' | 'manual';
          ar?: boolean;
        },
        HTMLElement
      >;
    }
  }
}

export interface ModelBackgroundProps {
  onModelLoaded?: () => void;
}

export const ModelBackground: React.FC<ModelBackgroundProps> = ({ onModelLoaded }) => {
  const modelConfig = useRouteModel();
  const mouseRef = useRef({ targetX: 0, targetY: 0, currentX: 0, currentY: 0 });
  const {
    modelKey,
    modelUrl,
    baseAzimuth,
    basePolar,
    baseRadius,
    baseFov,
    baseTarget
  } = modelConfig;

  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  const isLoadedRef = useRef(false);
  const outerWrapperRef = useRef<HTMLDivElement | null>(null);
  const modelViewerRef = useRef<HTMLElement | null>(null);
  const userOffsetAzimuth = useRef<number>(0);
  const initialCameraOrbit = `${baseAzimuth}deg ${basePolar}deg ${baseRadius}`;
  const lastOrbitRef = useRef<string>(initialCameraOrbit);
  const lastOrbitUpdateTsRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isInteractingRef = useRef(false);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Inverted mouse parallax tracking with screen-wide range (desktop only to save mobile cpu)
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isInteractingRef.current || isMobile) return;
    const normX = (e.clientX / window.innerWidth) * 2 - 1; // -1 to 1
    const normY = (e.clientY / window.innerHeight) * 2 - 1;

    // Inverted tracking for natural head/torso turn towards user cursor
    mouseRef.current.targetX = -normX;
    mouseRef.current.targetY = -normY;
  }, [isMobile]);

  useEffect(() => {
    if (!isMobile) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      return () => window.removeEventListener('mousemove', handleMouseMove);
    }
  }, [handleMouseMove, isMobile]);

  useEffect(() => {
    lastOrbitRef.current = `${baseAzimuth}deg ${basePolar}deg ${baseRadius}`;

    if (isMobile) {
      return;
    }

    let active = true;

    const loop = (timestamp: number) => {
      if (!active) return;
      if (document.hidden) {
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (!document.hidden && isLoadedRef.current && !isInteractingRef.current) {
        const dx = mouseRef.current.targetX - mouseRef.current.currentX;
        const dy = mouseRef.current.targetY - mouseRef.current.currentY;

        if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) {
          // Snappy lerp damping for agile, immediate response
          mouseRef.current.currentX += dx * 0.075;
          mouseRef.current.currentY += dy * 0.075;

          const curX = mouseRef.current.currentX;
          const curY = mouseRef.current.currentY;

          // Parallax translation directly on DOM container to prevent React state thrashing
          const transX = curX * -35;
          const transY = curY * -25;
          const scale = 1 + (Math.abs(curX) + Math.abs(curY)) * 0.025;

          if (containerRef.current) {
            containerRef.current.style.transform = `translate3d(${transX.toFixed(2)}px, ${transY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
          }

          // Only update model-viewer camera-orbit once loaded and throttled (~30Hz) when value actually changes
          const viewer = modelViewerRef.current as any;
          if (
            viewer &&
            (viewer.loaded || viewer.modelIsVisible) &&
            timestamp - lastOrbitUpdateTsRef.current >= 32
          ) {
            const computedAzimuth = baseAzimuth + userOffsetAzimuth.current + curX * 48;
            const computedPolar = Math.min(94, Math.max(52, basePolar + curY * 24));
            const orbit = `${computedAzimuth.toFixed(1)}deg ${computedPolar.toFixed(1)}deg ${baseRadius}`;

            if (orbit !== lastOrbitRef.current) {
              lastOrbitRef.current = orbit;
              lastOrbitUpdateTsRef.current = timestamp;
              viewer.cameraOrbit = orbit;
            }
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      active = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [baseAzimuth, basePolar, baseRadius, isMobile]);

  const resolvedUrlRef = useRef<{ key: string; url: string }>({ key: '', url: '' });
  if (resolvedUrlRef.current.key !== modelKey) {
    const initialResolved =
      (typeof window !== 'undefined' && (
        window.__SAV_MODEL_BLOBS?.[modelUrl] ||
        window.__SAV_MODEL_BLOBS?.[modelKey]
      )) || modelUrl;
    resolvedUrlRef.current = { key: modelKey, url: initialResolved };
  }
  const effectiveModelUrl = resolvedUrlRef.current.url;

  const handleViewerLoad = useCallback(() => {
    isLoadedRef.current = true;
    if (outerWrapperRef.current) {
      outerWrapperRef.current.style.opacity = '1';
    }
    if (onModelLoaded) {
      onModelLoaded();
    }
  }, [onModelLoaded]);

  // If no 3D model is configured for the current route (e.g. partner / greenland pages)
  useEffect(() => {
    if (!effectiveModelUrl || modelKey === 'none') {
      if (onModelLoaded) {
        onModelLoaded();
      }
    }
  }, [effectiveModelUrl, modelKey, onModelLoaded]);

  const [isTabVisible, setIsTabVisible] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return !document.hidden;
    }
    return true;
  });
  const [viewerReadyToMount, setViewerReadyToMount] = useState<boolean>(false);

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    let rafId: number | null = null;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        setViewerReadyToMount(true);
      });
    } else {
      setViewerReadyToMount(true);
    }
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  // Ensure onModelLoaded triggers reliably when WebGL mesh is ready or within safe timing window
  useEffect(() => {
    if (!effectiveModelUrl || modelKey === 'none') return;
    userOffsetAzimuth.current = 0;
    const el = modelViewerRef.current as any;

    if (el) {
      if (el.loaded || el.modelIsVisible) {
        handleViewerLoad();
      }
      el.addEventListener('load', handleViewerLoad);
      el.addEventListener('error', handleViewerLoad);
    }

    const checkInterval = setInterval(() => {
      const viewer = modelViewerRef.current as any;
      if (viewer && (viewer.loaded || viewer.modelIsVisible)) {
        handleViewerLoad();
        clearInterval(checkInterval);
      }
    }, 150);

    // Guaranteed visibility timer (1200ms) ensures model is never left invisible
    const safetyTimer = setTimeout(() => {
      clearInterval(checkInterval);
      handleViewerLoad();
    }, 1200);

    return () => {
      clearInterval(checkInterval);
      clearTimeout(safetyTimer);
      if (el) {
        el.removeEventListener('load', handleViewerLoad);
        el.removeEventListener('error', handleViewerLoad);
      }
    };
  }, [handleViewerLoad, modelKey, viewerReadyToMount, isTabVisible]);

  if (!effectiveModelUrl || modelKey === 'none') {
    return null;
  }

  return (
    <div
      ref={outerWrapperRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[1] overflow-hidden select-none transition-opacity duration-700"
      style={{ opacity: 0 }}
      aria-hidden="true"
    >
      {/* 3D Model Holographic Stage with dynamic parallax spatial translation */}
      <div 
        ref={containerRef}
        className="absolute right-0 top-0 bottom-0 w-full sm:w-[50vw] md:w-[44vw] lg:w-[40vw] xl:w-[36vw] h-full flex items-center justify-center pointer-events-auto will-change-transform"
        style={{
          // Strong Radial Gradient transparency towards model edges to blend seamlessly into background
          maskImage: 'radial-gradient(ellipse 70% 75% at 52% 48%, rgba(0,0,0,1) 25%, rgba(0,0,0,0.65) 55%, rgba(0,0,0,0) 88%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 75% at 52% 48%, rgba(0,0,0,1) 25%, rgba(0,0,0,0.65) 55%, rgba(0,0,0,0) 88%)'
        }}
      >
        {viewerReadyToMount && isTabVisible && (
        <model-viewer
          ref={modelViewerRef as any}
          key={modelKey}
          src={effectiveModelUrl}
          auto-rotate
          rotation-per-second="16deg"
          auto-rotate-delay="1000"
          camera-controls
          interaction-prompt="none"
          shadow-intensity="1.5"
          shadow-softness="0.8"
          camera-orbit={initialCameraOrbit}
          camera-target={baseTarget}
          field-of-view={baseFov}
          disable-zoom
          disable-pan
          reveal="auto"
          exposure="1.2"
          loading="eager"
          touch-action="pan-y"
          onMouseDown={() => { isInteractingRef.current = true; }}
          onMouseUp={() => { setTimeout(() => { isInteractingRef.current = false; }, 1200); }}
          onTouchStart={() => { isInteractingRef.current = true; }}
          onTouchEnd={() => { setTimeout(() => { isInteractingRef.current = false; }, 1200); }}
          className="w-full h-full transition-all duration-200"
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: 'transparent',
            opacity: 0.65,
            filter: 'sepia(45%) saturate(145%) hue-rotate(-15deg) contrast(110%) brightness(108%) drop-shadow(0 0 35px rgba(245, 158, 11, 0.5)) drop-shadow(0 20px 45px rgba(0, 0, 0, 0.9))'
          }}
        />
        )}
        
        {/* Subtle Golden Ambient Aura Behind Model */}
        <div className="absolute inset-0 bg-gradient-to-t from-amber-500/15 via-amber-400/5 to-transparent pointer-events-none rounded-full blur-3xl opacity-50" />
      </div>
    </div>
  );
};

export default ModelBackground;
