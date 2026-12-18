import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Diseno } from './anclas';
import SelectorVista from './SelectorVista';

function Prueba() {
  const [d, setD] = useState<Diseno>('cuadricula');
  return <SelectorVista diseno={d} alCambiar={setD} />;
}

describe('SelectorVista', () => {
  it('muestra el nombre completo del diseño en el botón (H-08)', () => {
    render(<Prueba />);
    expect(screen.getByRole('button', { name: /Vista: Cuadrícula/ })).toHaveTextContent('Cuadrícula');
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
  });

  it('en modo compacto muestra la inicial y el nombre completo en el globo', () => {
    render(<SelectorVista diseno="cuadricula" alCambiar={() => {}} compacto />);
    expect(screen.getByRole('button', { name: /Vista: Cuadrícula/ })).toHaveTextContent('C');
    expect(screen.getByRole('presentation')).toHaveTextContent('Cuadrícula');
  });

  it('cada clic pasa al siguiente diseño y da la vuelta: Cuadrícula → Orador → Presentación → Cuadrícula', async () => {
    render(<Prueba />);
    const nombre = () => screen.getByRole('button', { name: /^Vista:/ }).textContent;
    await userEvent.click(screen.getByRole('button', { name: /^Vista:/ }));
    expect(nombre()).toBe('Orador');
    await userEvent.click(screen.getByRole('button', { name: /^Vista:/ }));
    expect(nombre()).toBe('Presentación');
    await userEvent.click(screen.getByRole('button', { name: /^Vista:/ }));
    expect(nombre()).toBe('Cuadrícula');
  });

  it('el nombre accesible dice el diseño actual y el siguiente', async () => {
    render(<Prueba />);
    expect(screen.getByRole('button', { name: 'Vista: Cuadrícula. Pulsa para cambiar a Orador.' })).toBeInTheDocument();
  });
});
