import React from 'react';

export const LiquidBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden bg-[#06080d]">
      {/* Primary ambient golden glow orb */}
      <div 
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[550px] rounded-full blur-[140px] opacity-20 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(212, 175, 55, 0.45) 0%, rgba(184, 134, 11, 0.2) 50%, transparent 75%)',
          animation: 'smokeWave 16s ease-in-out infinite alternate',
        }}
      />

      {/* Secondary pearlescent white ambient light */}
      <div 
        className="absolute bottom-1/4 left-1/3 w-[500px] h-[400px] rounded-full blur-[160px] opacity-15 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(240, 245, 255, 0.3) 0%, rgba(160, 175, 200, 0.1) 60%, transparent 80%)',
          animation: 'smokeWave 12s ease-in-out infinite alternate-reverse',
        }}
      />

      {/* Subtle fine mesh vignette (ensuring zero red, zero green) */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Deep vignette around viewport edges */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(3, 4, 7, 0.85) 100%)',
        }}
      />
    </div>
  );
};
