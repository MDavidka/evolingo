import React, { useEffect } from 'react';

export const SHADERZ_CONFIG =
  's=aurora&c1=e5e7eb&c2=9ca3af&c3=f9fafb&bg=0a0a0a&sp=0.31&st=1.07&dn=0.95&fq=5.48&gr=0.21&br=0.65';
const SHADERZ_SCRIPT_URL = 'https://www.shaderz.fun/shaderz.js';

let scriptRequested = false;

/**
 * Animated Shaderz background (web only, per https://www.shaderz.fun/docs.md).
 * Loads https://www.shaderz.fun/shaderz.js once per page and renders a
 * dedicated empty element carrying data-shaderz; the runtime inserts its
 * canvas behind the page content. Place inside a relative hero section;
 * keep foreground content above it.
 */
export function ShaderzHeroBackground({ style }: { style?: React.CSSProperties }) {
  useEffect(() => {
    if (scriptRequested) return;
    scriptRequested = true;
    if (typeof window !== 'undefined' && (window as { Shaderz?: unknown }).Shaderz) return;
    const script = document.createElement('script');
    script.src = SHADERZ_SCRIPT_URL;
    script.defer = true;
    script.async = true;
    document.head.appendChild(script);
  }, []);

  return React.createElement('div', {
    'data-shaderz': SHADERZ_CONFIG,
    'aria-hidden': 'true',
    style: {
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      // Fade the aurora out at the bottom so foreground text stays readable,
      // and soften the top edge where it meets the header.
      maskImage:
        'linear-gradient(to bottom, transparent 0%, black 14%, black 55%, transparent 95%)',
      WebkitMaskImage:
        'linear-gradient(to bottom, transparent 0%, black 14%, black 55%, transparent 95%)',
      ...style,
    } as React.CSSProperties,
  } as Record<string, unknown>);
}
