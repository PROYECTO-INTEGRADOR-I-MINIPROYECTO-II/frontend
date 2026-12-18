import type { ReactNode } from 'react';
import type { Integrante } from '../../realtime/tipos';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import PantallaCompartida from './PantallaCompartida';

// Modo presentación (US-14): la pantalla compartida es lo principal y las personas quedan en miniaturas. Para el lector de pantalla, quién
// presenta lo dicen el aviso de arriba y los anuncios de la llamada.
export default function Presentacion({ presentador, puntos, punto, alDetener }: {
  presentador: { nombre: string; mio: boolean; stream: MediaStream | null };
  puntos: Integrante[];
  punto: (i: number) => ReactNode;
  alDetener: () => void;
}) {
  const { mio, nombre, stream } = presentador;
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
          <span className="truncate">{mio ? 'Estás presentando' : `${nombre} está presentando`}</span>
        </p>
        {mio && (
          <button type="button" onClick={detener} className="border-2 border-error px-2 py-1 text-error hover:bg-error hover:text-fondo focus-visible:bg-error focus-visible:text-fondo">
            Dejar de presentar
          </button>
        )}
      </div>
      {mio ? (
        // Tu propia pantalla no se muestra aquí: el navegador captura una pantalla que se contiene a sí misma y, en pantalla completa, se llena de artefactos y brillo verde.
        <div className="grid min-h-24 flex-1 place-items-center rounded-2xl border-2 border-dashed border-texto px-4 text-center font-sans text-sm text-texto-secundario">
          Estás compartiendo tu pantalla y los demás la ven. Aquí no se repite para evitar fallos de imagen.
        </div>
      ) : (
        <PantallaCompartida stream={stream} nombre={nombre} />
      )}
      <ul aria-label="Personas en la llamada" className="flex shrink-0 gap-2 overflow-x-auto">
        {puntos.map((p, i) => (
          <li key={p.uid} className="h-20 w-32 shrink-0 sm:h-24 sm:w-40">
            {punto(i)}
          </li>
        ))}
      </ul>
    </div>
  );
}
