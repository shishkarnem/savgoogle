import React, { useState } from 'react';

interface LiquidGlassCardProps {
  children: React.ReactNode;
  className?: string;
  onInteraction?: () => void;
}

export const LiquidGlassCard: React.FC<LiquidGlassCardProps> = ({
  children,
  className = '',
  onInteraction,
}) => {
  const [transformStyle, setTransformStyle] = useState<string>('');
  const [reflectionPos, setReflectionPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Parallax tilt angles
    const rotateX = ((y / rect.height) - 0.5) * -7;
    const rotateY = ((x / rect.width) - 0.5) * 7;
    
    setTransformStyle(`perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01, 1.01, 1.01)`);
    setReflectionPos({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTransformStyle('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
    setReflectionPos(prev => ({ ...prev, active: false }));
  };

  return (
    // External container: strictly transparent
    <div className={`liquid-glass-outer w-full max-w-4xl mx-auto p-4 sm:p-6 transition-all duration-300 ${className}`}>
      {/* 
        Internal container: transparent with darkening (bg-black/45 backdrop-blur-2xl)
        Apple Liquid Glass styling with specular sheen, gold / white border
      */}
      <div
        onClick={onInteraction}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: transformStyle,
          transition: 'transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s ease',
        }}
        className="relative overflow-hidden rounded-[2.5rem] p-8 sm:p-14 md:p-20 text-center
                   liquid-glass-inner border border-white/25 hover:border-amber-200/40
                   cursor-pointer select-none"
      >
        {/* Apple Liquid Glass dynamic specular reflection following cursor */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500 rounded-[2.5rem]"
          style={{
            opacity: reflectionPos.active ? 0.35 : 0.15,
            background: `radial-gradient(circle 380px at ${reflectionPos.x}% ${reflectionPos.y}%, rgba(255, 255, 255, 0.4), rgba(212, 175, 55, 0.15), transparent 70%)`,
          }}
        />

        {/* Top edge crisp specular highlight */}
        <div 
          className="absolute inset-x-0 top-0 h-[1.5px] pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, transparent 5%, rgba(255, 255, 255, 0.6) 30%, rgba(255, 243, 204, 0.9) 50%, rgba(255, 255, 255, 0.6) 70%, transparent 95%)',
          }}
        />

        {/* Ambient gold glass rim line at bottom */}
        <div 
          className="absolute inset-x-12 bottom-0 h-[1px] pointer-events-none opacity-40"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(212, 175, 55, 0.5), transparent)',
          }}
        />

        {/* Inner Content */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {children}
        </div>
      </div>
    </div>
  );
};
