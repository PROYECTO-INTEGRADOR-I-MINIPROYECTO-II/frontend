import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { servidoresIce } from '../api/rtc';
import { medidos, parar, pedirPista, type Problema } from './medios';

// Llamada de la sala (US-12, US-09): malla P2P con WebRTC. El servidor de tiempo real solo señaliza (rtc:*, ver el README del backend);
// el audio y el video van directo entre las personas. Quien entra crea las ofertas hacia quienes ya estaban, así nunca se cruzan dos ofertas.
// Cada conexión reserva desde el inicio un emisor de audio y uno de video (aunque aún no haya pista): así se puede encender el micrófono o la cámara
// más tarde con `replaceTrack`, sin renegociar. Los controles (silenciar, cámara, ensordecer) adelantan US-13.

export type FaseLlamada = 'fuera' | 'entrando' | 'dentro';
export type Conexion = 'conectando' | 'conectada' | 'fallida';

/** Otra persona en la llamada. `audio` y `video` son lo que ella dice tener encendido. */
export interface Par {
  socketId: string;
  uid: string;
  nombre: string;
  foto: string | null;
  audio: boolean;
  video: boolean;
  stream: MediaStream | null;
  conexion: Conexion;
}
export interface Local {
  stream: MediaStream | null;
  audio: boolean;
  video: boolean;
}

type Tipo = 'audio' | 'video';
type ParNuevo = Omit<Par, 'stream' | 'conexion'>;
/** Alguien que está en la llamada, visto desde la sala (aunque tú no estés dentro): quién es y qué tiene encendido. */
export type Participante = ParNuevo;
type Respuesta<T> = T & { error?: { code: string; message: string } };
interface Enlace {
  pc: RTCPeerConnection;
  /** Ya tiene la descripción remota: desde ahí se pueden aplicar los candidatos ICE. */
  listo: boolean;
}

const ICE_POR_DEFECTO: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
const SIN_RESPUESTA = 'El servidor tardó demasiado en responder. Intenta de nuevo.';
const SIN_CONEXION = 'Sin conexión con la sala. Espera a que se restablezca.';
const QUE = { audio: 'el micrófono', video: 'la cámara' } as const;

const descripcion = (d: RTCSessionDescription | null): RTCSessionDescriptionInit | undefined => (d ? { type: d.type, sdp: d.sdp } : undefined);
const falla = (tipo: Tipo, problema: Problema | null) =>
  problema === 'permiso'
    ? `No tenemos permiso para usar ${QUE[tipo]}. Habilítalo con el candado junto a la dirección de la página y vuelve a intentarlo.`
    : problema === 'sin-soporte'
      ? `Tu navegador no permite usar ${QUE[tipo]} aquí.`
      : problema === 'en-uso'
        ? `${tipo === 'audio' ? 'Tu micrófono' : 'Tu cámara'} está en uso por otra aplicación u otro navegador. Ciérralo y vuelve a intentarlo.`
        : `No encontramos ${tipo === 'audio' ? 'un micrófono' : 'una cámara'}. Conéctalo y vuelve a intentarlo.`;

