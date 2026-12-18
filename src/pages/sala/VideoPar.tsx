import { useEffect, useRef } from 'react';

// Imagen de una persona de la llamada (o tu vista previa). Siempre en mudo: el audio de los demás lo reproduce `AudiosLlamada`, que no depende de que el
// tablero esté a la vista. Es decorativo para el lector de pantalla: el nombre y el estado los dice el punto del tablero.
export default function VideoPar({ stream, visible, espejo = false, ajuste = 'cover' }: { stream: MediaStream; visible: boolean; espejo?: boolean; /** `contain` para una pantalla compartida: se ve entera, sin recortar. */ ajuste?: 'cover' | 'contain' }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (v.srcObject !== stream) v.srcObject = stream;
    // El flujo de una persona recibe primero una pista y luego la otra: al llegar el video se vuelve a reproducir, por si el elemento había arrancado solo con el audio.
    const reproducir = () => void v.play().catch(() => undefined);
    stream.addEventListener('addtrack', reproducir);
    return () => stream.removeEventListener('addtrack', reproducir);
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      aria-hidden="true"
      className={visible ? `absolute inset-0 size-full rounded-2xl ${ajuste === 'contain' ? 'object-contain' : 'object-cover'} ${espejo ? '-scale-x-100' : ''}` : 'pointer-events-none absolute size-px opacity-0'}
    />
  );
}
