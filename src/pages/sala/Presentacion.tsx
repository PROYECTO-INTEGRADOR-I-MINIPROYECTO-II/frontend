import { useState, type ReactNode } from 'react';
import type { Presentacion as Pantalla } from '../../llamada/puntos';
import type { Integrante } from '../../realtime/tipos';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import PantallaCompartida from './PantallaCompartida';
import VideoPar from './VideoPar';

// Cuadro de otra pantalla compartida, en la franja de abajo: al pulsarlo pasa a ser la que se mira en grande. La propia no se repite (ver abajo).
function Miniatura({ p, enFoco, alElegir }: { p: Pantalla; enFoco: boolean; alElegir: () => void }) {
  return (
    <button
      type="button"
      onClick={alElegir}
      aria-pressed={enFoco}
      aria-label={`${p.mio ? 'Tu pantalla' : `Pantalla de ${p.nombre}`}${enFoco ? ', en primer plano' : ', pulsa para verla en grande'}`}
      className={`relative grid size-full place-items-center overflow-hidden rounded-2xl border-2 bg-black hover:bg-primario-suave focus-visible:bg-primario-suave ${enFoco ? 'border-acento-claro' : 'border-texto'}`}
    >
      {p.stream && !p.mio ? <VideoPar stream={p.stream} visible ajuste="contain" /> : <IconoPixel nombre="presentar" className="text-exito" />}
      <span className="absolute bottom-1 left-1 right-1 flex">
        <span className="flex min-w-0 items-center gap-1 bg-fondo/75 px-1 font-sans text-xs">
          <IconoPixel nombre="presentar" escala={1} className="shrink-0" />
          <span className="truncate" title={p.mio ? 'Tu pantalla' : p.nombre}>{p.mio ? 'Tu pantalla' : p.nombre}</span>
        </span>
      </span>
    </button>
  );
}

// Modo presentación (US-14): una pantalla compartida es lo principal y las personas quedan en miniaturas. Si hay varias, las demás pantallas van primero
// en la franja (la de abajo en el celular) y al pulsar una pasa al primer plano. Para el lector de pantalla, quién presenta lo dicen el aviso de arriba y los
// anuncios de la llamada.
export default function Presentacion({ presentaciones, puntos, punto, alDetener }: {
  /** Todas las pantallas compartidas, en el orden de `presentacionesDe`; nunca vacía. */
  presentaciones: Pantalla[];
  puntos: Integrante[];
  punto: (i: number) => ReactNode;
  alDetener: () => void;
}) {
  const [elegida, setElegida] = useState<string | null>(null);
  // Si la elegida dejó de presentar, vuelve la primera (la más reciente de los demás).
  const enFoco = presentaciones.find((p) => p.uid === elegida) ?? presentaciones[0];
  const propia = presentaciones.find((p) => p.mio);
  const otras = presentaciones.filter((p) => p.uid !== enFoco.uid);
  function detener() {
    alDetener();
    // El botón desaparece con el aviso: el foco pasa al control de compartir en vez de perderse.
    window.setTimeout(() => document.getElementById('boton-pantalla-llamada')?.focus(), 0);
  }
  return (
    <div className="flex size-full flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border-2 border-texto px-2 py-1">
        <p className="flex min-w-0 items-center gap-2">
          <IconoPixel nombre="presentar" className="shrink-0" />
          <span className="truncate">{enFoco.mio ? 'Estás presentando' : `${enFoco.nombre} está presentando`}</span>
          {presentaciones.length > 1 && <span className="shrink-0 font-sans text-xs text-texto-secundario">· {presentaciones.length} pantallas</span>}
        </p>
        {propia && (
          <button type="button" onClick={detener} className="border-2 border-error px-2 py-1 text-error hover:bg-error hover:text-fondo focus-visible:bg-error focus-visible:text-fondo">
            Dejar de presentar
          </button>
        )}
      </div>
      {enFoco.mio ? (
        // Tu propia pantalla no se muestra aquí: el navegador captura una pantalla que se contiene a sí misma y, en pantalla completa, se llena de artefactos y brillo verde.
        <div className="grid min-h-24 flex-1 place-items-center rounded-2xl border-2 border-dashed border-texto px-4 text-center font-sans text-sm text-texto-secundario">
          Estás compartiendo tu pantalla y los demás la ven. Aquí no se repite para evitar fallos de imagen.
        </div>
      ) : (
        // `key`: al cambiar de pantalla el zoom y el movimiento empiezan de cero.
        <PantallaCompartida key={enFoco.uid} stream={enFoco.stream} nombre={enFoco.nombre} />
      )}
      <ul aria-label="Otras pantallas y personas en la llamada" className="flex shrink-0 gap-2 overflow-x-auto">
        {otras.map((p) => (
          <li key={`pantalla-${p.uid}`} className="h-20 w-32 shrink-0 sm:h-24 sm:w-40">
            <Miniatura p={p} enFoco={false} alElegir={() => setElegida(p.uid)} />
          </li>
        ))}
        {puntos.map((p, i) => (
          <li key={p.uid} className="h-20 w-32 shrink-0 sm:h-24 sm:w-40">
            {punto(i)}
          </li>
        ))}
      </ul>
    </div>
  );
}
