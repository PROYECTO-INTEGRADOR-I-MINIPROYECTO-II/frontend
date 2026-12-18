import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { RetroWindow } from '../../utils/retro/RetroWindow';
import TextoVivo from '../../utils/retro/TextoVivo';

const ENLACE = 'underline underline-offset-4 hover:text-acento-claro';

// Lo que sí hace la aplicación hoy (cada punto se comprobó en el código y en las pruebas del Sprint 6).
const HECHO: string[] = [
  'Un enlace «Saltar al contenido» al principio de cada pantalla, para quien navega con teclado.',
  'Las tareas principales se pueden hacer solo con teclado. Las ventanas atrapan el foco mientras están abiertas, se cierran con Esc y devuelven el foco al botón que las abrió.',
  'Dentro de la llamada, con el foco en el tablero: M silencia el micrófono, V enciende o apaga la cámara y D ensordece o vuelve a escuchar.',
  'Lectores de pantalla: los mensajes nuevos del chat, quién entra o sale de la sala o de la llamada, y los errores se anuncian en regiones vivas. Los botones de solo icono tienen nombre accesible.',
  'En «Ajustes» se pueden pausar las animaciones; también se respeta la preferencia «reducir movimiento» del sistema.',
  'La tipografía de los campos de texto se puede cambiar entre Pixel y Clara, y la sala permite alternar entre contraste alto y un contraste más suave (que mantiene al menos 4,5:1).',
  'La pantalla compartida por otra persona se puede acercar y alejar con botones, y mover con el ratón o el dedo.',
];

// Lo que todavía no cumple del todo: se dice abiertamente (criterio WCAG que podría verse afectado).
const LIMITES: string[] = [
  'La pantalla «Sala eliminada» vuelve sola a «Mis salas» a los 5 segundos. Se puede adelantar con «Volver ahora», pero no detener ni ampliar el tiempo (criterio 2.2.1, tiempo ajustable).',
  'El error al guardar una sala se muestra en el color del texto secundario y no en el de error, y algunos botones («Entrando…», «Guardando…») no se ven desactivados (criterio 1.4.1, uso del color).',
  'El video de la llamada y la pantalla que alguien comparte no tienen alternativa en texto ni subtítulos: quien no puede verlos depende de lo que la otra persona diga o escriba en el chat.',
  'Compartir pantalla no está disponible en la mayoría de los celulares porque el navegador no lo permite.',
];

// Declaración de accesibilidad (S6-C10): publicada en /accesibilidad y enlazada desde el pie de página.
export default function Accesibilidad() {
  useDocumentTitle('Declaración de accesibilidad');
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-6 px-5 py-10">
      <RetroWindow
        heading="Declaración de accesibilidad"
        title={
          <nav aria-label="Ruta de navegación">
            <Link to="/" className="group"><TextoVivo>Inicio</TextoVivo></Link> /{' '}
            <span aria-current="page">Accesibilidad</span>
          </nav>
        }
      >
        <div className="grid gap-6 text-left">
          <section aria-labelledby="acc-compromiso">
            <h2 id="acc-compromiso" className="font-pixel text-xs leading-6">Nuestro compromiso</h2>
            <p className="mt-2 text-sm leading-6">
              Synk busca que cualquier persona pueda crear una sala, chatear, unirse a una llamada y compartir pantalla. Nuestra meta es cumplir las Pautas de
              Accesibilidad para el Contenido Web (WCAG) 2.2 en el nivel AA.
            </p>
          </section>

          <section aria-labelledby="acc-estado">
            <h2 id="acc-estado" className="font-pixel text-xs leading-6">Estado de conformidad</h2>
            <p className="mt-2 text-sm leading-6">
              Synk es <strong>parcialmente conforme</strong> con WCAG 2.2 AA: cumple lo descrito abajo y tiene las limitaciones que se listan después. La revisión
              fue interna, hecha por el equipo en el Sprint 6 (diciembre de 2026) con lector de pantalla, solo teclado y Google Lighthouse sobre las tareas principales:
              crear cuenta e iniciar sesión, crear y unirse a una sala, usar la llamada y compartir pantalla. No hay una auditoría externa.
            </p>
          </section>

          <section aria-labelledby="acc-hecho">
            <h2 id="acc-hecho" className="font-pixel text-xs leading-6">Lo que ya ofrece</h2>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-sm leading-6">
              {HECHO.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>

          <section aria-labelledby="acc-limites">
            <h2 id="acc-limites" className="font-pixel text-xs leading-6">Limitaciones conocidas</h2>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-sm leading-6">
              {LIMITES.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>

          <section aria-labelledby="acc-contacto">
            <h2 id="acc-contacto" className="font-pixel text-xs leading-6">¿Encontraste una barrera?</h2>
            <p className="mt-2 text-sm leading-6">
              Cuéntanos qué intentabas hacer, en qué pantalla y con qué navegador o ayuda técnica, abriendo un tema en el{' '}
              <a href="https://github.com/PROYECTO-INTEGRADOR-I-MINIPROYECTO-II/frontend/issues" target="_blank" rel="noreferrer" className={ENLACE}>
                repositorio del proyecto<span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
              . Revisamos cada reporte para corregirlo en el siguiente sprint.
            </p>
            <p className="mt-2 text-sm text-texto-secundario">
              Última revisión: 18 de diciembre de 2026. Para saber cómo usar la aplicación, mira la <Link to="/ayuda" className={ENLACE}>ayuda</Link>.
            </p>
          </section>
        </div>
      </RetroWindow>
    </div>
  );
}
