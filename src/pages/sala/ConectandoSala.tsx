import { useEffect, useState } from 'react';
import Boton from '../../utils/ui/Boton';
import Mensaje from '../../utils/ui/Mensaje';

const AVISO_MS = 5000;
const REINTENTO_MS = 20000;

// Pantalla mientras se entra a la sala. El servidor gratuito puede tardar en despertar (hasta ~35 s), así que siempre se puede volver a
// «Mis salas»; pasados unos segundos se explica la demora y, si sigue sin conectar, se ofrece reintentar.
export default function ConectandoSala({ alReintentar = () => window.location.reload() }: { alReintentar?: () => void }) {
  const [tarda, setTarda] = useState(false);
  const [muyLento, setMuyLento] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setTarda(true), AVISO_MS);
    const b = setTimeout(() => setMuyLento(true), REINTENTO_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  return (
    <div className="max-w-sm">
      <Mensaje tipo="info" titulo={<span className="font-pixel text-[11px] leading-5">Conectando a la Sala…</span>}>
        {tarda ? 'El servidor está arrancando y puede tardar hasta un minuto. No cierres esta página.' : 'Cargando historial…'}
      </Mensaje>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Boton to="/dashboard">Volver a mis salas</Boton>
        {muyLento && <Boton variante="primario" onClick={alReintentar}>Reintentar</Boton>}
      </div>
    </div>
  );
}
