import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PantallaCompartida from './PantallaCompartida';

const caja = { width: 400, height: 200, left: 0, top: 0, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const video = () => document.querySelector('video')!;
const marco = () => screen.getByRole('group', { name: /Pantalla compartida/ });

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(caja);
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fullscreenEnabled');
});

describe('Pantalla compartida: acercar, mover y pantalla completa', () => {
  it('la rueda acerca hacia el puntero y no pasa de ver la pantalla entera al alejar', () => {
    render(<PantallaCompartida stream={null} nombre="Ana" />);
    fireEvent.wheel(marco(), { deltaY: -Math.log(2) / 0.002, clientX: 200, clientY: 100 });
    expect(video().style.transform).toBe('translate(-200px, -100px) scale(2)');
    expect(screen.getByRole('button', { name: '200 % · Arrastra para mover · Restablecer' })).toBeInTheDocument();
    fireEvent.wheel(marco(), { deltaY: 5000 });
    expect(video().style.transform).toBe('translate(0px) scale(1)');
  });

  it('arrastrando con el botón central se mueve, sin salirse de la imagen', () => {
    render(<PantallaCompartida stream={null} nombre="Ana" />);
    fireEvent.wheel(marco(), { deltaY: -Math.log(2) / 0.002, clientX: 0, clientY: 0 });
    fireEvent.pointerDown(marco(), { button: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(marco(), { clientX: 40, clientY: 80 });
    expect(video().style.transform).toBe('translate(-60px, -20px) scale(2)');
    fireEvent.pointerMove(marco(), { clientX: 900, clientY: 900 });
    expect(video().style.transform).toBe('translate(0px) scale(2)');
    fireEvent.pointerUp(marco());
    fireEvent.pointerMove(marco(), { clientX: 0, clientY: 0 });
    expect(video().style.transform).toBe('translate(0px) scale(2)');
  });

  it('tiene botones para acercar y alejar, y ya acercada se mueve arrastrando con el botón principal o el dedo', () => {
    render(<PantallaCompartida stream={null} nombre="Ana" />);
    expect(screen.queryByRole('button', { name: 'Acercar' })).not.toBeInTheDocument(); // aún sin imagen
    Object.defineProperty(video(), 'videoWidth', { configurable: true, value: 640 });
    fireEvent.playing(video());
    const alejar = screen.getByRole('button', { name: 'Alejar' });
    expect(alejar).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }));
    expect(video().style.transform).toBe('translate(-50px, -25px) scale(1.25)');
    fireEvent.pointerDown(marco(), { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(marco(), { clientX: 90, clientY: 100 });
    expect(video().style.transform).toBe('translate(-60px, -25px) scale(1.25)');
    fireEvent.pointerUp(marco());
    fireEvent.click(alejar);
    expect(video().style.transform).toBe('translate(0px) scale(1)');
  });

  it('con el teclado se acerca, se mueve y se restablece', () => {
    render(<PantallaCompartida stream={null} nombre="Ana" />);
    fireEvent.keyDown(marco(), { key: '+' });
    expect(video().style.transform).toBe('translate(-50px, -25px) scale(1.25)');
    fireEvent.keyDown(marco(), { key: 'ArrowRight' });
    expect(video().style.transform).toBe('translate(-100px, -25px) scale(1.25)');
    fireEvent.keyDown(marco(), { key: '0' });
    expect(video().style.transform).toBe('translate(0px) scale(1)');
  });

  it('ofrece pantalla completa solo si el navegador la permite', () => {
    const { unmount } = render(<PantallaCompartida stream={null} nombre="Ana" />);
    expect(screen.queryByRole('button', { name: 'Ver en pantalla completa' })).not.toBeInTheDocument();
    unmount();
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    render(<PantallaCompartida stream={null} nombre="Ana" />);
    const pedir = vi.fn(() => Promise.resolve());
    marco().requestFullscreen = pedir;
    fireEvent.click(screen.getByRole('button', { name: 'Ver en pantalla completa' }));
    expect(pedir).toHaveBeenCalled();
  });
});
