import type React from 'react';

/**
 * Native (iOS/Android) counterpart of ShaderzBackground.web.tsx.
 * The Shaderz runtime is a web script, so the animated background renders
 * only on web; native keeps the plain canvas behind the hero.
 */
export function ShaderzHeroBackground(_props: { style?: React.CSSProperties }) {
  return null;
}
