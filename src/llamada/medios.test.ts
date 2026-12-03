import { afterEach, describe, expect, it, vi } from 'vitest';
import { medidos, parar, pedirMedios, quitarPistas } from './medios';

const pista = (kind: 'audio' | 'video') => ({ kind, readyState: 'live', stop: vi.fn() });
const streamDe = (...tipos: ('audio' | 'video')[]) => {
  const pistas = tipos.map(pista);
  return {
    pistas,
    getTracks: () => pistas,
    getAudioTracks: () => pistas.filter((p) => p.kind === 'audio'),
    getVideoTracks: () => pistas.filter((p) => p.kind === 'video'),
    removeTrack: vi.fn(),
  } as unknown as MediaStream & { pistas: ReturnType<typeof pista>[] };
};
const error = (nombre: string) => new DOMException('x', nombre);
const conGetUserMedia = (g: unknown) => vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: g } });

afterEach(() => vi.unstubAllGlobals());

describe('pedirMedios (US-12)', () => {
  it('con permiso devuelve cámara y micrófono', async () => {
    conGetUserMedia(vi.fn().mockResolvedValue(streamDe('audio', 'video')));
    expect(await pedirMedios()).toMatchObject({ audio: true, video: true, problema: null });
  });

  it('sin cámara entra solo con el micrófono', async () => {
    const g = vi.fn().mockRejectedValueOnce(error('NotFoundError')).mockResolvedValueOnce(streamDe('audio'));
    conGetUserMedia(g);
    expect(await pedirMedios()).toMatchObject({ audio: true, video: false, problema: null });
    expect(g).toHaveBeenLastCalledWith({ audio: true, video: false });
  });

  it('con la cámara bloqueada pero el micrófono permitido también entra con el micrófono', async () => {
    conGetUserMedia(vi.fn().mockRejectedValueOnce(error('NotAllowedError')).mockResolvedValueOnce(streamDe('audio')));
    expect(await pedirMedios()).toMatchObject({ audio: true, video: false, problema: null });
  });

  it('si niega todo, explica que falta el permiso y no deja nada abierto', async () => {
    conGetUserMedia(vi.fn().mockRejectedValue(error('NotAllowedError')));
    expect(await pedirMedios()).toEqual({ stream: null, audio: false, video: false, problema: 'permiso' });
  });

  it('sin dispositivos lo dice distinto a la falta de permiso', async () => {
    conGetUserMedia(vi.fn().mockRejectedValue(error('NotFoundError')));
    expect((await pedirMedios()).problema).toBe('sin-dispositivo');
  });

  it('con la cámara ocupada por otra aplicación entra con el micrófono y avisa que la cámara está en uso', async () => {
    const g = vi.fn().mockRejectedValueOnce(error('NotReadableError')).mockResolvedValueOnce(streamDe('audio'));
    conGetUserMedia(g);
    expect(await pedirMedios()).toMatchObject({ audio: true, video: false, problema: null, camaraEnUso: true });
  });

  it('si todo está ocupado lo dice como «en uso», no como que falte el dispositivo', async () => {
    conGetUserMedia(vi.fn().mockRejectedValue(error('NotReadableError')));
    expect((await pedirMedios()).problema).toBe('en-uso');
  });

  it('el permiso denegado manda sobre «en uso», y reintentar solo con micrófono no repite el aviso de cámara', async () => {
    conGetUserMedia(vi.fn().mockRejectedValueOnce(error('NotReadableError')).mockRejectedValue(error('NotAllowedError')));
    expect((await pedirMedios()).problema).toBe('permiso');
    conGetUserMedia(vi.fn().mockResolvedValue(streamDe('audio')));
    expect(await pedirMedios({ soloAudio: true })).not.toHaveProperty('camaraEnUso');
  });

  it('en un navegador sin soporte no intenta nada', async () => {
    vi.stubGlobal('navigator', {});
    expect((await pedirMedios()).problema).toBe('sin-soporte');
  });
});

describe('utilidades de medios', () => {
  it('parar apaga todas las pistas y quitarPistas solo las de un tipo', () => {
    const s = streamDe('audio', 'video');
    quitarPistas(s, 'video');
    expect(s.pistas[1].stop).toHaveBeenCalled();
    expect(s.pistas[0].stop).not.toHaveBeenCalled();
    parar(s);
    expect(s.pistas[0].stop).toHaveBeenCalled();
    parar(null);
  });

  it('medidos dice qué hay encendido', () => {
    expect(medidos(streamDe('audio'))).toEqual({ audio: true, video: false });
    expect(medidos(null)).toEqual({ audio: false, video: false });
  });
});
