import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IconoPixel } from '../../utils/retro/PixelIcon';

// El video de la presentación (US-14), sin recortar ni reflejar. Se acerca con la rueda (hacia donde está el puntero), se mueve arrastrando con
// el botón central y se puede poner a pantalla completa; con el teclado: + y − acercan, las flechas mueven y 0 restablece. Cada persona mira a
// su manera: nada de esto se envía a las demás.
const MAXIMO = 5;
const PASO = 1.25;
const SALTO = 60; // px por cada flecha
const ENTERA = { s: 1, x: 0, y: 0 };
type Vista = typeof ENTERA;

/** Mantiene el acercamiento en su rango y no deja que, al mover, se vea nada fuera de la imagen. */
const ajustar = ({ s, x, y }: Vista, ancho: number, alto: number): Vista => {
  const escala = Math.min(MAXIMO, Math.max(1, s));
  if (escala === 1) return ENTERA;
  return { s: escala, x: Math.min(0, Math.max(ancho * (1 - escala), x)), y: Math.min(0, Math.max(alto * (1 - escala), y)) };
};

export default function PantallaCompartida({ stream, nombre }: { stream: MediaStream | null; nombre: string }) {
  const marco = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const [lista, setLista] = useState(false);
  const [vista, setVista] = useState(ENTERA);
  const [completa, setCompleta] = useState(false);
  // Los iPhone no dejan poner a pantalla completa un recuadro cualquiera: ahí no se ofrece el botón.
  const sePuedeAmpliar = Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (v.srcObject !== stream) {
      setLista(false);
      setVista(ENTERA);
      v.srcObject = stream;
    }
    if (!stream) return;
    const reproducir = () => void v.play()?.catch(() => undefined);
    stream.addEventListener?.('addtrack', reproducir);
    return () => stream.removeEventListener?.('addtrack', reproducir);
  }, [stream]);

  /** Acerca o aleja dejando quieto el punto (px, py) del recuadro; sin punto, el centro. */
  const acercar = (factor: number, px?: number, py?: number) => {
    const { width, height } = marco.current!.getBoundingClientRect();
    const cx = px ?? width / 2;
    const cy = py ?? height / 2;
    setVista((v) => {
      const s = Math.min(MAXIMO, Math.max(1, v.s * factor));
      const k = s / v.s;
      return ajustar({ s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }, width, height);
    });
  };
  const mover = (dx: number, dy: number) => {
    const { width, height } = marco.current!.getBoundingClientRect();
    setVista((v) => ajustar({ s: v.s, x: v.x + dx, y: v.y + dy }, width, height));
  };

  // La rueda se escucha a mano: React la registra pasiva y no dejaría evitar que además se desplace la página.
  useEffect(() => {
    const el = marco.current!;
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const caja = el.getBoundingClientRect();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; // Firefox puede dar líneas en vez de píxeles
      acercar(Math.exp(-delta * 0.002), e.clientX - caja.left, e.clientY - caja.top);
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, []);

  // Al entrar o salir de pantalla completa cambia el tamaño del recuadro: se vuelve a ver entera. Esc sale (lo hace el navegador).
  useEffect(() => {
    const alCambiar = () => {
      setCompleta(document.fullscreenElement === marco.current);
      setVista(ENTERA);
    };
    document.addEventListener('fullscreenchange', alCambiar);
    return () => document.removeEventListener('fullscreenchange', alCambiar);
  }, []);

  const alternarCompleta = () => {
    const hecho = completa ? document.exitFullscreen() : marco.current!.requestFullscreen();
    void hecho?.catch(() => undefined);
  };

  function alTeclear(e: KeyboardEvent) {
    const acciones: Record<string, () => void> = {
      '+': () => acercar(PASO),
      '=': () => acercar(PASO),
      '-': () => acercar(1 / PASO),
      '0': () => setVista(ENTERA),
      ArrowLeft: () => mover(SALTO, 0),
      ArrowRight: () => mover(-SALTO, 0),
      ArrowUp: () => mover(0, SALTO),
      ArrowDown: () => mover(0, -SALTO),
    };
    const accion = acciones[e.key];
    if (!accion || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    accion();
  }

  // Se mueve con el botón central o, ya acercado, arrastrando con el botón principal o el dedo (así también en el celular).
  function alPulsar(e: PointerEvent) {
    const arrastraConPrincipal = e.button === 0 && vista.s > 1 && !(e.target as HTMLElement).closest('button');
    if (e.button !== 1 && !arrastraConPrincipal) return;
    e.preventDefault();
    arrastre.current = { x: e.clientX, y: e.clientY };
    marco.current!.setPointerCapture?.(e.pointerId);
  }
  function alMover(e: PointerEvent) {
    const desde = arrastre.current;
    if (!desde) return;
    arrastre.current = { x: e.clientX, y: e.clientY };
    mover(e.clientX - desde.x, e.clientY - desde.y);
  }
  const soltar = () => void (arrastre.current = null);

  // Con el audio ya sonando el elemento se da por cargado sin imagen: solo cuenta cuando el video tiene tamaño.
  const comprobar = () => setLista((l) => l || Boolean(ref.current?.videoWidth));
  const boton = 'border-2 border-texto bg-fondo/85 text-texto hover:bg-texto hover:text-fondo focus-visible:bg-texto focus-visible:text-fondo';

  return (
    <div
      ref={marco}
      role="group"
      tabIndex={0}
      aria-label="Pantalla compartida. Más y menos para acercar, flechas para moverte, cero para verla entera."
      onKeyDown={alTeclear}
      onPointerDown={alPulsar}
      onPointerMove={alMover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onMouseDown={(e) => e.button === 1 && e.preventDefault()}
      onAuxClick={(e) => e.preventDefault()}
      style={vista.s > 1 ? { touchAction: 'none' } : undefined}
      className={`group relative min-h-24 flex-1 overflow-hidden rounded-2xl border-2 border-texto bg-black [&:fullscreen]:rounded-none [&:fullscreen]:border-0 ${vista.s > 1 ? 'cursor-move' : ''}`}
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        onLoadedData={comprobar}
        onResize={comprobar}
        onPlaying={comprobar}
        className="absolute inset-0 size-full origin-top-left object-contain"
        style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.s})` }}
      />
      {!lista && (
        <p role="status" className="absolute inset-0 grid place-items-center px-4 text-center font-sans text-sm text-zinc-400">
          Cargando la pantalla{nombre ? ` de ${nombre}` : ''}…
        </p>
      )}
      {lista && (
        // Acercar y alejar con botones: sirven con el dedo y para quien no tiene rueda (se probó con quien no encontró cómo hacer zoom).
        <div role="group" aria-label="Zoom de la pantalla compartida" className="absolute bottom-2 left-2 flex gap-1">
          <button type="button" onClick={() => acercar(1 / PASO)} disabled={vista.s <= 1} aria-label="Alejar" title="Alejar (−)" className={`grid size-9 place-items-center font-pixel text-sm disabled:opacity-40 ${boton}`}>−</button>
          <button type="button" onClick={() => acercar(PASO)} disabled={vista.s >= MAXIMO} aria-label="Acercar" title="Acercar (+)" className={`grid size-9 place-items-center font-pixel text-sm disabled:opacity-40 ${boton}`}>+</button>
        </div>
      )}
      {vista.s > 1 && (
        <button type="button" onClick={() => setVista(ENTERA)} title="Ver la pantalla entera" className={`absolute bottom-2 right-2 px-2 py-1 font-sans text-xs ${boton}`}>
          {Math.round(vista.s * 100)} % · Arrastra para mover · Restablecer
        </button>
      )}
      {sePuedeAmpliar && (
        // Aparece al pasar el puntero o al llegar con el teclado; donde no hay puntero (pantallas táctiles) se ve siempre.
        <button
          type="button"
          onClick={alternarCompleta}
          aria-label={completa ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
          title={completa ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'}
          className={`absolute right-2 top-2 grid size-9 place-items-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 ${boton}`}
        >
          <IconoPixel nombre={completa ? 'reducir' : 'ampliar'} />
        </button>
      )}
    </div>
  );
}
