import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { initPortalRuntime } from './portal-gemini-runtime.js';
import portalTemplate from './portal-gemini-template.html?raw';
import './portal-gemini.css';

export default function PortalLandingPage() {
  const rootRef = useRef(null);
  const navigate = useNavigate();
  const [activeNavKey, setActiveNavKey] = useState('beranda');

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const handleNavActive = (event) => setActiveNavKey(event.detail || 'beranda');
    window.addEventListener('siakad:portal-nav-active', handleNavActive);
    const cleanupRuntime = initPortalRuntime({ api, onNavigate: (path) => navigate(path || '/login') });
    return () => {
      window.removeEventListener('siakad:portal-nav-active', handleNavActive);
      cleanupRuntime?.();
    };
  }, [navigate]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const nav = root.querySelector('.nav-center');
    const indicator = root.querySelector('#nav-indicator');
    const segments = [...root.querySelectorAll('.seg')];
    if (!nav || !indicator) return undefined;
    let frame = 0;
    const measure = () => {
      const active = nav.querySelector('.nav-link[data-nav="' + activeNavKey + '"]');
      if (active) {
        const width = active.offsetWidth + 'px';
        const transform = 'translateX(' + active.offsetLeft + 'px)';
        if (indicator.style.width !== width) indicator.style.width = width;
        if (indicator.style.transform !== transform) indicator.style.transform = transform;
      }
      segments.forEach((segment) => {
        const thumb = segment.querySelector('.seg-thumb');
        const selected = segment.querySelector('.seg-btn.is-active');
        if (!thumb || !selected) return;
        const width = selected.offsetWidth + 'px';
        const transform = 'translateX(' + selected.offsetLeft + 'px)';
        if (thumb.style.width !== width) thumb.style.width = width;
        if (thumb.style.transform !== transform) thumb.style.transform = transform;
      });
    };
    const scheduleMeasure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    if (resizeObserver) [nav, ...nav.querySelectorAll('.nav-link'), ...segments].forEach((element) => resizeObserver.observe(element));
    const mutationObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(scheduleMeasure) : null;
    if (mutationObserver) segments.forEach((segment) => mutationObserver.observe(segment, { subtree: true, attributes: true, attributeFilter: ['class'] }));
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    scheduleMeasure();
    document.fonts?.ready?.then(scheduleMeasure).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [activeNavKey]);

  return <div ref={rootRef} className="gemini-portal-root" dangerouslySetInnerHTML={{ __html: portalTemplate }} />;
}
