import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  colorType: 'smoke' | 'gold' | 'pearl';
}

interface SmokeCanvasProps {
  className?: string;
  interactive?: boolean;
  density?: number;
}

export const SmokeCanvas: React.FC<SmokeCanvasProps> = ({
  className = '',
  interactive = true,
  density = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean; prevX: number; prevY: number }>({
    x: 0,
    y: 0,
    active: false,
    prevX: 0,
    prevY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let lastRenderTime = 0;
    const isMobile = window.innerWidth < 768;
    const targetFpsInterval = isMobile ? 33.33 : 16.66; // 30 FPS on mobile, 60 FPS on desktop
    const particles: Particle[] = [];

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = entry ? entry.isIntersecting : true;
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    const handleResize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      // Cap DPR to 1.25 on mobile to cut pixel fill rate by up to 75%
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const spawnParticle = (originX?: number, originY?: number, forceVx = 0, forceVy = 0) => {
      const x = originX ?? (width * 0.2 + Math.random() * (width * 0.6));
      const y = originY ?? (height * 0.65 + (Math.random() * 40 - 20));
      
      const randColor = Math.random();
      const colorType: 'smoke' | 'gold' | 'pearl' = 
        randColor > 0.65 ? 'gold' : randColor > 0.35 ? 'pearl' : 'smoke';

      const initialSize = 18 + Math.random() * 26;
      const maxSize = initialSize * (2.8 + Math.random() * 2.2);
      const maxLife = 110 + Math.random() * 90;

      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.8 + forceVx,
        vy: -(0.4 + Math.random() * 0.7) + forceVy,
        size: initialSize,
        maxSize,
        alpha: 0,
        life: 0,
        maxLife,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.02,
        colorType,
      });
    };

    // Pre-seed some particles so it doesn't start empty
    for (let i = 0; i < 28; i++) {
      spawnParticle(
        width * 0.3 + Math.random() * (width * 0.4),
        height * 0.3 + Math.random() * (height * 0.5)
      );
    }

    let frameCount = 0;

    const render = (now: number) => {
      if (!isVisible || document.hidden) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      if (now - lastRenderTime < targetFpsInterval) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }
      lastRenderTime = now;

      frameCount++;
      ctx.clearRect(0, 0, width, height);

      // Periodically spawn natural rising smoke plumes
      const maxLimit = (isMobile ? 45 : 90) * density;
      if (frameCount % Math.max(2, Math.round(5 / density)) === 0 && particles.length < maxLimit) {
        spawnParticle();
      }

      // Pointer interactive smoke puffs
      if (pointerRef.current.active && interactive) {
        const dx = pointerRef.current.x - pointerRef.current.prevX;
        const dy = pointerRef.current.y - pointerRef.current.prevY;
        const dist = Math.hypot(dx, dy);

        if (dist > 3 && particles.length < maxLimit * 1.3) {
          spawnParticle(
            pointerRef.current.x + (Math.random() * 16 - 8),
            pointerRef.current.y + (Math.random() * 16 - 8),
            dx * 0.05,
            dy * 0.05
          );
        }
        pointerRef.current.prevX = pointerRef.current.x;
        pointerRef.current.prevY = pointerRef.current.y;
      }

      // Update and draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life++;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;

        // Mild horizontal meandering draft
        p.vx += (Math.random() - 0.5) * 0.03;

        // Calculate size and opacity curve
        const progress = p.life / p.maxLife;
        const currentSize = p.size + (p.maxSize - p.size) * progress;

        // Fade in then fade out gently
        let currentAlpha = 0;
        if (progress < 0.25) {
          currentAlpha = (progress / 0.25) * 0.22;
        } else {
          currentAlpha = (1 - (progress - 0.25) / 0.75) * 0.22;
        }

        if (progress >= 1 || currentSize <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, currentSize);
        if (p.colorType === 'gold') {
          grad.addColorStop(0, `rgba(235, 196, 110, ${currentAlpha * 1.2})`);
          grad.addColorStop(0.4, `rgba(212, 175, 55, ${currentAlpha * 0.6})`);
          grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
        } else if (p.colorType === 'pearl') {
          grad.addColorStop(0, `rgba(255, 255, 255, ${currentAlpha * 1.1})`);
          grad.addColorStop(0.45, `rgba(225, 230, 240, ${currentAlpha * 0.5})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        } else {
          grad.addColorStop(0, `rgba(190, 200, 215, ${currentAlpha})`);
          grad.addColorStop(0.5, `rgba(140, 155, 175, ${currentAlpha * 0.4})`);
          grad.addColorStop(1, 'rgba(100, 115, 135, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, currentSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      if (!pointerRef.current.active) {
        pointerRef.current.prevX = x;
        pointerRef.current.prevY = y;
      }
      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.active = true;
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // Burst of smoke on touch or click
      for (let k = 0; k < 12; k++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.5 + Math.random() * 1.5;
        spawnParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed);
      }
    };

    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('mouseleave', onPointerLeave);
    canvas.addEventListener('mousedown', onPointerDown);
    canvas.addEventListener('touchstart', onPointerDown, { passive: true });

    return () => {
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseleave', onPointerLeave);
      canvas.removeEventListener('mousedown', onPointerDown);
      canvas.removeEventListener('touchstart', onPointerDown);
    };
  }, [interactive, density]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 pointer-events-auto w-full h-full ${className}`}
      style={{ background: 'transparent' }}
    />
  );
};
