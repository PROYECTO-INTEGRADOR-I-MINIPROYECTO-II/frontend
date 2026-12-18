import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLlamada } from './useLlamada';

vi.mock('../api/rtc', () => ({ servidoresIce: () => Promise.resolve([{ urls: 'stun:prueba' }]) }));

// Socket de mentira: guarda los oyentes y responde por ack a lo que cada prueba define.
type Oyente = (...a: unknown[]) => void;
const oyentes = new Map<string, Set<Oyente>>();
const respuestas = new Map<string, unknown>();
const emitidos: [string, unknown][] = [];
const consultas: unknown[] = []; // rtc:participantes: la consulta de presencia que se hace al montar, aparte de lo que emite la llamada
const socket = {
  connected: true,
  on: (e: string, f: Oyente) => void (oyentes.get(e) ?? oyentes.set(e, new Set()).get(e)!).add(f),
  off: (e: string, f: Oyente) => void oyentes.get(e)?.delete(f),
  emit: (e: string, p: unknown) => void emitidos.push([e, p]),
  timeout: () => ({
    emit: (e: string, p: unknown, cb: (err: Error | null, res?: unknown) => void) => {
      if (e === 'rtc:participantes') consultas.push(p);
      else emitidos.push([e, p]);
      cb(null, respuestas.get(e));
    },
  }),
};
const desdeElServidor = (evento: string, datos: unknown) => act(async () => void oyentes.get(evento)?.forEach((f) => f(datos)));
const enviados = (evento: string) => emitidos.filter(([e]) => e === evento).map(([, p]) => p as Record<string, unknown>);

// RTCPeerConnection de mentira: registra lo que se le hace.
interface Transceptor {
  kind: string;
  direction: string;
  sender: { track: unknown; replaceTrack: ReturnType<typeof vi.fn> };
  receiver: { track: { kind: string } };
}
class ConexionFalsa {
  static todas: ConexionFalsa[] = [];
  pistas: unknown[] = [];
  transceptores: Transceptor[] = [];
  localDescription: RTCSessionDescriptionInit | null = null;
  remoteDescription: RTCSessionDescriptionInit | null = null;
  candidatos: unknown[] = [];
  cerrada = false;
  onicecandidate: unknown = null;
  ontrack: unknown = null;
  onconnectionstatechange: unknown = null;
  connectionState = 'new';
  constructor(public config: unknown) {
    ConexionFalsa.todas.push(this);
  }
  private nuevo(kind: string, track: unknown, direction = 'sendrecv') {
    const sender = { track, replaceTrack: vi.fn(async (p: unknown) => void (sender.track = p)) };
    this.transceptores.push({ kind, direction, sender, receiver: { track: { kind } } });
  }
  addTrack(p: { kind: string }) {
    this.pistas.push(p);
    this.nuevo(p.kind, p);
  }
  addTransceiver(tipo: string, init: { direction: string }) {
    this.nuevo(tipo, null);
    this.transceptores.at(-1)!.direction = init.direction;
  }
  getTransceivers = () => this.transceptores;
  createOffer = async () => ({ type: 'offer', sdp: 'oferta' });
  createAnswer = async () => ({ type: 'answer', sdp: 'respuesta' });
  setLocalDescription = async (d: RTCSessionDescriptionInit) => void (this.localDescription = d);
  // Como el navegador: al aplicar una oferta aparecen, solo para recibir, los transceptores que no había creado `addTrack`.
  setRemoteDescription = async (d: RTCSessionDescriptionInit) => {
    this.remoteDescription = d;
    if (d.type === 'offer') for (const kind of ['audio', 'video']) if (!this.transceptores.some((t) => t.kind === kind)) this.nuevo(kind, null, 'recvonly');
  };
  addIceCandidate = async (c: unknown) => void this.candidatos.push(c);
  close() {
    this.cerrada = true;
  }
}

