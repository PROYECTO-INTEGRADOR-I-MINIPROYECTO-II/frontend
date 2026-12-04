import { useEffect, useRef, useState } from 'react';
import { quitarPistas, parar, pedirMedios, type Medios, type Problema } from '../../llamada/medios';
import { IconoPixel } from '../../utils/retro/PixelIcon';
import Boton from '../../utils/ui/Boton';
import Dialogo from '../../utils/ui/Dialogo';
import Mensaje from '../../utils/ui/Mensaje';
import VideoPar from './VideoPar';

const PROBLEMAS: Record<Problema, { titulo: string; ayuda: string }> = {
  permiso: {
    titulo: 'No tenemos permiso para usar tu cámara y tu micrófono',
    ayuda: 'Pulsa el candado o el ícono de cámara junto a la dirección de la página, permite la cámara y el micrófono y vuelve a intentarlo. Mientras tanto puedes entrar solo a ver y escuchar, o seguir en el chat.',
  },
  'sin-dispositivo': {
    titulo: 'No encontramos una cámara ni un micrófono',
    ayuda: 'Conéctalos y vuelve a intentarlo. Si no tienes, puedes entrar solo a ver y escuchar, o seguir en el chat.',
  },
  'en-uso': {
    titulo: 'Tu cámara o tu micrófono están en uso',
    ayuda: 'Otra aplicación, pestaña de otro navegador o ventana los está usando y un dispositivo no se puede compartir. Ciérrala y pulsa «Intentar de nuevo». Mientras tanto puedes entrar solo a ver y escuchar, o seguir en el chat.',
  },
  'sin-soporte': {
    titulo: 'Tu navegador no permite usar la cámara y el micrófono aquí',
    ayuda: 'Prueba con otro navegador actualizado. Puedes entrar solo a ver y escuchar, o seguir en el chat.',
  },
};

const ESPERA_MAXIMA = 8000;

