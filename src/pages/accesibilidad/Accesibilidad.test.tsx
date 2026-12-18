import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Accesibilidad from './Accesibilidad';

const dibujar = () => render(<MemoryRouter><Accesibilidad /></MemoryRouter>);

describe('Declaración de accesibilidad', () => {
  it('ya no es una pantalla pendiente: tiene título, estado de conformidad, lo que ofrece y las limitaciones', () => {
    dibujar();
    expect(screen.getByRole('heading', { name: 'Declaración de accesibilidad' })).toBeInTheDocument();
    for (const h of ['Nuestro compromiso', 'Estado de conformidad', 'Lo que ya ofrece', 'Limitaciones conocidas', '¿Encontraste una barrera?']) {
      expect(screen.getByRole('heading', { name: h })).toBeInTheDocument();
    }
    expect(screen.queryByText(/estará disponible en el Sprint/)).not.toBeInTheDocument();
  });

  it('dice la verdad sobre el estado: parcialmente conforme, con la limitación del tiempo de “Sala eliminada”', () => {
    dibujar();
    expect(screen.getByText('parcialmente conforme')).toBeInTheDocument();
    expect(screen.getByText(/vuelve sola a “Mis salas” a los 5 segundos/)).toBeInTheDocument();
  });

  it('da una vía para reportar barreras que abre en pestaña nueva y avisa de ello', () => {
    dibujar();
    const enlace = screen.getByRole('link', { name: /repositorio del proyecto/ });
    expect(enlace).toHaveAttribute('href', expect.stringContaining('github.com/PROYECTO-INTEGRADOR-I-MINIPROYECTO-II'));
    expect(enlace).toHaveAttribute('target', '_blank');
    expect(enlace).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    expect(enlace).toHaveTextContent('se abre en una pestaña nueva');
  });
});
