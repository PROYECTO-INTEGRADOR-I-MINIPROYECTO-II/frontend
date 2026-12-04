import { useEffect } from 'react';
import type { Llamada } from '../../llamada/useLlamada';
import { IconoPixel, type NombreIcono } from '../../utils/retro/PixelIcon';
import Boton from '../../utils/ui/Boton';
import Mensaje from '../../utils/ui/Mensaje';

// Botón cuadrado con solo un icono; su nombre accesible (y el texto al apuntarlo) lo da `etiqueta`, que cambia según el estado.
// Apagado va en rojo y tachado: la raya lo distingue sin depender del color.
function BotonIcono({ id, icono, etiqueta, ayuda, apagado = false, peligro = false, deshabilitado = false, alPulsar, pequeno }: {
  id: string;
  icono: NombreIcono;
  etiqueta: string;
  ayuda?: string;
  apagado?: boolean;
  peligro?: boolean;
  deshabilitado?: boolean;
  alPulsar: () => void;
  pequeno: boolean;
}) {
  const rojo = apagado || peligro;
  return (
    <button
      id={id}
      type="button"
      onClick={alPulsar}
      disabled={deshabilitado}
      aria-label={etiqueta}
      title={ayuda ?? etiqueta}
      className={`relative grid ${pequeno ? 'size-9' : 'size-11'} place-items-center border-2 bg-fondo disabled:cursor-wait disabled:opacity-60 ${
        rojo ? 'border-error text-error hover:bg-error hover:text-fondo focus-visible:bg-error focus-visible:text-fondo' : 'border-texto hover:bg-texto hover:text-fondo focus-visible:bg-texto focus-visible:text-fondo'
      }`}
    >
      <IconoPixel nombre={icono} />
      {apagado && <span aria-hidden="true" className="absolute inset-x-1.5 top-1/2 h-0.5 -rotate-45 bg-current" />}
    </button>
  );
}

// Controles de la llamada, bajo el tablero: ensordecer (dejar de oír a los demás, solo para ti), micrófono, cámara y salir; después, cuántos hay.
// Salir de la llamada no saca de la sala. Aquí se sumará compartir pantalla (US-14).
export default function BarraLlamada({ llamada, alUnirse, compacto }: { llamada: Llamada; alUnirse: () => void; compacto: boolean }) {
  const { fase, pares, local, error, ensordecido, ocupado, alternarEnsordecer, alternarMicrofono, alternarCamara, salir } = llamada;
  // Al terminar de entrar, el botón que se pulsó ya no existe: el foco pasa al primer control de la llamada (no al de salir) en vez de perderse.
  useEffect(() => {
    if (fase === 'dentro') document.getElementById('boton-ensordecer-llamada')?.focus();
  }, [fase]);
  const hay = pares.length + 1;
  const pequeno = compacto;

  return (
    <div className={`flex flex-col items-center gap-2 ${compacto ? 'pt-1' : 'pt-3'}`}>
      {fase === 'fuera' && (
        <Boton id="boton-llamada" onClick={alUnirse} variante="acento" className={compacto ? 'px-3 py-1' : 'px-4 py-2'}>
          <IconoPixel nombre="colgar" />
          Unirme a la llamada
        </Boton>
      )}
      {fase === 'entrando' && <Mensaje tipo="info" className="text-center font-sans">Entrando a la llamada…</Mensaje>}
      {fase === 'dentro' && (
        <>
          <div role="group" aria-label="Controles de la llamada" className="flex items-center justify-center gap-2">
            <BotonIcono
              id="boton-ensordecer-llamada"
              icono="audifonos"
              etiqueta={ensordecido ? 'Dejar de ensordecer' : 'Ensordecer'}
              ayuda={ensordecido ? 'Volver a escuchar a los demás' : 'Dejar de escuchar a los demás (solo para ti)'}
              apagado={ensordecido}
              alPulsar={alternarEnsordecer}
              pequeno={pequeno}
            />
            <BotonIcono id="boton-microfono-llamada" icono="microfono" etiqueta={local?.audio ? 'Silenciar micrófono' : 'Activar micrófono'} apagado={!local?.audio} deshabilitado={ocupado === 'audio'} alPulsar={() => void alternarMicrofono()} pequeno={pequeno} />
            <BotonIcono id="boton-camara-llamada" icono="camara" etiqueta={local?.video ? 'Apagar cámara' : 'Encender cámara'} apagado={!local?.video} deshabilitado={ocupado === 'video'} alPulsar={() => void alternarCamara()} pequeno={pequeno} />
            <BotonIcono id="boton-salir-llamada" icono="colgar" etiqueta="Salir de la llamada" peligro alPulsar={salir} pequeno={pequeno} />
          </div>
          <p role="status" className="text-center font-sans text-xs text-texto-secundario">
            En la llamada · {hay} {hay === 1 ? 'persona' : 'personas'}
            {pares.length === 0 && ' · Aún no hay nadie más'}
          </p>
          {pares.some((p) => p.conexion === 'fallida') && (
            <Mensaje tipo="error" className="px-2 text-center font-sans leading-4">
              No pudimos conectar con {pares.filter((p) => p.conexion === 'fallida').map((p) => p.nombre).join(', ')}. Si sigue así, sal de la llamada y vuelve a entrar.
            </Mensaje>
          )}
        </>
      )}
      {error && <Mensaje tipo="error" className="px-2 text-center font-sans leading-4">{error}</Mensaje>}
    </div>
  );
}
