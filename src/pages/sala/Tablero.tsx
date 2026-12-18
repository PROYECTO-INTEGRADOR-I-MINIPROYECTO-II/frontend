import { useEffect, type KeyboardEvent } from 'react';
import type { Integrante } from '../../realtime/tipos';
import { estadoDe, presentacionesDe, type MedioPunto } from '../../llamada/puntos';
import type { Llamada } from '../../llamada/useLlamada';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import { columnasDe, type Flecha } from './anclas';
import { manejarAtajo } from './atajos';
import BarraLlamada from './BarraLlamada';
import IndicadorMedios from './IndicadorMedios';
import Presentacion from './Presentacion';
import { Avatar } from './PanelIntegrantes';
import type { Tablero as EstadoTablero } from './useTablero';
import VideoPar from './VideoPar';

const FLECHAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

// Un punto del tablero: la persona que lo ocupa, con su video si está en la llamada y la cámara encendida (si no, su avatar) y el estado de su
// micrófono y su cámara. Se llega con Tab; Enter (o clic) ancla o quita el ancla, y las flechas la mueven de punto.
function Punto({ i, persona, anfitrionUid, anclada, grande = false, miniatura = false, t, medio }: { i: number; persona: Integrante; anfitrionUid: string; anclada: boolean; grande?: boolean; miniatura?: boolean; t: EstadoTablero; medio?: MedioPunto }) {
  const nombre = persona.nombre || persona.username;
  const conVideo = Boolean(medio?.stream && medio.video);
  function alTeclear(e: KeyboardEvent) {
    if (!FLECHAS.includes(e.key)) return;
    e.preventDefault();
    t.mover(i, e.key as Flecha);
  }
  return (
    <button
      type="button"
      id={`punto-${i}`}
      onClick={() => (anclada ? t.quitar(persona.uid) : t.anclar(persona.uid, i))}
      onKeyDown={alTeclear}
      aria-pressed={anclada}
      aria-describedby="ayuda-puntos"
      aria-label={`Punto ${i + 1}: ${nombre}${persona.uid === anfitrionUid ? ', anfitrión' : ''}${anclada ? ', anclado' : ''}${medio?.mio ? ', eres tú' : ''}, ${estadoDe(medio)}`}
      className="relative grid size-full min-h-16 place-items-center overflow-hidden rounded-2xl border-2 border-texto bg-fondo hover:bg-primario-suave focus-visible:bg-primario-suave"
    >
      {medio?.stream && <VideoPar stream={medio.stream} visible={conVideo} espejo={medio.mio} />}
      {!conVideo && miniatura && medio?.pantalla && <IconoPixel nombre="presentar" className="-mt-2 text-exito" />}
      {!conVideo && !(miniatura && medio?.pantalla) && (
        <span className="grid place-items-center gap-2">
          <Avatar nombre={nombre} foto={persona.foto} className={grande ? 'size-20 text-xl' : 'size-12 text-sm max-sm:-mt-3 max-sm:size-9 max-sm:text-xs'} />
          {/* Quien aún no está en la llamada no ve el video: en su lugar, un icono avisa de que esa persona comparte cámara. */}
          {medio?.espectador && medio.video && <IconoPixel nombre="camara" escala={grande ? 5 : 4} className="text-exito" />}
          {medio?.pantalla && <IconoPixel nombre="presentar" escala={grande ? 5 : 2} className="text-exito" />}
        </span>
      )}
      {medio && <IndicadorMedios audio={medio.audio} video={medio.video} ensordecido={medio.ensordecido} className="absolute left-2 top-2" />}
      <span className={`absolute bottom-2 flex ${miniatura ? 'left-1 right-1' : 'left-3 right-3'}`}>
        <span className="flex min-w-0 items-center gap-2 bg-fondo/75 px-2">
          <span className="truncate" title={nombre}>{nombre}</span>
          {persona.uid === anfitrionUid && !miniatura && <span className="shrink-0 text-acento-claro max-sm:hidden">Anfitrión</span>}
          {medio?.conexion === 'conectando' && <span className="shrink-0 font-sans text-xs text-texto-secundario">Conectando…</span>}
          {medio?.conexion === 'fallida' && <span className="shrink-0 font-sans text-xs text-error">Sin conexión</span>}
        </span>
      </span>
      {anclada && <IconoPixel nombre="ancla" className="absolute right-2 top-2 text-acento-claro" />}
    </button>
  );
}

