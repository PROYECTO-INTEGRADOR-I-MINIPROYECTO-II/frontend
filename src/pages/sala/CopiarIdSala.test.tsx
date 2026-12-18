import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CopiarIdSala from './CopiarIdSala';

describe('CopiarIdSala', () => {
  it('muestra el ID y lo copia con un clic, avisando que se copió', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: escribir } });
    render(<CopiarIdSala id="abc123" />);
    await userEvent.click(screen.getByRole('button', { name: 'Copiar el ID de la sala: abc123' }));
    expect(escribir).toHaveBeenCalledWith('abc123');
    expect(await screen.findByText('Copiado')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('ID copiado');
  });

  it('si el navegador no deja copiar, lo dice', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
    render(<CopiarIdSala id="abc123" />);
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByText(/No pudimos copiar el ID/)).toBeInTheDocument();
  });
});
