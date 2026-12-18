import { useEffect, useState } from 'react';
import { IconoPixel } from '../../utils/retro/PixelIcon';

// El ID de la sala en la cabecera, siempre a la vista y a un clic de copiarlo (en las pruebas con personas, varias no lo encontraron).
// Va en el color de acento con un portapapeles pixel art al lado; al copiar, el portapapeles pasa a una marca de visto.
export default function CopiarIdSala({ id }: { id: string }) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'error'>('listo');
  useEffect(() => {
    if (estado === 'listo') return;
    const t = setTimeout(() => setEstado('listo'), 2500);
    return () => clearTimeout(t);
  }, [estado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(id);
      setEstado('copiado');
    } catch {
      setEstado('error');
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void copiar()}
        title="Copiar el ID de la sala para compartirlo"
        aria-label={`Copiar el ID de la sala: ${id}`}
        className="inline-flex items-center gap-2 align-middle text-acento-claro underline decoration-dotted underline-offset-4 hover:text-texto focus-visible:text-texto"
      >
        ID: {id}
        <IconoPixel nombre={estado === 'copiado' ? 'visto' : 'portapapeles'} className={`shrink-0 ${estado === 'copiado' ? 'text-exito' : ''}`} />
      </button>
      <span role="status" className="sr-only">{estado === 'copiado' ? 'ID copiado' : estado === 'error' ? 'No pudimos copiar el ID; selecciónalo y cópialo a mano' : ''}</span>
    </>
  );
}
