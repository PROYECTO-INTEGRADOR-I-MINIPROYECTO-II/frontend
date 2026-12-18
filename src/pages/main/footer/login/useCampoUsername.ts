import { useCallback, useState } from 'react';
import { ApiError } from '../../../../api/base';
import { comprobarDisponibilidad } from '../../../../auth/disponibilidadUsername';
import { analizarUsername, normalizarUsername } from '../../../../auth/validaciones';
import type { EstadoCampo } from '../../../../hooks/useEstadoCampo';

// Estado compartido del campo de username (registro manual, elegir username tras Google y editar el perfil): su valor, el estado que
// reporta el campo mientras se escribe (comprobación de disponibilidad) y la validación al enviar.
export const MENSAJE_OCUPADO = 'Ese username ya está en uso. Prueba con otro.';
const MENSAJE_ESPERA = 'Espera un momento: estamos comprobando tu username.';

/** `actual`: el username que ya es de esta persona (al editar el perfil): cuenta como libre. */
export function useCampoUsername(id: string, inicial = '', actual?: string) {
  const [valor, setValor] = useState(inicial);
  const [estado, setEstado] = useState<EstadoCampo>('vacio');
  const [error, setError] = useState<string | undefined>();

  // Al editar, mientras el texto sea el username vigente el campo queda neutro (ni “disponible” ni error).
  const sinCambios = !!actual && normalizarUsername(valor) === normalizarUsername(actual);
  const cambiar = (v: string) => {
    setValor(v);
    setError(undefined);
  };
  // Al terminar la comprobación se quita el “espera un momento”: ya no aplica y, si se quedara en rojo, parecería que algo falla.
  const alEstado = useCallback((e: EstadoCampo) => {
    setEstado(e);
    if (e !== 'verificando' && e !== 'escribiendo') setError((m) => (m === MENSAJE_ESPERA ? undefined : m));
  }, []);

  /** Valida al enviar: true si se puede continuar; si no, muestra el error y lleva el foco al campo. */
  function validar(): boolean {
    let mensaje: string | undefined;
    // “sin-comprobar”: la consulta falló; se deja continuar y el servidor confirma la unicidad al enviar.
    if (sinCambios) return true; // sigue siendo el suyo: no hay nada que comprobar (quien llama decide qué hacer)
    if (estado === 'vacio') mensaje = 'Escribe tu username.';
    else if (estado === 'verificando' || estado === 'escribiendo') mensaje = MENSAJE_ESPERA;
    else if (estado !== 'disponible' && estado !== 'sin-comprobar') mensaje = analizarUsername(valor.trim()).mensaje ?? MENSAJE_OCUPADO;
    setError(mensaje);
    if (mensaje) document.getElementById(id)?.focus();
    return !mensaje;
  }

  const omitir = (v: string) => !!actual && normalizarUsername(v) === normalizarUsername(actual);
  const verificar = comprobarDisponibilidad;

  /** Para errores que vienen del servidor (p. ej. username ocupado al enviar): se muestran junto al campo y con el foco. */
  function ponerError(mensaje: string) {
    setError(mensaje);
    document.getElementById(id)?.focus();
  }

  /** Error de la API sobre el username: si está ocupado se usa el mismo texto que el aviso mientras se escribe (prototipo del Sprint 1). */
  function ponerErrorApi(err: unknown, porDefecto: string) {
    const e = err instanceof ApiError ? err : null;
    ponerError(e?.code === 'USERNAME_TAKEN' ? MENSAJE_OCUPADO : (e?.message ?? porDefecto));
  }

  return { id, valor, sinCambios, omitir, cambiar, estado, alEstado, error, validar, ponerError, ponerErrorApi, verificar };
}

export type CampoUsernameEstado = ReturnType<typeof useCampoUsername>;