type PistaFalsa = { kind: 'audio' | 'video'; readyState: string; enabled: boolean; stop: ReturnType<typeof vi.fn> };
// MediaStream de mentira con la parte que usa el hook.
class FlujoFalso {
  pistas: PistaFalsa[];
  constructor(pistas: PistaFalsa[] = []) {
    this.pistas = [...pistas];
  }
  getTracks = () => this.pistas;
  getAudioTracks = () => this.pistas.filter((p) => p.kind === 'audio');
  getVideoTracks = () => this.pistas.filter((p) => p.kind === 'video');
  addTrack = (p: PistaFalsa) => void this.pistas.push(p);
}

const pista = (kind: 'audio' | 'video'): PistaFalsa => {
  const p: PistaFalsa = { kind, readyState: 'live', enabled: true, stop: vi.fn() };
  p.stop.mockImplementation(() => void (p.readyState = 'ended'));
  return p;
};
const streamDe = (...tipos: ('audio' | 'video')[]) => new FlujoFalso(tipos.map(pista)) as unknown as MediaStream & FlujoFalso;
const ana = { socketId: 'A', uid: 'ua', nombre: 'Ana', foto: null, audio: true, video: true };
const beto = { socketId: 'B', uid: 'ub', nombre: 'Beto', foto: null, audio: false, video: true };

const montar = (extra: { conectado?: boolean; activa?: boolean } = {}) =>
  renderHook((p: { conectado: boolean; activa: boolean }) => useLlamada({ salaId: 'S1', obtenerSocket: () => socket as never, ...p }), { initialProps: { conectado: true, activa: true, ...extra } });
const entrar = async (r: ReturnType<typeof montar>, stream: MediaStream | null) => {
  await act(async () => void (await r.result.current.entrar(stream)));
  await act(async () => undefined); // deja terminar las ofertas
};

beforeEach(() => {
  oyentes.clear();
  respuestas.clear();
  emitidos.length = 0;
  consultas.length = 0;
  ConexionFalsa.todas.length = 0;
  socket.connected = true;
  vi.stubGlobal('RTCPeerConnection', ConexionFalsa);
  vi.stubGlobal('MediaStream', FlujoFalso);
});

