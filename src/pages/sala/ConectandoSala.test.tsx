import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ConectandoSala from './ConectandoSala';

describe('ConectandoSala (H-02)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  const dibujar = (alReintentar = vi.fn()) => render(<MemoryRouter><ConectandoSala alReintentar={alReintentar} /></MemoryRouter>);

  it('siempre permite volver a mis salas', () => {
    dibujar();
    expect(screen.getByRole('link', { name: 'Volver a mis salas' })).toHaveAttribute('href', '/dashboard');
  });

  it('tras unos segundos explica la demora y después ofrece reintentar', async () => {
    const alReintentar = vi.fn();
    dibujar(alReintentar);
    expect(screen.getByText('Cargando historial…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(5100));
    expect(screen.getByText(/servidor está arrancando/)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(15000));
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(alReintentar).toHaveBeenCalledTimes(1);
  });
});
