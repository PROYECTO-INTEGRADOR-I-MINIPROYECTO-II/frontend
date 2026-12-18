import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { presentacionesDe, type Presentacion as Pantalla } from '../../llamada/puntos';
import type { Par } from '../../llamada/useLlamada';
import type { Integrante } from '../../realtime/tipos';
import Presentacion from './Presentacion';

const pantalla = (uid: string, extra: Partial<Pantalla> = {}): Pantalla => ({ uid, nombre: uid, mio: false, stream: null, ...extra });
const gente = [{ uid: 'u1', nombre: 'Luis', username: 'luis', foto: null }] as Integrante[];
const dibujar = (presentaciones: Pantalla[], alDetener = vi.fn()) =>
  render(<Presentacion presentaciones={presentaciones} puntos={gente} punto={(i) => <span>persona {i}</span>} alDetener={alDetener} />);

describe('Presentacion con varias pantallas', () => {
  it('con una sola pantalla la muestra en grande y no hay otras miniaturas de pantalla', () => {
    dibujar([pantalla('ana')]);
    expect(screen.getByText('ana está presentando')).toBeInTheDocument();
    expect(screen.queryByText(/pantallas/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pantalla de/ })).not.toBeInTheDocument();
  });

  it('con varias, la primera va en grande y las demás van primero en la franja; pulsar una cambia la del primer plano', async () => {
    dibujar([pantalla('ana'), pantalla('beto')]);
    expect(screen.getByText('ana está presentando')).toBeInTheDocument();
    expect(screen.getByText('· 2 pantallas')).toBeInTheDocument();
    const franja = screen.getByRole('list', { name: 'Otras pantallas y personas en la llamada' });
    const items = within(franja).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('beto');
    expect(items[1]).toHaveTextContent('persona 0');
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla de beto, pulsa para verla en grande' }));
    expect(screen.getByText('beto está presentando')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pantalla de ana, pulsa para verla en grande' })).toBeInTheDocument();
  });

  it('si la elegida deja de presentar vuelve la primera', async () => {
    const { rerender } = dibujar([pantalla('ana'), pantalla('beto')]);
    await userEvent.click(screen.getByRole('button', { name: /Pantalla de beto/ }));
    rerender(<Presentacion presentaciones={[pantalla('ana')]} puntos={gente} punto={() => null} alDetener={() => {}} />);
    expect(screen.getByText('ana está presentando')).toBeInTheDocument();
  });

  it('la propia pantalla no se repite y se puede dejar de presentar aunque se mire la de otra persona', async () => {
    const alDetener = vi.fn();
    dibujar([pantalla('ana'), pantalla('yo', { mio: true, nombre: 'Tú' })], alDetener);
    expect(screen.getByText('ana está presentando')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tu pantalla, pulsa para verla en grande' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dejar de presentar' }));
    expect(alDetener).toHaveBeenCalledTimes(1);
  });

  it('si solo presentas tú ves un aviso en lugar de tu pantalla', () => {
    dibujar([pantalla('yo', { mio: true, nombre: 'Tú' })]);
    expect(screen.getByText('Estás presentando')).toBeInTheDocument();
    expect(screen.getByText(/Aquí no se repite/)).toBeInTheDocument();
  });
});

describe('presentacionesDe', () => {
  const par = (uid: string, desde: number | undefined, pantalla = true): Par => ({ socketId: `s-${uid}`, uid, nombre: uid, foto: null, audio: true, video: false, pantalla, desde, stream: null, conexion: 'conectada' });
  it('primero las de los demás, de la más reciente a la más antigua, y al final la propia', () => {
    const l = presentacionesDe({ fase: 'dentro', pares: [par('ana', 1), par('beto', 3), par('cai', 2, false)], local: { stream: null, audio: true, video: false, pantalla: true } }, 'yo');
    expect(l.map((p) => p.uid)).toEqual(['beto', 'ana', 'yo']);
    expect(l.at(-1)).toMatchObject({ mio: true });
  });
  it('fuera de la llamada no hay pantallas', () => {
    expect(presentacionesDe({ fase: 'fuera', pares: [par('ana', 1)], local: null }, 'yo')).toEqual([]);
  });
});
