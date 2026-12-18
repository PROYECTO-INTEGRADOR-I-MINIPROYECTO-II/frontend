import { describe, expect, it, vi } from 'vitest';
import { manejarAtajo } from './atajos';

const llamada = (fase: 'fuera' | 'dentro' = 'dentro') => ({ fase, alternarMicrofono: vi.fn(), alternarCamara: vi.fn(), alternarEnsordecer: vi.fn() });
const tecla = (key: string, extra: object = {}, tag = 'BUTTON') => ({ key, target: document.createElement(tag), defaultPrevented: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: vi.fn(), ...extra });

describe('atajos de la llamada', () => {
  it('M silencia el micrófono, V la cámara y D ensordece', () => {
    const l = llamada();
    manejarAtajo(tecla('m'), l as never);
    manejarAtajo(tecla('V'), l as never);
    manejarAtajo(tecla('d'), l as never);
    expect(l.alternarMicrofono).toHaveBeenCalledTimes(1);
    expect(l.alternarCamara).toHaveBeenCalledTimes(1);
    expect(l.alternarEnsordecer).toHaveBeenCalledTimes(1);
  });

  it('no actúan fuera de la llamada, al escribir ni con Ctrl o Alt', () => {
    const fuera = llamada('fuera');
    manejarAtajo(tecla('m'), fuera as never);
    expect(fuera.alternarMicrofono).not.toHaveBeenCalled();
    const l = llamada();
    manejarAtajo(tecla('m', {}, 'INPUT'), l as never);
    manejarAtajo(tecla('m', {}, 'TEXTAREA'), l as never);
    manejarAtajo(tecla('m', { ctrlKey: true }), l as never);
    manejarAtajo(tecla('m', { altKey: true }), l as never);
    expect(l.alternarMicrofono).not.toHaveBeenCalled();
  });
});
