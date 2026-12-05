'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function CampaignSigningForm({ status, children }: { status?: string; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = section.current;
    if (!element) return;

    // Let tall forms scroll with the page until their last field is in view.
    const measure = () => element.style.setProperty('--signing-form-height', element.offsetHeight + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <section ref={section} id="skriv-under" aria-labelledby="sign-campaign-heading" data-sign-status={status}>
    {children}
  </section>;
}
