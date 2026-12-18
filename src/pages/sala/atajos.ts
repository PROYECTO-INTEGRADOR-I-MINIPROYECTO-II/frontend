import type { KeyboardEvent } from 'react';
import type { Llamada } from '../../llamada/useLlamada';

type Controles = Pick<Llamada, 'fase' | 'alternarMicrofono' | 'alternarCamara' | 'alternarEnsordecer'>;

/**
 * Atajos de la llamada, solo con el foco dentro del tablero (WCAG 2.1.4): M silencia el micrófono, V la cámara y D ensordece.
 * No actúan al escribir en un campo ni con Ctrl, Alt o Meta (no pisan los atajos del navegador).
 */
export function manejarAtajo(e: Pick<KeyboardEvent<HTMLElement>, 'key' | 'target' | 'defaultPrevented' | 'ctrlKey' | 'metaKey' | 'altKey' | 'preventDefault'>, llamada: Controles) {
  if (llamada.fase !== 'dentro' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
  const acciones: Record<string, () => void> = {
    m: () => void llamada.alternarMicrofono(),
    v: () => void llamada.alternarCamara(),
    d: () => llamada.alternarEnsordecer(),
  };
  const accion = acciones[e.key.toLowerCase()];
  if (!accion) return;
  e.preventDefault();
  accion();
}
