import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Sala } from '../../api/salas';
import Boton from '../../utils/ui/Boton';
import BotonDosPasos from '../../utils/ui/BotonDosPasos';
import EtiquetaTecla from '../../utils/retro/EtiquetaTecla';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import TextoBrillo from '../../utils/retro/TextoBrillo';

const FECHA = new Intl.DateTimeFormat('es', { dateStyle: 'medium' });

const BOTON = 'grid size-10 shrink-0 place-items-center border-2 border-texto';
const BOTON_SECUNDARIO = `${BOTON} bg-fondo text-texto hover:bg-texto hover:text-fondo focus-visible:bg-texto focus-visible:text-fondo`;
const BOTON_PRIMARIO = `${BOTON} bg-texto text-fondo hover:bg-fondo hover:text-texto focus-visible:bg-fondo focus-visible:text-texto`;

// Una sala propia. Plegada muestra lo esencial: su número de acceso rápido (la tecla que entra a ella, en morado), el nombre, su ID
// (clicable: se copia) y dos botones, ampliar y entrar. Desplegada añade lo demás: descripción, fecha de creación, editar y eliminar.
export default function TarjetaSala({ sala, numero, alCopiar, alEditar, alEliminar, eliminando }: {
  sala: Sala;
  numero?: number;
  alCopiar: (sala: Sala) => void;
  alEditar: (sala: Sala) => void;
  alEliminar: (sala: Sala) => void;
  eliminando?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const idDetalle = useId();
  return (
    <li className="border-2 border-texto bg-fondo">
      <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        {/* Hueco fijo: con o sin atajo los nombres quedan alineados. Sin número (a partir de la décima) se llega con Tab. */}
        <span className="w-14 shrink-0 pointer-coarse:hidden"><EtiquetaTecla tecla={numero ? String(numero) : 'TAB'} /></span>
        <div className="min-w-0 flex-1 text-center">
          <h2 className="break-words font-pixel text-sm leading-6 sm:text-base sm:leading-7">
            <TextoBrillo texto={sala.nombre} />
          </h2>
          <p className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 text-xs text-texto-secundario">
            ID:
            <button
              type="button"
              onClick={() => alCopiar(sala)}
              title="Copiar el ID"
              aria-label={`Copiar el ID de la sala ${sala.nombre}: ${sala.id}`}
              className="break-all text-center underline underline-offset-4 hover:text-acento-claro focus-visible:text-acento-claro"
            >
              {sala.id}
            </button>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setAbierta((a) => !a)}
            aria-expanded={abierta}
            aria-controls={idDetalle}
            aria-label={`${abierta ? 'Ocultar' : 'Mostrar'} los detalles de la sala ${sala.nombre}`}
            className={BOTON_SECUNDARIO}
          >
            <IconoPixel nombre={abierta ? 'flechaArriba' : 'flechaAbajo'} />
          </button>
          <Link to={`/salas/${encodeURIComponent(sala.id)}`} aria-label={`Entrar a la sala ${sala.nombre}`} aria-keyshortcuts={numero ? String(numero) : undefined} className={BOTON_PRIMARIO}>
            <IconoPixel nombre="flechaDerecha" />
          </Link>
        </div>
      </div>

      {/* Detalle plegable: crece en vertical; plegado queda inerte (sin foco ni lectura de pantalla). */}
      <div id={idDetalle} inert={!abierta} className={`grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="grid gap-3 border-t border-borde px-3 py-4 text-sm sm:px-4">
            {sala.descripcion && <p className="break-words text-texto-secundario">{sala.descripcion}</p>}
            <p className="text-xs text-texto-secundario">Creada el {FECHA.format(new Date(sala.creado))}</p>
            {/* Solo se listan salas propias: quien ve esto es el anfitrión (US-07). */}
            <div className="flex flex-wrap items-center gap-3">
              <Boton className="!px-4 !py-2" aria-label={`Editar la sala ${sala.nombre}`} onClick={() => alEditar(sala)}>Editar</Boton>
              <BotonDosPasos
                texto="Eliminar sala"
                armado="Clic de nuevo para eliminar"
                ayuda="Se borrará el chat y saldrán quienes estén dentro. Esc cancela."
                nombre={`Eliminar la sala ${sala.nombre}`}
                ocupado={eliminando}
                textoOcupado="Eliminando…"
                alConfirmar={() => alEliminar(sala)}
              />
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
