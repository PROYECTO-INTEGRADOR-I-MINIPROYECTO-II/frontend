import { useEffect, useRef } from 'react';
import type { Par } from '../../llamada/useLlamada';

function Audio({ stream, ensordecido }: { stream: MediaStream; ensordecido: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const a = ref.current;
    if (a && a.srcObject !== stream) a.srcObject = stream;
  }, [stream]);
  // React no refleja `muted` en el elemento después de montarlo.
  useEffect(() => {
    if (ref.current) ref.current.muted = ensordecido;
  }, [ensordecido]);
  return <audio ref={ref} autoPlay muted={ensordecido} />;
}

// El audio de quienes están en la llamada. Vive en la sala y no en el tablero: sigue sonando aunque la columna de la llamada esté plegada.
// «Ensordecer» los deja en mudo solo para esta persona.
export default function AudiosLlamada({ pares, ensordecido }: { pares: Par[]; ensordecido: boolean }) {
  return (
    <div hidden>
      {pares.map((p) => p.stream && <Audio key={p.socketId} stream={p.stream} ensordecido={ensordecido} />)}
    </div>
  );
}
