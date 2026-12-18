import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Boton from './Boton';
import Mensaje from './Mensaje';

describe('Mensaje', () => {
  it('un error sin título va en el color de error, no en el del texto secundario, y se anuncia como alerta', () => {
    render(<Mensaje tipo="error">Correo o contraseña incorrectos.</Mensaje>);
    const texto = screen.getByText('Correo o contraseña incorrectos.');
    expect(texto).toHaveClass('text-error');
    expect(texto).not.toHaveClass('text-texto-secundario');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('con título, el título lleva el color del tipo y el detalle sigue en el secundario', () => {
    render(<Mensaje tipo="error" titulo="No pudimos cargar tus salas">Intenta de nuevo.</Mensaje>);
    expect(screen.getByText('No pudimos cargar tus salas')).toHaveClass('text-error');
    expect(screen.getByText('Intenta de nuevo.')).toHaveClass('text-texto-secundario');
  });

  it('los avisos que no son errores no cambian de color', () => {
    render(<Mensaje tipo="info">Cargando…</Mensaje>);
    expect(screen.getByText('Cargando…')).toHaveClass('text-texto-secundario');
  });
});

describe('Boton desactivado', () => {
  it('se ve apagado y no reacciona al apuntarlo, en todas las variantes', () => {
    render(
      <MemoryRouter>
        <Boton variante="primario" disabled>Entrando…</Boton>
        <Boton disabled>Cancelar</Boton>
      </MemoryRouter>,
    );
    for (const b of screen.getAllByRole('button')) {
      expect(b).toBeDisabled();
      expect(b).toHaveClass('disabled:opacity-50', 'disabled:pointer-events-none');
    }
  });
});