describe('useLlamada (TS-03, US-12)', () => {
  it('al entrar avisa con sus medios y ofrece a quienes ya estaban', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, streamDe('audio', 'video'));
    expect(enviados('rtc:unirse')).toEqual([{ salaId: 'S1', audio: true, video: true }]);
    expect(enviados('rtc:senal')).toEqual([{ salaId: 'S1', para: 'A', descripcion: { type: 'offer', sdp: 'oferta' } }]);
    expect(ConexionFalsa.todas).toHaveLength(1);
    expect(ConexionFalsa.todas[0].pistas).toHaveLength(2);
    expect(r.result.current.fase).toBe('dentro');
    expect(r.result.current.pares).toMatchObject([{ socketId: 'A', nombre: 'Ana', conexion: 'conectando' }]);
    expect(r.result.current.anuncio).toBe('Entraste a la llamada con 1 persona.');
  });

  it('sin cámara ni micrófono entra solo a ver y escuchar: ofrece para recibir', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, null);
    expect(enviados('rtc:unirse')).toEqual([{ salaId: 'S1', audio: false, video: false }]);
    // Sin pistas propias deja reservados el emisor de audio y el de video: así se pueden encender más tarde sin renegociar.
    expect(ConexionFalsa.todas[0].transceptores.map((t) => [t.kind, t.direction, t.sender.track])).toEqual([
      ['audio', 'sendrecv', null],
      ['video', 'sendrecv', null],
    ]);
    expect(r.result.current.fase).toBe('dentro');
  });

  it('quien llega después le ofrece: se contesta y los candidatos que llegaron antes se aplican', async () => {
    respuestas.set('rtc:unirse', { pares: [] });
    const r = montar();
    await entrar(r, streamDe('audio'));
    await desdeElServidor('rtc:par-nuevo', { salaId: 'S1', ...beto });
    expect(r.result.current.anuncio).toBe('Beto se unió a la llamada.');
    await desdeElServidor('rtc:senal', { salaId: 'S1', de: 'B', candidato: { candidate: 'c1' } });
    await desdeElServidor('rtc:senal', { salaId: 'S1', de: 'B', descripcion: { type: 'offer', sdp: 'x' } });
    const pc = ConexionFalsa.todas[0];
    expect(pc.remoteDescription).toEqual({ type: 'offer', sdp: 'x' });
    expect(pc.candidatos).toEqual([{ candidate: 'c1' }]);
    expect(enviados('rtc:senal')).toEqual([{ salaId: 'S1', para: 'B', descripcion: { type: 'answer', sdp: 'respuesta' } }]);
    await desdeElServidor('rtc:senal', { salaId: 'S1', de: 'B', candidato: { candidate: 'c2' } });
    expect(pc.candidatos).toHaveLength(2);
  });

  it('manda sus candidatos ICE al par correcto', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, null);
    const pc = ConexionFalsa.todas[0];
    act(() => (pc.onicecandidate as (e: unknown) => void)({ candidate: { toJSON: () => ({ candidate: 'mio' }) } }));
    expect(enviados('rtc:senal')).toContainEqual({ salaId: 'S1', para: 'A', candidato: { candidate: 'mio' } });
  });

  it('cuando alguien sale cierra su conexión y lo quita', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, null);
    await desdeElServidor('rtc:par-salio', { salaId: 'S1', socketId: 'A', nombre: 'Ana' });
    expect(ConexionFalsa.todas[0].cerrada).toBe(true);
    expect(r.result.current.pares).toEqual([]);
    expect(r.result.current.anuncio).toBe('Ana salió de la llamada.');
  });

  it('refleja y anuncia los cambios de micrófono y cámara de los demás', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, null);
    await desdeElServidor('rtc:medios', { salaId: 'S1', socketId: 'A', uid: 'ua', audio: false, video: true });
    expect(r.result.current.pares[0]).toMatchObject({ audio: false, video: true });
    expect(r.result.current.anuncio).toBe('Ana apagó el micrófono.');
  });

  it('junta el audio y el video de cada persona en un mismo flujo, llegue como llegue', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, null);
    const audio = pista('audio');
    const video = pista('video');
    act(() => (ConexionFalsa.todas[0].ontrack as (e: unknown) => void)({ streams: [], track: audio }));
    const primero = r.result.current.pares[0].stream;
    act(() => (ConexionFalsa.todas[0].ontrack as (e: unknown) => void)({ streams: [], track: video }));
    expect(r.result.current.pares[0].stream).toBe(primero);
    expect((primero as unknown as FlujoFalso).pistas).toEqual([audio, video]);
  });

  it('al salir avisa, cierra las conexiones y apaga la cámara y el micrófono', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    const stream = streamDe('audio', 'video');
    await entrar(r, stream);
    act(() => r.result.current.salir());
    expect(enviados('rtc:salir')).toEqual([{ salaId: 'S1' }]);
    expect(ConexionFalsa.todas[0].cerrada).toBe(true);
    for (const p of stream.pistas) expect(p.stop).toHaveBeenCalled();
    expect(r.result.current).toMatchObject({ fase: 'fuera', pares: [], local: null });
    // Ya no atiende señales de la llamada.
    expect([...(oyentes.get('rtc:senal') ?? [])]).toHaveLength(0);
  });

  it('si el servidor rechaza la entrada, explica el motivo y suelta la cámara', async () => {
    respuestas.set('rtc:unirse', { error: { code: 'FORBIDDEN', message: 'Primero únete a la sala.' } });
    const r = montar();
    const stream = streamDe('audio');
    await entrar(r, stream);
    expect(r.result.current).toMatchObject({ fase: 'fuera', error: 'Primero únete a la sala.' });
    expect(stream.pistas[0].stop).toHaveBeenCalled();
  });

  it('sin conexión con la sala no entra y no deja la cámara encendida', async () => {
    socket.connected = false;
    const r = montar();
    const stream = streamDe('audio');
    await entrar(r, stream);
    expect(r.result.current).toMatchObject({ fase: 'fuera', error: 'Sin conexión con la sala. Espera a que se restablezca.' });
    expect(stream.pistas[0].stop).toHaveBeenCalled();
    expect(emitidos).toEqual([]);
  });

  it('al perder la conexión con la sala cierra las conexiones y, al volver, reentra con los mismos medios', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, streamDe('audio'));
    r.rerender({ conectado: false, activa: true });
    expect(ConexionFalsa.todas[0].cerrada).toBe(true);
    expect(r.result.current.pares).toEqual([]);
    expect(r.result.current.fase).toBe('dentro');
    r.rerender({ conectado: true, activa: true });
    await act(async () => undefined);
    expect(enviados('rtc:unirse')).toEqual([
      { salaId: 'S1', audio: true, video: false },
      { salaId: 'S1', audio: true, video: false },
    ]);
    expect(ConexionFalsa.todas).toHaveLength(2);
    expect(r.result.current.pares).toMatchObject([{ socketId: 'A' }]);
  });

  it('si la sala deja de estar disponible (p. ej. la eliminan) se apaga todo', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    const stream = streamDe('audio', 'video');
    await entrar(r, stream);
    r.rerender({ conectado: true, activa: false });
    expect(r.result.current.fase).toBe('fuera');
    expect(ConexionFalsa.todas[0].cerrada).toBe(true);
    for (const p of stream.pistas) expect(p.stop).toHaveBeenCalled();
  });

  it('ensordecer es solo una preferencia local: no avisa a nadie y se alterna', () => {
    const r = montar();
    expect(r.result.current.ensordecido).toBe(false);
    act(() => r.result.current.alternarEnsordecer());
    expect(r.result.current.ensordecido).toBe(true);
    expect(r.result.current.anuncio).toBe('Ensordeciste la llamada: ya no escuchas a los demás.');
    act(() => r.result.current.alternarEnsordecer());
    expect(r.result.current.anuncio).toBe('Volviste a escuchar a los demás.');
    expect(emitidos).toEqual([]);
  });
});

