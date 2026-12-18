import { IconoPixel } from '../../utils/retro/PixelIcon';

// Micrófono y cámara de una persona en la llamada: apagados van en rojo y tachados (la raya los distingue sin depender del color).
function Icono({ nombre, apagado }: { nombre: 'microfono' | 'camara' | 'audifonos'; apagado: boolean }) {
  return (
    <span className={`relative grid size-6 place-items-center ${apagado ? 'text-error' : 'text-texto'}`}>
      <IconoPixel nombre={nombre} />
      {apagado && <span className="absolute inset-x-0 top-1/2 h-0.5 -rotate-45 bg-error" />}
    </span>
  );
}

// Decorativo: lo mismo lo dice el nombre accesible del punto (“micrófono apagado, cámara encendida”).
export default function IndicadorMedios({ audio, video, ensordecido = false, className = '' }: { audio: boolean; video: boolean; ensordecido?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex items-center gap-1 bg-fondo/80 px-1 py-0.5 ${className}`}>
      <Icono nombre="microfono" apagado={!audio} />
      <Icono nombre="camara" apagado={!video} />
      {ensordecido && <Icono nombre="audifonos" apagado />}
    </span>
  );
}