// Antes de entrar a la llamada (US-12): pide permiso, muestra cómo te verán y deja elegir qué compartir. Si no hay permiso o dispositivos lo explica y
// deja entrar solo a ver y escuchar; el chat nunca depende de esto. Lo que se captura aquí pasa tal cual a la llamada, así que el navegador no vuelve a preguntar.
export default function DialogoLlamada({ alCerrar, alEntrar }: { alCerrar: () => void; alEntrar: (stream: MediaStream | null) => void }) {
  const [medios, setMedios] = useState<Medios | null>(null);
  const [intento, setIntento] = useState(0);
  const [conAudio, setConAudio] = useState(true);
  const [conVideo, setConVideo] = useState(true);
  const entregado = useRef(false);
  const actual = useRef<Medios | null>(null);
  actual.current = medios;
  /** El navegador no responde a la petición de permisos: pasados unos segundos se ofrece otra vía. */
  const [tarda, setTarda] = useState(false);
  /** Se reintenta solo con el micrófono (la cámara suele ser la que no responde). */
  const [soloAudio, setSoloAudio] = useState(false);

  useEffect(() => {
    let vigente = true;
    parar(actual.current?.stream ?? null); // al reintentar se suelta lo que ya se había capturado (p. ej. el micrófono mientras la cámara estaba ocupada)
    setMedios(null);
    setTarda(false);
    const espera = window.setTimeout(() => vigente && setTarda(true), ESPERA_MAXIMA);
    void pedirMedios({ soloAudio }).then((m) => {
      window.clearTimeout(espera);
      if (!vigente) return parar(m.stream); // se cerró el diálogo mientras se esperaba el permiso
      setMedios(m);
      setConAudio(m.audio);
      setConVideo(m.video);
    });
    return () => {
      vigente = false;
      window.clearTimeout(espera);
    };
  }, [intento, soloAudio]);

  // Si se cierra sin entrar, la cámara y el micrófono se sueltan (se apaga la luz de la cámara).
  useEffect(
    () => () => {
      if (!entregado.current) parar(actual.current?.stream ?? null);
    },
    [],
  );

  const pidiendo = medios === null;
  const stream = medios?.stream ?? null;
  const solo = !conAudio && !conVideo;

  function entrar() {
    entregado.current = true;
    if (stream) {
      if (!conAudio) quitarPistas(stream, 'audio');
      if (!conVideo) quitarPistas(stream, 'video');
    }
    if (stream && stream.getTracks().length === 0) return alEntrar(null);
    alEntrar(stream);
  }

  const nota = medios?.camaraEnUso
    ? 'Tu cámara está en uso por otra aplicación u otro navegador: entrarás solo con el micrófono. Ciérrala y pulsa «Intentar de nuevo» si quieres usar la cámara.'
    : medios && !medios.problema ? (!medios.video && medios.audio ? 'No encontramos una cámara: entrarás solo con el micrófono.' : !medios.audio && medios.video ? 'No encontramos un micrófono: entrarás solo con la cámara.' : '') : '';

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-30 bg-black/65" />
      <Dialogo
        titulo="Unirme a la llamada"
        onCerrar={alCerrar}
        reenfocar={pidiendo}
        modal
        className="fixed left-1/2 top-1/2 z-40 max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto bg-fondo text-texto"
      >
        <div className="grid gap-4 p-4 sm:p-6">
          <div className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl border-2 border-texto bg-superficie">
            {stream && <VideoPar stream={stream} visible={conVideo} espejo />}
            {(!stream || !conVideo) && (
              <p className="grid place-items-center gap-2 px-4 text-center text-sm text-texto-secundario">
                <IconoPixel nombre="camara" />
                {pidiendo ? 'Esperando tu permiso…' : 'Entrarás sin cámara.'}
              </p>
            )}
          </div>
          <p role="status" className="sr-only">{pidiendo ? 'Esperando tu permiso para usar la cámara y el micrófono.' : ''}</p>

          {medios?.problema && (
            <Mensaje tipo="error" titulo={PROBLEMAS[medios.problema].titulo}>
              {PROBLEMAS[medios.problema].ayuda}
            </Mensaje>
          )}
          {nota && <Mensaje tipo="info">{nota}</Mensaje>}
          {pidiendo && tarda && (
            <Mensaje tipo="info" titulo="Está tardando más de lo normal">
              Si ya diste el permiso, es posible que tu cámara la esté usando otra pestaña, otro navegador u otra aplicación. Prueba solo con el micrófono, vuelve a intentarlo o entra solo a ver y escuchar.
            </Mensaje>
          )}

          {medios && !medios.problema && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 font-pixel text-[11px] leading-5 text-texto-secundario">Qué compartir</legend>
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={conAudio} disabled={!medios.audio} onChange={(e) => setConAudio(e.target.checked)} className="size-5 accent-[var(--color-acento)]" />
                Micrófono
              </label>
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={conVideo} disabled={!medios.video} onChange={(e) => setConVideo(e.target.checked)} className="size-5 accent-[var(--color-acento)]" />
                Cámara
              </label>
            </fieldset>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            {pidiendo && tarda && !soloAudio && (
              <Boton onClick={() => setSoloAudio(true)} variante="secundario">
                Probar solo con micrófono
              </Boton>
            )}
            {((pidiendo && tarda) || medios?.problema || medios?.camaraEnUso) && (
              <Boton onClick={() => setIntento((i) => i + 1)} variante="secundario">
                Intentar de nuevo
              </Boton>
            )}
            <Boton onClick={alCerrar} variante="secundario" data-primero={pidiendo || undefined}>
              Cancelar
            </Boton>
            <Boton onClick={entrar} disabled={pidiendo && !tarda} variante="acento" data-primero={!pidiendo || undefined}>
              {solo || medios?.problema || (pidiendo && tarda) ? 'Entrar solo a ver y escuchar' : 'Entrar a la llamada'}
            </Boton>
          </div>
        </div>
      </Dialogo>
    </>
  );
}