describe('controles de la llamada (adelanta US-13)', () => {
  const emisor = (tipo: string) => ConexionFalsa.todas[0].transceptores.find((t) => t.kind === tipo)!.sender;
  const medios = () => enviados('rtc:medios');

  it('silenciar el micrófono lo deja en la conexión pero apagado, y lo avisa a los demás', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    const stream = streamDe('audio', 'video');
    await entrar(r, stream);
    await act(async () => r.result.current.alternarMicrofono());
    expect(stream.pistas[0].enabled).toBe(false);
    expect(medios()).toEqual([{ salaId: 'S1', audio: false, video: true }]);
    expect(r.result.current.local).toMatchObject({ audio: false, video: true });
    expect(r.result.current.anuncio).toBe('Silenciaste tu micrófono.');
    await act(async () => r.result.current.alternarMicrofono());
    expect(stream.pistas[0].enabled).toBe(true);
    expect(medios().at(-1)).toEqual({ salaId: 'S1', audio: true, video: true });
    expect(r.result.current.anuncio).toBe('Activaste tu micrófono.');
  });

  it('ensordecerse dentro de la llamada lo avisa a los demás (H-07) y volver a escuchar lo quita', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, streamDe('audio', 'video'));
    act(() => r.result.current.alternarEnsordecer());
    expect(medios().at(-1)).toEqual({ salaId: 'S1', audio: true, video: true, ensordecido: true });
    expect(r.result.current.local).toMatchObject({ ensordecido: true });
    act(() => r.result.current.alternarEnsordecer());
    expect(medios().at(-1)).toEqual({ salaId: 'S1', audio: true, video: true });
  });

  it('muestra cuando otra persona se ensordece y lo anuncia', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, streamDe('audio', 'video'));
    await desdeElServidor('rtc:medios', { salaId: 'S1', socketId: 'A', uid: 'ua', audio: true, video: true, ensordecido: true });
    expect(r.result.current.pares[0]).toMatchObject({ ensordecido: true });
    expect(r.result.current.anuncio).toBe('Ana se ensordeció: no escucha a los demás.');
    await desdeElServidor('rtc:medios', { salaId: 'S1', socketId: 'A', uid: 'ua', audio: true, video: true });
    expect(r.result.current.pares[0]).toMatchObject({ ensordecido: false });
    expect(r.result.current.anuncio).toBe('Ana volvió a escuchar a los demás.');
  });

  it('apagar la cámara la suelta de verdad (se apaga la luz) y deja de enviar video', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    const stream = streamDe('audio', 'video');
    const camara = stream.pistas[1];
    await entrar(r, stream);
    await act(async () => r.result.current.alternarCamara());
    expect(camara.stop).toHaveBeenCalled();
    expect(emisor('video').replaceTrack).toHaveBeenCalledWith(null);
    expect(medios()).toEqual([{ salaId: 'S1', audio: true, video: false }]);
    expect(r.result.current.local?.video).toBe(false);
    expect(r.result.current.anuncio).toBe('Apagaste tu cámara.');
  });

  it('puede encender la cámara que no se tenía al entrar, sin renegociar', async () => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const nueva = pista('video');
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [nueva] }) } });
    const r = montar();
    await entrar(r, streamDe('audio'));
    await act(async () => r.result.current.alternarCamara());
    expect(emisor('video').replaceTrack).toHaveBeenCalledWith(nueva);
    expect(medios()).toEqual([{ salaId: 'S1', audio: true, video: true }]);
    expect(r.result.current.local?.video).toBe(true);
    expect(r.result.current.anuncio).toBe('Encendiste tu cámara.');
    expect(enviados('rtc:senal')).toHaveLength(1); // solo la oferta inicial: no hubo renegociación
  });

  it('también puede activar un micrófono que no se tenía (entró solo a ver y escuchar)', async () => {
    respuestas.set('rtc:unirse', { pares: [] });
    const nueva = pista('audio');
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [nueva] }) } });
    const r = montar();
    await entrar(r, null);
    await act(async () => r.result.current.alternarMicrofono());
    expect(medios()).toEqual([{ salaId: 'S1', audio: true, video: false }]);
    expect(r.result.current.local).toMatchObject({ audio: true, video: false });
  });

  it('si no hay permiso para la cámara lo explica y no cambia nada', async () => {
    respuestas.set('rtc:unirse', { pares: [] });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')) } });
    const r = montar();
    await entrar(r, null);
    await act(async () => r.result.current.alternarCamara());
    expect(r.result.current.error).toContain('No tenemos permiso para usar la cámara');
    expect(medios()).toEqual([]);
    expect(r.result.current.local?.video).toBe(false);
    expect(r.result.current.ocupado).toBeNull();
  });

  it('si la cámara está en uso por otra aplicación lo explica', async () => {
    respuestas.set('rtc:unirse', { pares: [] });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('x', 'NotReadableError')) } });
    const r = montar();
    await entrar(r, null);
    await act(async () => r.result.current.alternarCamara());
    expect(r.result.current.error).toBe('Tu cámara está en uso por otra aplicación u otro navegador. Ciérralo y vuelve a intentarlo.');
  });

  it('fuera de la llamada los controles no hacen nada', async () => {
    const r = montar();
    await act(async () => r.result.current.alternarMicrofono());
    await act(async () => r.result.current.alternarCamara());
    expect(emitidos).toEqual([]);
  });
});

