import React from 'react';

interface SmokeTextProps {
  glowIntensity?: number;
  word?: string;
}

export const SmokeText: React.FC<SmokeTextProps> = ({
  glowIntensity = 1,
  word = 'Ревизор',
}) => {
  return (
    <div className="relative inline-flex flex-col items-center justify-center select-none py-6 px-4 md:px-12">
      {/* SVG filter for organic liquid/smoke distortion */}
      <svg className="absolute w-0 h-0" aria-hidden="true">
        <filter id="smoke-turbulence">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.015 0.04"
            numOctaves="3"
            result="noise"
          >
            <animate
              attributeName="baseFrequency"
              dur="12s"
              values="0.012 0.035; 0.018 0.055; 0.012 0.035"
              repeatCount="indefinite"
            />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" />
        </filter>
      </svg>

      {/* Atmospheric smoke aura under the text */}
      <div
        className="absolute inset-0 pointer-events-none -z-10 blur-3xl opacity-40 transition-opacity duration-700"
        style={{
          background: `radial-gradient(ellipse 70% 50% at 50% 50%, rgba(212, 175, 55, ${0.28 * glowIntensity}), rgba(180, 200, 225, ${0.12 * glowIntensity}), transparent 75%)`,
        }}
      />

      {/* Background drifting mist layer with transparent background */}
      <div 
        className="absolute inset-x-[-15%] top-[-20%] bottom-[-20%] pointer-events-none opacity-30 mix-blend-screen animate-smoke-wave"
        style={{
          background: 'radial-gradient(circle at 45% 60%, rgba(240, 245, 255, 0.25) 0%, rgba(212, 175, 55, 0.15) 30%, transparent 70%)',
          filter: 'url(#smoke-turbulence) blur(14px)',
        }}
      />

      {/* Secondary smoke wave drifting horizontally */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-25 mix-blend-screen animate-smoke-drift"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, rgba(212, 175, 55, 0.12) 35%, rgba(255, 255, 255, 0.2) 50%, rgba(212, 175, 55, 0.12) 65%, transparent 100%)',
          filter: 'blur(10px)',
        }}
      />

      {/* The Word: "Ревизор" - strictly mixed-case, no caps lock, minimum size > 14px */}
      <div className="relative group">
        {/* Soft shadow / depth reflection beneath */}
        <h1 
          className="text-5xl sm:text-7xl md:text-8xl lg:text-9xl font-serif tracking-[0.12em] text-[#d4af37]/25 blur-sm absolute inset-0 select-none transform translate-y-1 scale-100"
          aria-hidden="true"
        >
          {word}
        </h1>

        {/* Primary Liquid Gold / White text */}
        <h1 className="relative text-5xl sm:text-7xl md:text-8xl lg:text-9xl font-serif tracking-[0.12em] font-normal text-gold-gradient drop-shadow-[0_4px_24px_rgba(212,175,55,0.35)] transition-all duration-500 group-hover:drop-shadow-[0_8px_36px_rgba(212,175,55,0.6)]">
          {word}
        </h1>

        {/* Specular sheen on the text */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-20 group-hover:opacity-40 transition-opacity duration-500"
          style={{
            background: 'linear-gradient(105deg, transparent 40%, rgba(255, 255, 255, 0.8) 50%, transparent 60%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
          aria-hidden="true"
        >
          {word}
        </div>
      </div>

      {/* Foreground curling smoke tendril across the letters */}
      <div 
        className="absolute -bottom-2 inset-x-0 h-16 pointer-events-none opacity-35 mix-blend-screen"
        style={{
          background: 'radial-gradient(ellipse 60% 40% at 50% 80%, rgba(255, 255, 255, 0.3) 0%, rgba(212, 175, 55, 0.18) 45%, transparent 80%)',
          filter: 'url(#smoke-turbulence) blur(6px)',
        }}
      />
    </div>
  );
};
