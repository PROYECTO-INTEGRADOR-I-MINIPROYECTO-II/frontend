// Cámara y micrófono de quien entra a la llamada (US-12).

/**
 * Por qué no hay cámara ni micrófono: la persona (o el navegador) no dio permiso, no hay dispositivos, otra aplicación o navegador los está usando
 * (un dispositivo suele ser de uso exclusivo) o el navegador no lo permite.
 */
export type Problema = 'permiso' | 'sin-dispositivo' | 'en-uso' | 'sin-soporte';

/** Errores con los que un navegador dice «el dispositivo existe pero no se pudo abrir» (casi siempre, porque lo tiene otra aplicación). */
const OCUPADO = ['NotReadableError', 'TrackStartError', 'AbortError'];
const nombreDe = (e: unknown) => (e instanceof DOMException ? e.name : '');
/** El motivo más útil para la persona cuando no hubo ninguna pista: permiso, luego en uso, luego que no hay dispositivo. */
const motivo = (nombres: string[]): Problema => (nombres.some((n) => n === 'NotAllowedError' || n === 'SecurityError') ? 'permiso' : nombres.some((n) => OCUPADO.includes(n)) ? 'en-uso' : 'sin-dispositivo');

export interface Medios {
  stream: MediaStream | null;
  audio: boolean;
  video: boolean;
  problema: Problema | null;
  /** Entró con lo que pudo, pero el primer intento (con cámara) falló porque la cámara está ocupada: se avisa para que la libere. */
  camaraEnUso?: boolean;
}

const vivo = (pistas: MediaStreamTrack[]) => pistas.some((p) => p.readyState === 'live' && p.enabled !== false);

/** Lo que se está enviando: el micrófono silenciado (pista deshabilitada) cuenta como apagado. */
export const medidos = (stream: MediaStream | null): Pick<Medios, 'audio' | 'video'> => ({
  audio: vivo(stream?.getAudioTracks() ?? []),
  video: vivo(stream?.getVideoTracks() ?? []),
});

/** Apaga y suelta todo lo que captura el stream (la luz de la cámara se apaga). */
export function parar(stream: MediaStream | null) {
  stream?.getTracks().forEach((p) => p.stop());
}

/** Quita y apaga solo las pistas de un tipo (p. ej. entrar sin cámara aunque el navegador la haya dado). */
export function quitarPistas(stream: MediaStream, tipo: 'audio' | 'video') {
  for (const p of tipo === 'audio' ? stream.getAudioTracks() : stream.getVideoTracks()) {
    p.stop();
    stream.removeTrack(p);
  }
}

/**
 * Pide cámara y micrófono. Si no se puede con los dos (sin cámara, cámara bloqueada…), entra con lo que haya: solo micrófono o solo cámara.
 * Sin ninguno devuelve el motivo para explicárselo a la persona, que aun así puede seguir en el chat o entrar solo a ver y oír.
 */
export async function pedirMedios({ soloAudio = false }: { soloAudio?: boolean } = {}): Promise<Medios> {
  const dispositivos = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
  if (!dispositivos?.getUserMedia) return { stream: null, audio: false, video: false, problema: 'sin-soporte' };
  const errores: string[] = [];
  // `soloAudio`: la cámara no responde (suele estar ocupada por otra pestaña o aplicación), así que se intenta primero solo con el micrófono.
  const intentos: { audio: boolean; video: boolean }[] = soloAudio
    ? [{ audio: true, video: false }]
    : [
        { audio: true, video: true },
        { audio: true, video: false },
        { audio: false, video: true },
      ];
  for (const pedido of intentos) {
    try {
      const stream = await dispositivos.getUserMedia(pedido);
      const medios: Medios = { stream, ...medidos(stream), problema: null };
      // Si el intento con cámara falló por estar ocupada y luego se pudo solo con el micrófono, la cámara es la que está en uso.
      return pedido.video || soloAudio || !errores.some((n) => OCUPADO.includes(n)) ? medios : { ...medios, camaraEnUso: true };
    } catch (e) {
      errores.push(nombreDe(e));
    }
  }
  return { stream: null, audio: false, video: false, problema: motivo(errores) };
}

/** Pide solo el micrófono o solo la cámara (para encenderlos con la llamada ya empezada). */
export async function pedirPista(tipo: 'audio' | 'video'): Promise<{ pista: MediaStreamTrack | null; problema: Problema | null }> {
  const dispositivos = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
  if (!dispositivos?.getUserMedia) return { pista: null, problema: 'sin-soporte' };
  try {
    const stream = await dispositivos.getUserMedia(tipo === 'audio' ? { audio: true } : { video: true });
    return { pista: stream.getTracks()[0] ?? null, problema: null };
  } catch (e) {
    return { pista: null, problema: motivo([nombreDe(e)]) };
  }
}

/** Los navegadores de celular no dejan compartir pantalla (unos no tienen la función y otros la tienen pero siempre falla). */
export const puedeCompartir = () =>
  typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia) && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Abre el selector del navegador y devuelve la pista de la pantalla o ventana elegida (null si se canceló o falló). Sin audio del sistema. */
export async function pedirPantalla(): Promise<MediaStreamTrack | null> {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    return stream.getVideoTracks()[0] ?? null;
  } catch {
    return null;
  }
}