// Llamada de la sala, solo para ti: aquí están las personas que están en la llamada, también para quien aún no se ha unido (que ve un icono de cámara donde
// alguien la comparte, en vez de su video). Las demás personas de la sala se ven en “Integrantes”. El diseño (Cuadrícula, Orador
// o Presentación) se elige en la cabecera y con las anclas fijas a las personas en sus puntos.
// Cada punto muestra el video de su persona si está en la llamada (US-12). Cuando alguien comparte pantalla (US-14), esta pasa a ser lo principal.
export default function Tablero({ t, anfitrionUid, clara, compacto, llamada, medios, alUnirse }: { t: EstadoTablero; anfitrionUid: string; clara: boolean; compacto: boolean; llamada: Llamada; medios: Map<string, MedioPunto>; alUnirse: () => void }) {
  const fuente = clara ? 'font-sans text-sm' : 'font-pixel text-[11px] leading-5';
  const { puntos, diseno, anclas } = t;
  const n = puntos.length;

  // Tras mover con las flechas, el foco sigue a la persona a su nuevo punto.
  useEffect(() => {
    if (t.foco === null) return;
    document.getElementById(`punto-${t.foco}`)?.focus();
    t.limpiarFoco();
  }, [t, t.foco]);

  const punto = (i: number, grande = false, miniatura = false) => <Punto i={i} persona={puntos[i]} anfitrionUid={anfitrionUid} anclada={anclas[puntos[i].uid] === i} grande={grande} miniatura={miniatura} t={t} medio={medios.get(puntos[i].uid)} />;

  const miUid = [...medios].find(([, m]) => m.mio)?.[0];
  const presentaciones = presentacionesDe(llamada, miUid);
  const presentador = presentaciones.length > 0;
  // Quien no se unió no recibe video: se le dice quién presenta y cómo verlo.
  const presentaFuera = llamada.fase === 'fuera' ? llamada.presencia.find((p) => p.pantalla) : undefined;

  return (
    <section aria-label="Tablero de la sala" onKeyDown={(e) => manejarAtajo(e, llamada)} className={`flex min-h-0 min-w-0 flex-1 flex-col ${compacto ? 'p-2' : 'p-3'} ${fuente}`}>
      {presentaFuera && (
        <p className="mb-2 flex items-center justify-center gap-2 rounded-lg border-2 border-texto px-2 py-1 text-center">
          <IconoPixel nombre="presentar" className="shrink-0" />
          <span>{presentaFuera.nombre} está presentando. Únete a la llamada para verlo.</span>
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {presentador && <Presentacion presentaciones={presentaciones} puntos={puntos} punto={(i) => punto(i, false, true)} alDetener={() => void llamada.alternarPantalla()} />}
        {!presentador && n === 0 && (
          <p className="grid size-full place-items-center px-4 text-center font-sans text-sm text-texto-secundario">
            {llamada.fase === 'entrando' ? 'Entrando a la llamada…' : 'Nadie está en la llamada todavía. Únete para empezar; el chat sigue disponible.'}
          </p>
        )}
        {!presentador && n > 0 && diseno === 'cuadricula' && (
          <ul className="grid min-h-full auto-rows-[minmax(9rem,1fr)] gap-3" style={{ gridTemplateColumns: `repeat(${columnasDe(n)}, minmax(0, 1fr))` }}>
            {puntos.map((p, i) => <li key={p.uid} className="min-h-0">{punto(i)}</li>)}
          </ul>
        )}

        {!presentador && n > 0 && diseno === 'orador' && (
          <ul className="flex size-full flex-col gap-3">
            <li className="min-h-0 flex-[3]">{punto(0, true)}</li>
            {n > 1 && (
              <li className="min-h-0 flex-1">
                <ul className="flex size-full gap-3 overflow-x-auto">
                  {puntos.slice(1).map((p, k) => <li key={p.uid} className="min-w-36 flex-1">{punto(k + 1)}</li>)}
                </ul>
              </li>
            )}
          </ul>
        )}

        {!presentador && n > 0 && diseno === 'presentacion' && (
          <div className="flex size-full flex-col gap-3 lg:flex-row">
            {/* Pendiente (otro sprint): ver la presentación en pantalla completa con un botón (Fullscreen API). Es especialmente útil en el teléfono. */}
            <div className="grid min-h-0 flex-1 place-items-center border-2 border-dashed border-texto p-4 text-center font-sans text-sm text-texto-secundario">
              Nadie está presentando. Cuando alguien comparta su pantalla se verá aquí.
            </div>
            <ul className="flex shrink-0 gap-3 overflow-auto lg:w-44 lg:flex-col">
              {puntos.map((p, i) => <li key={p.uid} className="h-24 w-36 shrink-0 lg:h-28 lg:w-auto">{punto(i)}</li>)}
            </ul>
          </div>
        )}
      </div>

      <BarraLlamada llamada={llamada} alUnirse={alUnirse} compacto={compacto} />

      <p id="ayuda-puntos" hidden={n === 0} className={compacto ? 'sr-only' : 'mt-3 text-center font-sans text-xs leading-4 text-texto-secundario max-sm:sr-only'}>
        Enter ancla o quita el ancla del recuadro; las flechas lo mueven. Este diseño es solo tuyo.
      </p>
      <p role="status" aria-live="polite" className="sr-only">{t.anuncio}</p>
    </section>
  );
}
