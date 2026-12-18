import { useEffect } from 'react';
import { puedeCompartir } from '../../llamada/medios';
import type { Llamada } from '../../llamada/useLlamada';
import { IconoPixel, type NombreIcono } from '../../utils/retro/PixelIcon';
import Boton from '../../utils/ui/Boton';
import Mensaje from '../../utils/ui/Mensaje';

// Botón cuadrado con solo un icono; su nombre accesible (y el texto al apuntarlo) lo da `etiqueta`, que cambia según el estado.
// Apagado va en rojo y tachado: la raya lo distingue sin depender del color. Activo (presentando) va relleno.
function BotonIcono({ id, icono, etiqueta, ayuda, atajo, apagado = false, peligro = false, deshabilitado = false, activo = false, sinSoporte = false, alPulsar, pequeno }: {
  id: string;
  icono: NombreIcono;
  etiqueta: string;
  ayuda?: string;
  /** Tecla que hace lo mismo con el foco en el tablero; se muestra en el texto al apuntar. */
  atajo?: string;
  apagado?: boolean;
  peligro?: boolean;
  deshabilitado?: boolean;
  activo?: boolean;
  /** Se ve atenuado pero se puede pulsar, para que explique por qué no funciona aquí. */
  sinSoporte?: boolean;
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
      aria-disabled={sinSoporte || undefined}
      aria-label={etiqueta}
      title={`${ayuda ?? etiqueta}${atajo ? ` (${atajo})` : ''}`}
      aria-keyshortcuts={atajo}
      className={`relative grid ${pequeno ? 'size-9' : 'size-11'} place-items-center border-2 disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:opacity-45 ${activo ? 'bg-texto text-fondo' : 'bg-fondo'} ${
        rojo ? 'border-error text-error hover:bg-error hover:text-fondo focus-visible:bg-error focus-visible:text-fondo' : 'border-texto hover:bg-texto hover:text-fondo focus-visible:bg-texto focus-visible:text-fondo'
      }`}
    >
      <IconoPixel nombre={icono} />
      {apagado && <span aria-hidden="true" className="absolute inset-x-1.5 top-1/2 h-0.5 -rotate-45 bg-current" />}
    </button>
  );
}

// Controles de la llamada, bajo el tablero: ensordecer (dejar de oír a los demás, solo para ti), micrófono, cámara, compartir pantalla y, separado,
// salir; después, cuántos hay. Salir de la llamada no saca de la sala.
export default function BarraLlamada({ llamada, alUnirse, compacto }: { llamada: Llamada; alUnirse: () => void; compacto: boolean }) {
  const { fase, pares, local, error, aviso, ensordecido, ocupado, alternarEnsordecer, alternarMicrofono, alternarCamara, alternarPantalla, salir } = llamada;
  const presentando = Boolean(local?.pantalla);
  const compartible = puedeCompartir();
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
              atajo="D"
              alPulsar={alternarEnsordecer}
              pequeno={pequeno}
            />
            <BotonIcono id="boton-microfono-llamada" icono="microfono" atajo="M" etiqueta={local?.audio ? 'Silenciar micrófono' : 'Activar micrófono'} apagado={!local?.audio} deshabilitado={ocupado === 'audio'} alPulsar={() => void alternarMicrofono()} pequeno={pequeno} />
            <BotonIcono id="boton-camara-llamada" icono="camara" atajo="V" etiqueta={presentando ? 'Cámara en pausa mientras presentas' : local?.video ? 'Apagar cámara' : 'Encender cámara'} apagado={!presentando && !local?.video} deshabilitado={presentando || ocupado === 'video'} alPulsar={() => void alternarCamara()} pequeno={pequeno} />
            <BotonIcono
              id="boton-pantalla-llamada"
              icono="presentar"
              etiqueta={presentando ? 'Dejar de presentar' : 'Compartir pantalla'}
              ayuda={compartible ? undefined : 'Este navegador no permite compartir pantalla'}
              activo={presentando}
              sinSoporte={!compartible}
              deshabilitado={ocupado === 'pantalla'}
              alPulsar={() => void alternarPantalla()}
              pequeno={pequeno}
            />
            <span aria-hidden="true" className="mx-1 h-8 w-0.5 bg-texto-secundario" />
            <BotonIcono id="boton-salir-llamada" icono="colgar" etiqueta="Salir de la llamada" peligro alPulsar={salir} pequeno={pequeno} />
          </div>
          <p role="status" className="text-center font-sans text-xs text-texto-secundario">
            En la llamada · {hay} {hay === 1 ? 'persona' : 'personas'}
            {pares.length === 0 && (presentando ? ' · Nadie ve tu pantalla aún' : ' · Aún no hay nadie más')}
          </p>
          {aviso && <p className="px-2 text-center font-sans text-xs leading-4">{aviso}</p>}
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