export function useLlamada({ salaId, obtenerSocket, conectado, activa }: { salaId: string; obtenerSocket: () => Socket | null; conectado: boolean; activa: boolean }) {
  const [fase, setFase] = useState<FaseLlamada>('fuera');
  const [pares, setPares] = useState<Par[]>([]);
  const [local, setLocal] = useState<Local | null>(null);
  const [error, setError] = useState('');
  const [anuncio, setAnuncio] = useState('');
  const [ensordecido, setEnsordecido] = useState(false);
  /** Mientras se pide un dispositivo (encender micrófono o cámara) el control correspondiente espera. */
  const [ocupado, setOcupado] = useState<Tipo | null>(null);
  /** Quién está en la llamada ahora mismo, según el servidor, también cuando no se ha entrado a ella. */
  const [presencia, setPresencia] = useState<Participante[]>([]);

  const enlaces = useRef(new Map<string, Enlace>());
  const pendientes = useRef(new Map<string, RTCIceCandidateInit[]>());
  /** Un solo MediaStream por persona, al que se van sumando sus pistas (así el audio y el video no se pisan). */
  const flujos = useRef(new Map<string, MediaStream>());
  const ice = useRef<RTCIceServer[]>(ICE_POR_DEFECTO);
  const stream = useRef<MediaStream | null>(null);
  const faseRef = useRef<FaseLlamada>('fuera');
  const paresRef = useRef<Par[]>([]);
  const baja = useRef<(() => void) | null>(null);
  const turno = useRef(0);
  const sinConexion = useRef(false);

  const cambiarFase = (f: FaseLlamada) => {
    faseRef.current = f;
    setFase(f);
  };
  const ponerPares = (cambio: (p: Par[]) => Par[]) => {
    paresRef.current = cambio(paresRef.current);
    setPares(paresRef.current);
  };
  const actualizar = (socketId: string, cambios: Partial<Par>) => ponerPares((ps) => ps.map((p) => (p.socketId === socketId ? { ...p, ...cambios } : p)));
  const estadoLocal = () => medidos(stream.current);
  const refrescarLocal = () => setLocal({ stream: stream.current, ...estadoLocal() });

  const cerrarEnlace = (id: string) => {
    const e = enlaces.current.get(id);
    if (!e) return;
    e.pc.onicecandidate = null;
    e.pc.ontrack = null;
    e.pc.onconnectionstatechange = null;
    e.pc.close();
    enlaces.current.delete(id);
    flujos.current.delete(id);
  };
  const cerrarEnlaces = () => {
    for (const id of [...enlaces.current.keys()]) cerrarEnlace(id);
    pendientes.current.clear();
  };

  const senal = (para: string, datos: object) => void obtenerSocket()?.emit('rtc:senal', { salaId, para, ...datos });

  /** La pista propia que se envía de ese tipo, si la hay. */
  const saliente = (tipo: string) => stream.current?.getTracks().find((p) => p.kind === tipo) ?? null;

  // Quien ofrece reserva aquí sus emisores. Quien contesta no puede hacerlo antes de la oferta: los que crea `addTransceiver` no se asocian a
  // ella, y la cámara o el micrófono que se encendieran después saldrían por un emisor que nadie negoció (usa `responderCon`).
  const crearEnlace = (id: string, ofrece: boolean): Enlace => {
    const pc = new RTCPeerConnection({ iceServers: ice.current });
    const enlace: Enlace = { pc, listo: false };
    enlaces.current.set(id, enlace);
    for (const tipo of ofrece ? (['audio', 'video'] as const) : []) {
      const pista = saliente(tipo);
      if (pista && stream.current) pc.addTrack(pista, stream.current);
      else pc.addTransceiver(tipo, { direction: 'sendrecv' }); // sin pista por ahora: queda listo para enviar cuando se encienda
    }
    pc.onicecandidate = (e) => {
      if (e.candidate) senal(id, { candidato: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      let flujo = flujos.current.get(id);
      if (!flujo) {
        flujo = new MediaStream();
        flujos.current.set(id, flujo);
      }
      if (!flujo.getTracks().includes(e.track)) flujo.addTrack(e.track);
      actualizar(id, { stream: flujo });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') actualizar(id, { conexion: 'conectada' });
      else if (pc.connectionState === 'failed') actualizar(id, { conexion: 'fallida' });
    };
    return enlace;
  };

  /** Deja los emisores que trae la oferta enviando en los dos sentidos, con lo que haya ahora. */
  const responderCon = async (pc: RTCPeerConnection) => {
    for (const t of pc.getTransceivers()) {
      t.direction = 'sendrecv';
      const pista = saliente(t.receiver.track.kind);
      if (pista) await t.sender.replaceTrack(pista);
    }
  };

  const aplicarPendientes = async (id: string, enlace: Enlace) => {
    enlace.listo = true;
    const candidatos = pendientes.current.get(id) ?? [];
    pendientes.current.delete(id);
    for (const c of candidatos) await enlace.pc.addIceCandidate(c).catch(() => undefined);
  };

  const ofrecer = async (id: string) => {
    const enlace = crearEnlace(id, true);
    try {
      await enlace.pc.setLocalDescription(await enlace.pc.createOffer());
      senal(id, { descripcion: descripcion(enlace.pc.localDescription) });
    } catch {
      actualizar(id, { conexion: 'fallida' });
    }
  };

  const alSenal = async ({ salaId: sala, de, descripcion: d, candidato }: { salaId: string; de: string; descripcion?: RTCSessionDescriptionInit; candidato?: RTCIceCandidateInit }) => {
    if (sala !== salaId || faseRef.current === 'fuera') return;
    try {
      if (d?.type === 'offer') {
        cerrarEnlace(de);
        const enlace = crearEnlace(de, false);
        await enlace.pc.setRemoteDescription(d);
        await responderCon(enlace.pc);
        await aplicarPendientes(de, enlace);
        await enlace.pc.setLocalDescription(await enlace.pc.createAnswer());
        senal(de, { descripcion: descripcion(enlace.pc.localDescription) });
      } else if (d) {
        const enlace = enlaces.current.get(de);
        if (!enlace) return;
        await enlace.pc.setRemoteDescription(d);
        await aplicarPendientes(de, enlace);
      } else if (candidato) {
        const enlace = enlaces.current.get(de);
        if (enlace?.listo) await enlace.pc.addIceCandidate(candidato).catch(() => undefined);
        else pendientes.current.set(de, [...(pendientes.current.get(de) ?? []), candidato]);
      }
    } catch {
      actualizar(de, { conexion: 'fallida' });
    }
  };

  const suscribir = (s: Socket) => {
    const nuevo = (p: ParNuevo & { salaId: string }) => {
      if (p.salaId !== salaId || faseRef.current === 'fuera') return;
      const { salaId: _s, ...par } = p;
      ponerPares((ps) => [...ps.filter((x) => x.socketId !== par.socketId), { ...par, stream: null, conexion: 'conectando' }]);
      setAnuncio(`${par.nombre} se unió a la llamada.`);
    };
    const salio = (p: { salaId: string; socketId: string; nombre?: string }) => {
      if (p.salaId !== salaId) return;
      const par = paresRef.current.find((x) => x.socketId === p.socketId);
      cerrarEnlace(p.socketId);
      pendientes.current.delete(p.socketId);
      ponerPares((ps) => ps.filter((x) => x.socketId !== p.socketId));
      if (par) setAnuncio(`${par.nombre} salió de la llamada.`);
    };
    const medios = (p: { salaId: string; socketId: string; audio: boolean; video: boolean }) => {
      if (p.salaId !== salaId) return;
      const par = paresRef.current.find((x) => x.socketId === p.socketId);
      if (!par) return;
      actualizar(p.socketId, { audio: p.audio, video: p.video });
      if (par.audio !== p.audio) setAnuncio(`${par.nombre} ${p.audio ? 'activó' : 'apagó'} el micrófono.`);
      else if (par.video !== p.video) setAnuncio(`${par.nombre} ${p.video ? 'encendió' : 'apagó'} la cámara.`);
    };
    s.on('rtc:par-nuevo', nuevo);
    s.on('rtc:par-salio', salio);
    s.on('rtc:medios', medios);
    s.on('rtc:senal', alSenal);
    return () => {
      s.off('rtc:par-nuevo', nuevo);
      s.off('rtc:par-salio', salio);
      s.off('rtc:medios', medios);
      s.off('rtc:senal', alSenal);
    };
  };

  // Avisa al servidor que se está en la llamada con estos medios y ofrece a quienes ya estaban. Rechaza con el motivo si falla.
  const unirse = (s: Socket) =>
    new Promise<Par[]>((resolver, rechazar) => {
      s.timeout(8000).emit('rtc:unirse', { salaId, ...estadoLocal() }, (err: Error | null, res?: Respuesta<{ pares: ParNuevo[] }>) => {
        if (err) return rechazar(new Error(SIN_RESPUESTA));
        if (res?.error || !res?.pares) return rechazar(new Error(res?.error?.message ?? 'No pudimos entrar a la llamada.'));
        const lista: Par[] = res.pares.map((p) => ({ ...p, stream: null, conexion: 'conectando' }));
        ponerPares(() => lista);
        for (const p of lista) void ofrecer(p.socketId);
        resolver(lista);
      });
    });

  /** Deja todo como antes de entrar: cierra las conexiones, apaga la cámara y el micrófono y quita los oyentes. */
  const liberar = () => {
    turno.current++;
    baja.current?.();
    baja.current = null;
    cerrarEnlaces();
    parar(stream.current);
    stream.current = null;
    sinConexion.current = false;
    paresRef.current = [];
    setPares([]);
    setLocal(null);
    setOcupado(null);
    setEnsordecido(false);
    cambiarFase('fuera');
  };
  const liberarRef = useRef(liberar);
  liberarRef.current = liberar;

  /** Entra a la llamada con lo que se capturó en el diálogo previo (puede ser nada: entra solo a ver y oír). */
  const entrar = async (stream_: MediaStream | null) => {
    const s = obtenerSocket();
    if (!s?.connected) {
      parar(stream_);
      setError(SIN_CONEXION);
      return;
    }
    liberar();
    const mio = turno.current;
    stream.current = stream_;
    refrescarLocal();
    setError('');
    cambiarFase('entrando');
    baja.current = suscribir(s);
    ice.current = await servidoresIce().catch(() => ICE_POR_DEFECTO);
    if (turno.current !== mio) return;
    try {
      const lista = await unirse(s);
      if (turno.current !== mio) return;
      cambiarFase('dentro');
      setAnuncio(lista.length === 0 ? 'Entraste a la llamada. Aún no hay nadie más.' : `Entraste a la llamada con ${lista.length} ${lista.length === 1 ? 'persona' : 'personas'}.`);
    } catch (e) {
      if (turno.current !== mio) return;
      liberar();
      setError(e instanceof Error ? e.message : 'No pudimos entrar a la llamada.');
    }
  };

  /** Sale solo de la llamada: sigue en la sala y en el chat. */
  const salir = () => {
    if (faseRef.current === 'fuera') return;
    obtenerSocket()?.emit('rtc:salir', { salaId });
    liberar();
    setAnuncio('Saliste de la llamada.');
  };

  // Dice a los demás cómo quedaron el micrófono y la cámara, y lo refleja aquí.
  const publicarMedios = () => {
    refrescarLocal();
    obtenerSocket()?.emit('rtc:medios', { salaId, ...estadoLocal() });
  };
  // Pone (o quita, con null) la pista de ese tipo en todas las conexiones, sin renegociar.
  const reemplazar = (tipo: Tipo, pista: MediaStreamTrack | null) => {
    for (const { pc } of enlaces.current.values()) {
      const emisor = pc.getTransceivers().find((t) => t.receiver.track.kind === tipo)?.sender;
      void emisor?.replaceTrack(pista).catch(() => undefined);
    }
  };
  const reconstruir = (pistas: MediaStreamTrack[]) => {
    stream.current = pistas.length ? new MediaStream(pistas) : null;
  };

  /** Silencia o reactiva el micrófono sin salir de la llamada. Si no había micrófono al entrar, intenta encenderlo. */
  const alternarMicrofono = async () => {
    if (faseRef.current !== 'dentro' || ocupado) return;
    const pista = stream.current?.getAudioTracks().find((p) => p.readyState === 'live');
    if (pista) {
      pista.enabled = !pista.enabled;
      setAnuncio(pista.enabled ? 'Activaste tu micrófono.' : 'Silenciaste tu micrófono.');
      return publicarMedios();
    }
    setOcupado('audio');
    const mio = turno.current;
    const { pista: nueva, problema } = await pedirPista('audio');
    if (turno.current !== mio) return nueva?.stop();
    setOcupado(null);
    if (!nueva) return setError(falla('audio', problema));
    setError('');
    reconstruir([...(stream.current?.getTracks() ?? []), nueva]);
    reemplazar('audio', nueva);
    setAnuncio('Activaste tu micrófono.');
    publicarMedios();
  };

  /** Apaga (suelta) o enciende la cámara sin salir de la llamada. Apagada, la luz de la cámara se apaga de verdad. */
  const alternarCamara = async () => {
    if (faseRef.current !== 'dentro' || ocupado) return;
    const pista = stream.current?.getVideoTracks().find((p) => p.readyState === 'live');
    if (pista) {
      pista.stop();
      reconstruir((stream.current?.getTracks() ?? []).filter((p) => p !== pista));
      reemplazar('video', null);
      setAnuncio('Apagaste tu cámara.');
      return publicarMedios();
    }
    setOcupado('video');
    const mio = turno.current;
    const { pista: nueva, problema } = await pedirPista('video');
    if (turno.current !== mio) return nueva?.stop();
    setOcupado(null);
    if (!nueva) return setError(falla('video', problema));
    setError('');
    reconstruir([...(stream.current?.getTracks() ?? []), nueva]);
    reemplazar('video', nueva);
    setAnuncio('Encendiste tu cámara.');
    publicarMedios();
  };

  /** Ensordecer: dejar de oír a los demás. Es solo para uno mismo; no se avisa a nadie. */
  const alternarEnsordecer = () => {
    setAnuncio(ensordecido ? 'Volviste a escuchar a los demás.' : 'Ensordeciste la llamada: ya no escuchas a los demás.');
    setEnsordecido(!ensordecido);
  };

  // Sin conexión con la sala se cierran las conexiones (el servidor ya nos sacó de la llamada); al volver se reentra con lo mismo.
  useEffect(() => {
    if (faseRef.current !== 'dentro') return;
    if (!conectado) {
      sinConexion.current = true;
      cerrarEnlaces();
      ponerPares(() => []);
      return;
    }
    if (!sinConexion.current) return;
    sinConexion.current = false;
    const s = obtenerSocket();
    const mio = turno.current;
    if (!s) return;
    unirse(s).catch((e: unknown) => {
      if (turno.current !== mio) return;
      liberarRef.current();
      setError(e instanceof Error ? e.message : 'No pudimos volver a la llamada.');
    });
    // Solo reacciona a la conexión de la sala.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conectado]);

  // La llamada se ve desde la sala aunque no se haya entrado: el servidor avisa a toda la sala quién está dentro y con qué medios (rtc:presencia).
  // Al llegar o reconectar se pregunta el estado actual; si el servidor aún no nos tiene en la sala se reintenta un par de veces.
  useEffect(() => {
    const s = obtenerSocket();
    if (!activa || !conectado || !s) {
      setPresencia([]);
      return;
    }
    let vigente = true;
    let intentos = 0;
    let reintento: ReturnType<typeof setTimeout> | undefined;
    const alPresencia = (p: { salaId: string; participantes: Participante[] }) => {
      if (p.salaId === salaId) setPresencia(p.participantes);
    };
    s.on('rtc:presencia', alPresencia);
    const preguntar = () =>
      s.timeout(8000).emit('rtc:participantes', { salaId }, (err: Error | null, res?: Respuesta<{ participantes: Participante[] }>) => {
        if (!vigente || err) return;
        if (res?.participantes) setPresencia(res.participantes);
        else if (res?.error?.code === 'FORBIDDEN' && ++intentos < 4) reintento = setTimeout(preguntar, 800);
      });
    preguntar();
    return () => {
      vigente = false;
      clearTimeout(reintento);
      s.off('rtc:presencia', alPresencia);
    };
    // El socket es el mismo mientras dure la sala: solo cuentan la sala y la conexión.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salaId, activa, conectado]);

  // Si la sala deja de estar disponible (eliminada, error) o cambia, se apaga todo; lo mismo al desmontar.
  useEffect(() => {
    if (!activa) liberarRef.current();
  }, [activa]);
  useEffect(() => () => liberarRef.current(), [salaId]);

  return { fase, pares, local, presencia, error, anuncio, ensordecido, ocupado, alternarEnsordecer, alternarMicrofono, alternarCamara, entrar, salir };
}

export type Llamada = ReturnType<typeof useLlamada>;
