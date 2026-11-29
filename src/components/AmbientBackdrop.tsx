export function AmbientBackdrop({ environmentIndex }: { environmentIndex: number }) {
  // Subtle environmental tint shift across the 4 scroll environments without abrupt cuts
  const ambientGlow =
    environmentIndex === 0
      ? 'rgba(212, 175, 112, 0.08)'
      : environmentIndex === 1
        ? 'rgba(245, 215, 142, 0.11)'
        : environmentIndex === 2
          ? 'rgba(184, 149, 88, 0.09)'
          : 'rgba(212, 175, 112, 0.07)';

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Atmospheric midnight gradient base */}
      <div
        className="absolute inset-0 transition-colors duration-1000"
        style={{
          background: `radial-gradient(ellipse 75% 50% at 50% 15%, ${ambientGlow}, transparent 70%), linear-gradient(180deg, #08090D 0%, #0D0F16 50%, #08090D 100%)`,
        }}
      />

      {/* Subtle shooting stars */}
      <div className="absolute top-[12%] right-[14%] w-36 h-[1px] bg-gradient-to-l from-[#F5D78E]/70 to-transparent animate-shoot-star" />
      <div
        className="absolute top-[28%] right-[32%] w-28 h-[1px] bg-gradient-to-l from-[#D4AF70]/50 to-transparent animate-shoot-star"
        style={{ animationDelay: '3.4s' }}
      />

      {/* Subtle golden unity wheel silhouette in far corner */}
      <svg
        viewBox="0 0 240 240"
        className="absolute -bottom-20 -left-20 w-80 h-80 text-[#D4AF70]/[0.05]"
        fill="none"
      >
        <circle cx="120" cy="120" r="96" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="120" cy="120" r="64" stroke="currentColor" strokeWidth="0.9" />
        <circle cx="120" cy="120" r="24" stroke="currentColor" strokeWidth="1" />
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * Math.PI) / 6;
          const x1 = 120 + Math.cos(angle) * 24;
          const y1 = 120 + Math.sin(angle) * 24;
          const x2 = 120 + Math.cos(angle) * 96;
          const y2 = 120 + Math.sin(angle) * 96;
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth="0.8" />;
        })}
      </svg>
    </div>
  );
}
