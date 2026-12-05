'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const progressDuration = 1750;

export function CampaignPageShell({ signatures, children }: { signatures: number; children: ReactNode }) {
  const pageRef = useRef<HTMLElement>(null);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    const bars = Array.from(page.querySelectorAll<HTMLProgressElement>('progress[data-campaign-progress]'));
    if (!bars.length) return;

    let frame = 0;
    const animate = (now: number) => {
      startedAt.current ??= now;
      const fraction = Math.min((now - startedAt.current) / progressDuration, 1);
      for (const bar of bars) bar.value = Math.min(signatures, bar.max) * fraction;
      if (fraction < 1) frame = requestAnimationFrame(animate);
    };

    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio >= 0.2)) return;
      observer.disconnect();
      if (!signatures || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        startedAt.current = performance.now() - progressDuration;
        animate(performance.now());
      } else {
        frame = requestAnimationFrame(animate);
      }
    }, { threshold: 0.2 });

    if (startedAt.current !== null) animate(performance.now());
    else bars.forEach(bar => observer.observe(bar));

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [children, signatures]);

  useEffect(() => {
    const page = pageRef.current;
    const form = page?.querySelector('#skriv-under');
    if (!page || !form) return;

    const desktop = window.matchMedia('(min-width: 52rem)');
    const update = () => {
      page.toggleAttribute('data-sign-form-passed', desktop.matches && form.getBoundingClientRect().bottom <= 0);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('pageshow', update);
    const resize = new ResizeObserver(update);
    resize.observe(form);
    resize.observe(page);

    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);

  return <main className="campaign-page" ref={pageRef}>{children}</main>;
}
