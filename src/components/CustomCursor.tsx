import { useEffect, useRef, useState } from 'react';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [hasMouseMoved, setHasMouseMoved] = useState(false);
  const [hoverMode, setHoverMode] = useState<'default' | 'button' | 'card'>('default');
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const checkEligible = () => {
      const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return fineHover && !reducedMotion && window.innerWidth >= 1024;
    };

    if (!checkEligible()) {
      setEnabled(false);
      return;
    }
    setEnabled(true);

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;

    const onResize = () => {
      if (!checkEligible()) {
        setEnabled(false);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      setHasMouseMoved(true);
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX - 3}px, ${targetY - 3}px, 0)`;
      }
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${targetX - 180}px, ${targetY - 180}px, 0)`;
      }

      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, [role="button"], input, select, textarea')) {
        setHoverMode('button');
      } else if (target?.closest('[data-cursor-card="true"]')) {
        setHoverMode('card');
      } else {
        setHoverMode('default');
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-3), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 550);
    };

    const animateRing = () => {
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX - 18}px, ${ringY - 18}px, 0)`;
      }
      rafId = requestAnimationFrame(animateRing);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    rafId = requestAnimationFrame(animateRing);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  if (!enabled || !hasMouseMoved) return null;

  const ringScale = hoverMode === 'button' ? 'scale-150 border-[#F5D78E]/80 bg-[#D4AF70]/10' : hoverMode === 'card' ? 'scale-125 border-[#D4AF70]/65' : 'scale-100 border-[#D4AF70]/45';

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {/* Subtle mouse-responsive radial lighting */}
      <div
        ref={glowRef}
        className="fixed top-0 left-0 w-[360px] h-[360px] rounded-full opacity-25 transition-opacity duration-300"
        style={{
          background: 'radial-gradient(circle, rgba(212,175,112,0.16) 0%, rgba(212,175,112,0) 70%)',
        }}
      />
      {/* Trailing circular outer ring */}
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 w-9 h-9 rounded-full border transition-[transform,border-color,background-color] duration-200 ${ringScale}`}
      />
      {/* Central champagne-gold dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-full bg-[#F5D78E]"
      />
      {/* Click expanding golden ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{ left: r.x - 16, top: r.y - 16 }}
          className="fixed w-8 h-8 rounded-full border border-[#D4AF70]/60 animate-ping"
        />
      ))}
    </div>
  );
}