describe('la llamada vista desde la sala sin haberse unido', () => {
  const ana = { socketId: 'sa', uid: 'ua', nombre: 'Ana', foto: null, audio: true, video: true };

  it('al llegar pregunta quién está en la llamada y lo muestra sin que se haya entrado', async () => {
    respuestas.set('rtc:participantes', { participantes: [ana] });
    const r = montar();
    expect(consultas).toEqual([{ salaId: 'S1' }]);
    expect(r.result.current.presencia).toEqual([ana]);
    expect(r.result.current.fase).toBe('fuera');
  });

  it('se actualiza con cada rtc:presencia de su sala y ignora la de otras', async () => {
    const r = montar();
    expect(r.result.current.presencia).toEqual([]);
    await desdeElServidor('rtc:presencia', { salaId: 'S1', participantes: [ana, { ...ana, uid: 'ub', socketId: 'sb', video: false }] });
    expect(r.result.current.presencia.map((p) => p.uid)).toEqual(['ua', 'ub']);
    await desdeElServidor('rtc:presencia', { salaId: 'OTRA', participantes: [] });
    expect(r.result.current.presencia).toHaveLength(2);
    await desdeElServidor('rtc:presencia', { salaId: 'S1', participantes: [] });
    expect(r.result.current.presencia).toEqual([]);
  });

  it('sin conexión con la sala no hay presencia y al volver se pregunta otra vez', async () => {
    respuestas.set('rtc:participantes', { participantes: [ana] });
    const r = montar();
    expect(r.result.current.presencia).toHaveLength(1);
    r.rerender({ conectado: false, activa: true });
    expect(r.result.current.presencia).toEqual([]);
    r.rerender({ conectado: true, activa: true });
    expect(consultas).toHaveLength(2);
    expect(r.result.current.presencia).toHaveLength(1);
  });

  it('si el servidor aún no la tiene en la sala reintenta la consulta', async () => {
    vi.useFakeTimers();
    try {
      respuestas.set('rtc:participantes', { error: { code: 'FORBIDDEN', message: 'Primero únete a la sala.' } });
      const r = montar();
      expect(consultas).toHaveLength(1);
      respuestas.set('rtc:participantes', { participantes: [ana] });
      await act(async () => void vi.advanceTimersByTime(900));
      expect(consultas).toHaveLength(2);
      expect(r.result.current.presencia).toEqual([ana]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('compartir pantalla (US-14)', () => {
  const emisor = () => ConexionFalsa.todas[0].transceptores.find((t) => t.kind === 'video')!.sender;
  const pantallaFalsa = () => Object.assign(pista('video'), { onended: null as null | (() => void) });
  const conPantalla = (resultado: unknown) => {
    const getDisplayMedia = resultado instanceof DOMException ? vi.fn().mockRejectedValue(resultado) : vi.fn().mockResolvedValue({ getVideoTracks: () => [resultado] });
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', mediaDevices: { getDisplayMedia } });
    return getDisplayMedia;
  };
  const dentro = async (stream: MediaStream | null) => {
    respuestas.set('rtc:unirse', { pares: [ana] });
    const r = montar();
    await entrar(r, stream);
    return r;
  };

  it('la pantalla reemplaza a la cámara sin renegociar y se avisa a los demás', async () => {
    const pantalla = pantallaFalsa();
    conPantalla(pantalla);
    const stream = streamDe('audio', 'video');
    const r = await dentro(stream);
    await act(async () => void (await r.result.current.alternarPantalla()));
    expect(emisor().replaceTrack).toHaveBeenLastCalledWith(pantalla);
    expect(enviados('rtc:medios').at(-1)).toEqual({ salaId: 'S1', audio: true, video: false, pantalla: true });
    expect(enviados('rtc:senal')).toHaveLength(1);
    expect(stream.pistas[1].stop).not.toHaveBeenCalled();
    expect(r.result.current.local).toMatchObject({ pantalla: true });
    expect(r.result.current.anuncio).toBe('Estás presentando.');
  });

  it('al detenerla desde la aplicación o desde el navegador vuelve la cámara', async () => {
    for (const desdeElNavegador of [false, true]) {
      ConexionFalsa.todas.length = 0;
      emitidos.length = 0;
      const pantalla = pantallaFalsa();
      conPantalla(pantalla);
      const stream = streamDe('audio', 'video');
      const camara = stream.pistas[1];
      const r = await dentro(stream);
      await act(async () => void (await r.result.current.alternarPantalla()));
      await act(async () => void (desdeElNavegador ? pantalla.onended!() : await r.result.current.alternarPantalla()));
      expect(emisor().replaceTrack).toHaveBeenLastCalledWith(camara);
      expect(pantalla.stop).toHaveBeenCalled();
      expect(enviados('rtc:medios').at(-1)).toEqual({ salaId: 'S1', audio: true, video: true });
      expect(r.result.current.aviso).toBe('Dejaste de presentar. Volvió tu cámara.');
      r.unmount();
    }
  });

  it('quien entra después recibe la pantalla y no la cámara', async () => {
    const pantalla = pantallaFalsa();
    conPantalla(pantalla);
    const r = await dentro(null);
    await act(async () => void (await r.result.current.alternarPantalla()));
    await desdeElServidor('rtc:par-nuevo', { salaId: 'S1', ...beto });
    await desdeElServidor('rtc:senal', { salaId: 'S1', de: 'B', descripcion: { type: 'offer', sdp: 'x' } });
    expect(ConexionFalsa.todas[1].transceptores.map((t) => t.sender.track)).toEqual([null, pantalla]);
  });

  it('quien contesta sin cámara usa el emisor de la oferta: lo que comparta después sí llega', async () => {
    const pantalla = pantallaFalsa();
    conPantalla(pantalla);
    respuestas.set('rtc:unirse', { pares: [] });
    const r = montar();
    await entrar(r, streamDe('audio'));
    await desdeElServidor('rtc:par-nuevo', { salaId: 'S1', ...beto });
    await desdeElServidor('rtc:senal', { salaId: 'S1', de: 'B', descripcion: { type: 'offer', sdp: 'x' } });
    const { transceptores } = ConexionFalsa.todas[0];
    expect(transceptores.map((t) => [t.kind, t.direction])).toEqual([['audio', 'sendrecv'], ['video', 'sendrecv']]);
    await act(async () => void (await r.result.current.alternarPantalla()));
    expect(transceptores[1].sender.track).toBe(pantalla);
  });

  it('muestra quién presenta y lo anuncia al empezar y al terminar', async () => {
    const r = await dentro(null);
    await desdeElServidor('rtc:medios', { salaId: 'S1', socketId: 'A', uid: 'ua', audio: true, video: false, pantalla: true });
    expect(r.result.current.pares[0].pantalla).toBe(true);
    expect(r.result.current.anuncio).toBe('Ana empezó a presentar.');
    await desdeElServidor('rtc:medios', { salaId: 'S1', socketId: 'A', uid: 'ua', audio: true, video: true });
    expect(r.result.current.pares[0].pantalla).toBe(false);
    expect(r.result.current.anuncio).toBe('Ana dejó de presentar.');
  });

  it('si se cancela o falla el selector lo explica y no cambia nada', async () => {
    conPantalla(new DOMException('x', 'NotAllowedError'));
    const r = await dentro(streamDe('audio', 'video'));
    await act(async () => void (await r.result.current.alternarPantalla()));
    expect(r.result.current.error).toContain('No pudimos compartir tu pantalla');
    expect(enviados('rtc:medios')).toEqual([]);
    expect(r.result.current.ocupado).toBeNull();
  });

  it('en el celular explica que no se puede, sin abrir el selector', async () => {
    const getDisplayMedia = conPantalla(pantallaFalsa());
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 14)', mediaDevices: { getDisplayMedia } });
    const r = await dentro(null);
    await act(async () => void (await r.result.current.alternarPantalla()));
    expect(getDisplayMedia).not.toHaveBeenCalled();
    expect(r.result.current.aviso).toContain('no permite compartir pantalla');
  });

  it('al salir de la llamada deja de capturar la pantalla', async () => {
    const pantalla = pantallaFalsa();
    conPantalla(pantalla);
    const r = await dentro(streamDe('audio'));
    await act(async () => void (await r.result.current.alternarPantalla()));
    act(() => r.result.current.salir());
    expect(pantalla.stop).toHaveBeenCalled();
    expect(r.result.current.local).toBeNull();
  });
});
