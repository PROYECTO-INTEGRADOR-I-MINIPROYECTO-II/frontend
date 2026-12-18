import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Integrante } from '../../realtime/tipos';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import type { MedioPunto } from '../../llamada/puntos';
import type { Tablero } from './useTablero';

// La foto de la persona o, sin ella, su inicial en un círculo. No se puede seleccionar: es una imagen, no texto.
export function Avatar({ nombre, foto, className = '' }: { nombre: string; foto?: string | null; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 select-none place-items-center overflow-hidden rounded-full border-2 border-texto font-pixel uppercase ${className}`}>
      {foto ? <img src={foto} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : ([...nombre][0] ?? '?')}
    </span>
  );
}

// Menú de una persona (estilo Discord), en línea bajo ella: al abrirlo la fila crece en vez de flotar (y de forzar scroll en la columna). Se abre con Enter o clic, se recorre con las flechas, Esc lo cierra y devuelve el foco.
function Menu({ opciones, alCerrar, clara }: { opciones: { texto: string; alElegir: () => void }[]; alCerrar: () => void; clara: boolean }) {
  const raiz = useRef<HTMLUListElement>(null);
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>('button')?.focus();
    const fuera = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && alCerrar();
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [alCerrar]);

  function alTeclear(e: KeyboardEvent) {
    const items = [...(raiz.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const k = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      alCerrar();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(k + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(k - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') items[0]?.focus();
    else if (e.key === 'End') items[items.length - 1]?.focus();
  }

  return (
    <ul ref={raiz} role="menu" onKeyDown={alTeclear} className="mb-1 ml-12 mr-2 mt-1 border-2 border-texto bg-fondo p-1">
      {opciones.map((o) => (
        <li key={o.texto} role="none">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              o.alElegir();
              alCerrar();
            }}
            className={`block w-full px-2 py-2 text-left ${clara ? 'text-xs' : 'text-[10px] leading-4'} hover:bg-texto hover:text-fondo focus-visible:bg-texto focus-visible:text-fondo`}
          >
            {o.texto}
          </button>
        </li>
      ))}
    </ul>
  );
}

const SIN_LLAMADA = new Map<string, MedioPunto>();

// Columna de integrantes conectados, con quién es anfitrión y quién eres tú. Quien está en la llamada lleva un teléfono verde sobre su foto; Enter sobre
// esa persona abre su menú para anclarla en el tablero (a quien no está en la llamada no hay nada que anclar).
export default function PanelIntegrantes({ integrantes, anfitrionUid, miUid, tablero, clara, entraron, salieron = [], enLlamada = SIN_LLAMADA }: {
  integrantes: Integrante[];
  anfitrionUid: string;
  miUid?: string;
  tablero: Tablero;
  clara: boolean;
  /** Acaban de entrar: destellan. */
  entraron?: Set<string>;
  /** Acaban de salir: se desvanecen. */
  salieron?: { uid: string; nombre: string }[];
  /** Quiénes están en la llamada y con qué medios: llevan un teléfono verde sobre su foto, y se pueden anclar en el tablero. */
  enLlamada?: Map<string, MedioPunto>;
}) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const disparador = useRef<HTMLButtonElement | null>(null);
  const cerrar = () => {
    setAbierto(null);
    disparador.current?.focus(); // el foco vuelve a la persona que abrió el menú
  };
  const fuente = clara ? 'font-sans text-sm' : 'font-pixel text-[11px] leading-5';

  return (
    <ul aria-label="Integrantes conectados" className={`grid content-start gap-1 overflow-y-auto overflow-x-hidden p-3 ${fuente}`}>
      {integrantes.length === 0 && <li className="p-2 text-texto-secundario">Nadie conectado todavía.</li>}
      {integrantes.map((i) => {
        const punto = tablero.indiceDe(i.uid);
        const anclado = tablero.anclas[i.uid] === punto && punto >= 0;
        const roles = [i.uid === anfitrionUid && 'Anfitrión', i.uid === miUid && 'Tú'].filter(Boolean).join(' · ');
        const medio = enLlamada.get(i.uid);
        const enCall = Boolean(medio); // quien está en la llamada tiene su cuadro en el tablero y se puede anclar
        const contenido = (
          <>
            <span className="relative shrink-0">
              <Avatar nombre={i.nombre || i.username} foto={i.foto} className="size-9 text-[11px]" />
              {enCall && (
                <span aria-hidden="true" className="absolute -right-2 -top-2 grid size-[22px] place-items-center rounded-full border-2 border-fondo bg-exito text-fondo">
                  <IconoPixel nombre="colgar" escala={1} />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{i.nombre || i.username}</span>
              {roles && <span className="block text-acento-claro">{roles}</span>}
              {enCall && <span className="sr-only">En la llamada</span>}
            </span>
            {medio?.ensordecido && (
              <>
                <span aria-hidden="true" title="Ensordecido: no escucha a los demás" className="relative grid size-6 shrink-0 place-items-center text-error">
                  <IconoPixel nombre="audifonos" />
                  <span className="absolute inset-x-0 top-1/2 h-0.5 -rotate-45 bg-error" />
                </span>
                <span className="sr-only">Ensordecido</span>
              </>
            )}
            {anclado && (
              <>
                <IconoPixel nombre="ancla" className="shrink-0 text-acento-claro" />
                <span className="sr-only">Anclado en el punto {punto + 1}</span>
              </>
            )}
          </>
        );
        return (
          <li key={i.uid} className={`relative ${entraron?.has(i.uid) ? 'destello-entra' : ''}`}>
            {enCall ? (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={abierto === i.uid}
                onClick={(e) => {
                  disparador.current = e.currentTarget;
                  setAbierto(abierto === i.uid ? null : i.uid);
                }}
                className="flex w-full items-center gap-3 p-2 text-left hover:bg-primario-suave focus-visible:bg-primario-suave"
              >
                {contenido}
              </button>
            ) : (
              <div className="flex w-full items-center gap-3 p-2">{contenido}</div>
            )}
            {enCall && abierto === i.uid && (
              <Menu
                alCerrar={cerrar}
                clara={clara}
                opciones={
                  anclado
                    ? [{ texto: 'Quitar ancla', alElegir: () => tablero.quitar(i.uid) }, ...(punto !== 0 ? [{ texto: 'Anclar en el punto 1', alElegir: () => tablero.anclar(i.uid, 0) }] : [])]
                    : [
                        { texto: `Anclar en el punto ${punto + 1}`, alElegir: () => tablero.anclar(i.uid, punto) },
                        ...(punto !== 0 ? [{ texto: 'Anclar en el punto 1', alElegir: () => tablero.anclar(i.uid, 0) }] : []),
                      ]
                }
              />
            )}
          </li>
        );
      })}
      {salieron.map((s) => (
        <li key={`sale-${s.uid}`} aria-hidden="true" className="desvanece-sale flex items-center gap-3 p-2">
          <Avatar nombre={s.nombre} className="size-9 text-[11px]" />
          <span className="min-w-0 truncate">{s.nombre}</span>
        </li>
      ))}
    </ul>
  );
}
