import type { Conexion, Llamada } from './useLlamada';

/** Lo que el tablero necesita saber de cada persona que está en la llamada. */
export interface MedioPunto {
  stream: MediaStream | null;
  audio: boolean;
  video: boolean;
  /** Está presentando su pantalla. */
  pantalla?: boolean;
  /** Dejó de escuchar a los demás. */
  ensordecido?: boolean;
  /** Es la propia persona: su video se ve en espejo y nunca se reproduce su audio (eco). */
  mio: boolean;
  conexion: Conexion;
  /** Quien mira no está en la llamada: ve que la persona está dentro (y si comparte cámara) pero no su video; el icono ocupa su lugar. */
  espectador: boolean;
}

/**
 * Las personas que están en la llamada, por uid. Quien está dentro ve el video de todos; quien no se ha unido las ve igual (como en Discord), pero
 * donde alguien comparte cámara aparece un icono de cámara y no su video. Quien no está en la llamada no aparece.
 */
export function mediosPorUid(llamada: Pick<Llamada, 'fase' | 'pares' | 'local' | 'presencia'>, miUid?: string): Map<string, MedioPunto> {
  const mapa = new Map<string, MedioPunto>();
  if (llamada.fase === 'dentro') {
    for (const p of llamada.pares) mapa.set(p.uid, { stream: p.stream, audio: p.audio, video: p.video, ...(p.pantalla && { pantalla: true }), ...(p.ensordecido && { ensordecido: true }), mio: false, conexion: p.conexion, espectador: false });
    // La propia persona va al final: si está en la llamada desde otra pestaña, esta es la que cuenta.
    if (llamada.local && miUid) mapa.set(miUid, { ...llamada.local, mio: true, conexion: 'conectada', espectador: false });
    return mapa;
  }
  // Una misma persona puede tener dos pestañas en la llamada: se juntan sus medios.
  for (const p of llamada.presencia) {
    const antes = mapa.get(p.uid);
    mapa.set(p.uid, { stream: null, audio: p.audio || Boolean(antes?.audio), video: p.video || Boolean(antes?.video), ...((p.pantalla || antes?.pantalla) && { pantalla: true }), ...((p.ensordecido || antes?.ensordecido) && { ensordecido: true }), mio: false, conexion: 'conectada', espectador: true });
  }
  return mapa;
}

/** Cómo se lee en voz alta el estado de una persona en el tablero (p. ej. «micrófono apagado, cámara encendida»). */
export const estadoDe = (medio?: MedioPunto) =>
  medio
    ? `micrófono ${medio.audio ? 'encendido' : 'apagado'}, cámara ${medio.video ? 'encendida' : 'apagada'}${medio.ensordecido ? ', ensordecido' : ''}${medio.pantalla ? ', presentando su pantalla' : ''}${medio.conexion === 'fallida' ? ', sin conexión' : ''}${medio.espectador && medio.video ? '; únete a la llamada para verla' : ''}`
    : 'no está en la llamada';

export interface Presentacion {
  uid: string;
  nombre: string;
  mio: boolean;
  stream: MediaStream | null;
}

/**
 * Todas las pantallas que se están compartiendo, estando en la llamada: primero las de los demás, de la más reciente a la más antigua, y al
 * final la propia (que no se muestra a sí misma). La primera es la que se pone en primer plano si nadie elige otra.
 */
export function presentacionesDe(llamada: Pick<Llamada, 'fase' | 'pares' | 'local'>, miUid?: string): Presentacion[] {
  if (llamada.fase !== 'dentro') return [];
  const otras = llamada.pares.filter((p) => p.pantalla).sort((a, b) => (b.desde ?? 0) - (a.desde ?? 0)).map((p) => ({ uid: p.uid, nombre: p.nombre, mio: false, stream: p.stream }));
  return llamada.local?.pantalla ? [...otras, { uid: miUid ?? 'yo', nombre: 'Tú', mio: true, stream: llamada.local.stream }] : otras;
}

/** De quién es la pantalla que se muestra, estando en la llamada: la propia si se está presentando; si no, la última que empezó. */
export function presentadorDe(llamada: Pick<Llamada, 'fase' | 'pares' | 'local'>): { nombre: string; mio: boolean; stream: MediaStream | null } | null {
  if (llamada.fase !== 'dentro') return null;
  if (llamada.local?.pantalla) return { nombre: 'Tú', mio: true, stream: llamada.local.stream };
  const par = llamada.pares.filter((p) => p.pantalla).sort((a, b) => (b.desde ?? 0) - (a.desde ?? 0))[0];
  return par ? { nombre: par.nombre, mio: false, stream: par.stream } : null;
}
