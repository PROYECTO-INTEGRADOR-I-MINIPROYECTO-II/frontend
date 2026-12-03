import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MedioPunto } from '../../llamada/puntos';
import PanelIntegrantes from './PanelIntegrantes';

const integrantes = [
  { uid: 'a', username: 'ana', nombre: 'Ana Ruiz', foto: null },
  { uid: 'm', username: 'marta', nombre: 'Marta Gil', foto: null },
  { uid: 'l', username: 'luis', nombre: 'Luis Mora', foto: null },
];
const tablero = { indiceDe: () => 0, anclas: {}, anclar: vi.fn(), quitar: vi.fn() } as never;
const medio = (audio: boolean, video: boolean): MedioPunto => ({ stream: null, audio, video, mio: false, conexion: 'conectada', espectador: false });

describe('Integrantes y llamada', () => {
  it('quien está en la llamada lleva su marca y se puede anclar; quien no, no es un botón', () => {
    const enLlamada = new Map([['a', medio(true, true)], ['m', medio(true, false)]]);
    render(<PanelIntegrantes integrantes={integrantes} anfitrionUid="a" tablero={tablero} clara={false} enLlamada={enLlamada} />);
    expect(screen.getByRole('button', { name: /Ana Ruiz.*En la llamada/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Marta Gil.*En la llamada/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Luis Mora/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('En la llamada')).toHaveLength(2);
  });
});
