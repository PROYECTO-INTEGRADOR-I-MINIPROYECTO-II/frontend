import { describe, expect, it } from 'vitest';
import { estadoDe, mediosPorUid } from './puntos';
import type { Participante, Par } from './useLlamada';

const par = (uid: string, extra: Partial<Par> = {}): Par => ({ socketId: `s-${uid}`, uid, nombre: uid, foto: null, audio: true, video: true, stream: null, conexion: 'conectada', ...extra });
const part = (uid: string, extra: Partial<Participante> = {}): Participante => ({ socketId: `s-${uid}`, uid, nombre: uid, foto: null, audio: true, video: true, ...extra });

describe('medios por persona (US-09)', () => {
  it('fuera de la llamada se ve quién está dentro, como espectador y sin su video', () => {
    const mapa = mediosPorUid({ fase: 'fuera', pares: [], local: null, presencia: [part('ana'), part('beto', { audio: false, video: false })] }, 'yo');
    expect([...mapa.keys()]).toEqual(['ana', 'beto']);
    expect(mapa.get('ana')).toMatchObject({ espectador: true, video: true, stream: null, mio: false });
    expect(mapa.get('beto')).toMatchObject({ espectador: true, video: false, audio: false });
  });

  it('una persona con dos pestañas en la llamada aparece una vez, con los medios de ambas', () => {
    const mapa = mediosPorUid({ fase: 'fuera', pares: [], local: null, presencia: [part('ana', { socketId: 'a1', video: false }), part('ana', { socketId: 'a2', audio: false })] }, 'yo');
    expect(mapa.size).toBe(1);
    expect(mapa.get('ana')).toMatchObject({ audio: true, video: true });
  });

  it('dentro, cada persona de la llamada aparece con lo suyo, no como espectador, y la propia va marcada', () => {
    const mapa = mediosPorUid({ fase: 'dentro', pares: [par('ana', { audio: false })], local: { stream: null, audio: true, video: false }, presencia: [part('beto')] }, 'yo');
    expect(mapa.get('yo')).toMatchObject({ mio: true, audio: true, video: false, espectador: false });
    expect(mapa.get('ana')).toMatchObject({ mio: false, audio: false, video: true, espectador: false });
    expect(mapa.has('beto')).toBe(false); // dentro mandan las conexiones reales
  });

  it('quien se ensordece se ve así, dentro y fuera de la llamada, y se dice en voz alta (H-07)', () => {
    const dentro = mediosPorUid({ fase: 'dentro', pares: [par('ana', { ensordecido: true })], local: null, presencia: [] }, 'yo');
    expect(dentro.get('ana')).toMatchObject({ ensordecido: true });
    const fuera = mediosPorUid({ fase: 'fuera', pares: [], local: null, presencia: [part('ana', { ensordecido: true })] }, 'yo');
    expect(fuera.get('ana')).toMatchObject({ ensordecido: true });
    expect(estadoDe(dentro.get('ana'))).toContain(', ensordecido');
    expect(estadoDe(mediosPorUid({ fase: 'dentro', pares: [par('beto')], local: null, presencia: [] }, 'yo').get('beto'))).not.toContain('ensordecido');
  });

  it('el estado se dice en voz alta; al espectador se le avisa que debe unirse para ver la cámara', () => {
    const medio = { stream: null, mio: false, conexion: 'conectada' as const, espectador: false };
    expect(estadoDe({ ...medio, audio: false, video: true })).toBe('micrófono apagado, cámara encendida');
    expect(estadoDe({ ...medio, audio: true, video: false, conexion: 'fallida' })).toBe('micrófono encendido, cámara apagada, sin conexión');
    expect(estadoDe({ ...medio, audio: true, video: true, espectador: true })).toBe('micrófono encendido, cámara encendida; únete a la llamada para verla');
    expect(estadoDe(undefined)).toBe('no está en la llamada');
  });
});
