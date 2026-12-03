import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Llamada } from '../../llamada/useLlamada';
import BarraLlamada from './BarraLlamada';

const base = (extra: Partial<Llamada> = {}): Llamada =>
  ({
    fase: 'dentro',
    pares: [],
    local: { stream: null, audio: true, video: true },
    error: '',
    anuncio: '',
    ensordecido: false,
    ocupado: null,
    alternarEnsordecer: vi.fn(),
    alternarMicrofono: vi.fn(),
    alternarCamara: vi.fn(),
    entrar: vi.fn(),
    salir: vi.fn(),
    ...extra,
  }) as Llamada;

describe('Barra de la llamada', () => {
  it('fuera de la llamada ofrece unirse', async () => {
    const alUnirse = vi.fn();
    render(<BarraLlamada llamada={base({ fase: 'fuera' })} alUnirse={alUnirse} compacto={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Unirme a la llamada' }));
    expect(alUnirse).toHaveBeenCalled();
  });

  it('dentro hay cuatro controles solo con icono, cada uno con su nombre accesible', () => {
    render(<BarraLlamada llamada={base()} alUnirse={vi.fn()} compacto={false} />);
    const grupo = screen.getByRole('group', { name: 'Controles de la llamada' });
    expect(grupo.querySelectorAll('button')).toHaveLength(4);
    for (const n of ['Ensordecer', 'Silenciar micrófono', 'Apagar cámara', 'Salir de la llamada']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument();
  });

  it('cada control llama a su acción', async () => {
    const l = base();
    render(<BarraLlamada llamada={l} alUnirse={vi.fn()} compacto={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ensordecer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Silenciar micrófono' }));
    await userEvent.click(screen.getByRole('button', { name: 'Apagar cámara' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir de la llamada' }));
    expect(l.alternarEnsordecer).toHaveBeenCalled();
    expect(l.alternarMicrofono).toHaveBeenCalled();
    expect(l.alternarCamara).toHaveBeenCalled();
    expect(l.salir).toHaveBeenCalled();
  });

  it('los nombres cambian con el estado: micrófono apagado, cámara apagada, ensordecido', () => {
    render(<BarraLlamada llamada={base({ ensordecido: true, local: { stream: null, audio: false, video: false } })} alUnirse={vi.fn()} compacto={false} />);
    expect(screen.getByRole('button', { name: 'Dejar de ensordecer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activar micrófono' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Encender cámara' })).toBeInTheDocument();
  });

  it('mientras se pide un dispositivo su botón espera', () => {
    render(<BarraLlamada llamada={base({ ocupado: 'video' })} alUnirse={vi.fn()} compacto={false} />);
    expect(screen.getByRole('button', { name: 'Apagar cámara' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Silenciar micrófono' })).toBeEnabled();
  });

  it('dice cuántas personas hay debajo de los botones y avisa del error', () => {
    render(<BarraLlamada llamada={base({ error: 'No tenemos permiso para usar la cámara.' })} alUnirse={vi.fn()} compacto={false} />);
    expect(screen.getByRole('status')).toHaveTextContent('En la llamada · 1 persona · Aún no hay nadie más');
    expect(screen.getByText('No tenemos permiso para usar la cámara.')).toBeInTheDocument();
  });
});
