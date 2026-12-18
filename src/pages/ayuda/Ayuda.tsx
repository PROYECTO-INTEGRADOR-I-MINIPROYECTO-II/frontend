import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { RetroWindow } from '../../utils/retro/RetroWindow';
import TextoVivo from '../../utils/retro/TextoVivo';

const PASOS: { titulo: string; pasos: string[] }[] = [
  {
    titulo: 'Crear una sala',
    pasos: ['Inicia sesión y entra a “Mis salas”.', 'Pulsa “Crear sala”, escribe un nombre y confirma.', 'Copia el ID de la sala (clic sobre el ID) y compártelo con quien quieras invitar.'],
  },
  {
    titulo: 'Unirte a una sala',
    pasos: ['En “Mis salas”, pulsa “Unirse”.', 'Escribe el ID que te compartieron y confirma.', 'Para volver a una sala a la que te uniste, usa de nuevo ese ID.'],
  },
  {
    titulo: 'Chatear',
    pasos: ['Escribe en el campo de abajo del chat y pulsa Enter o el botón de enviar.', 'Cada mensaje puede tener hasta 1000 caracteres; el contador aparece al acercarte al límite.', 'Si un mensaje no se envía, verás “No se envió” y podrás reintentarlo.'],
  },
  {
    titulo: 'Llamada, micrófono y cámara',
    pasos: ['Pulsa el teléfono verde para unirte a la llamada y permite el micrófono y la cámara en el navegador.', 'En la barra inferior puedes silenciar el micrófono, apagar la cámara o salir de la llamada; deja el cursor sobre un botón para ver su nombre.', 'En “Vista” eliges cómo se ordenan los recuadros: Cuadrícula, Orador o Presentación.', 'Con el foco en el tablero: M silencia el micrófono, V enciende o apaga la cámara y D ensordece o vuelve a escuchar. Quien se ensordece se ve con unos audífonos tachados.'],
  },
  {
    titulo: 'Compartir pantalla',
    pasos: ['Pulsa el botón de presentar en la barra de la llamada y elige qué compartir.', 'Si varias personas presentan a la vez, la más reciente se ve en grande y las demás aparecen primero en la franja de abajo: púlsalas para cambiar. Para dejar de compartir pulsa de nuevo el botón.', 'Compartir pantalla funciona en computador; los celulares no lo permiten.'],
  },
];

// Guía corta de cómo usar la aplicación (H-04): lo básico, en pasos.
export default function Ayuda() {
  useDocumentTitle('Ayuda');
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-6 px-5 py-10">
      <RetroWindow
        heading="Ayuda"
        title={
          <nav aria-label="Ruta de navegación">
            <Link to="/" className="group"><TextoVivo>Inicio</TextoVivo></Link> /{' '}
            <span aria-current="page">Ayuda</span>
          </nav>
        }
      >
        <p className="text-sm leading-6 text-texto-secundario">Lo básico para crear una sala, entrar y usar los controles.</p>
        <div className="mt-5 grid gap-6 text-left">
          {PASOS.map((s) => (
            <section key={s.titulo} aria-labelledby={`ayuda-${s.titulo}`}>
              <h2 id={`ayuda-${s.titulo}`} className="font-pixel text-xs leading-6">{s.titulo}</h2>
              <ol className="mt-2 list-decimal space-y-1 pl-6 text-sm leading-6">
                {s.pasos.map((p) => <li key={p}>{p}</li>)}
              </ol>
            </section>
          ))}
        </div>
        <p className="mt-6 text-sm text-texto-secundario">
          ¿Algo no funciona? Revisa el <Link to="/estado" className="underline underline-offset-4 hover:text-acento-claro">estado del servicio</Link>. Sobre cómo usar Synk con teclado o lector de pantalla, lee la{' '}
          <Link to="/accesibilidad" className="underline underline-offset-4 hover:text-acento-claro">declaración de accesibilidad</Link>.
        </p>
      </RetroWindow>
    </div>
  );
}
