import { useEffect, useState } from 'react';

// El ID de la sala en la cabecera, siempre a la vista y a un clic de copiarlo (en las pruebas con personas, varias no lo encontraron).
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
        className="text-texto underline decoration-dotted underline-offset-4 hover:text-acento-claro focus-visible:text-acento-claro"
      >
        ID: {id}
        <span aria-hidden="true" className="ml-2 border border-texto px-1 font-pixel text-[10px] leading-4">{estado === 'copiado' ? 'Copiado' : 'Copiar'}</span>
      </button>
      <span role="status" className="sr-only">{estado === 'copiado' ? 'ID copiado' : estado === 'error' ? 'No pudimos copiar el ID; selecciónalo y cópialo a mano' : ''}</span>
    </>
  );
}
