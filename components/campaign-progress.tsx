'use client';

import { useEffect, useRef } from 'react';

export function CampaignProgress({ value, max, className }: { value: number; max: number; className?: string }) {
  const ref = useRef<HTMLProgressElement>(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;

    bar.value = 0;
    const target = Math.min(value, max);
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.2) return;
      observer.disconnect();

      if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        bar.value = target;
        return;
      }

      let start: number | undefined;
      const animate = (now: number) => {
        start ??= now;
        const elapsed = Math.min((now - start) / 850, 1);
        bar.value = target * (1 - (1 - elapsed) ** 3);
        if (elapsed < 1) frame = requestAnimationFrame(animate);
      };

      frame = requestAnimationFrame(animate);
    }, { threshold: 0.2 });

    observer.observe(bar);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, max]);

  return <progress ref={ref} className={className} aria-label="Framsteg mot målet" value={0} max={max} />;
}
