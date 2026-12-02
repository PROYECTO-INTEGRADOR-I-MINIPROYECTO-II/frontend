import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DialogoLlamada from './DialogoLlamada';

const pista = (kind: 'audio' | 'video') => ({ kind, readyState: 'live', stop: vi.fn() });
const streamDe = (...tipos: ('audio' | 'video')[]) => {
  const pistas = tipos.map(pista);
  return {
    pistas,
    getTracks: () => pistas.filter((p) => p.readyState === 'live'),
    getAudioTracks: () => pistas.filter((p) => p.kind === 'audio' && p.readyState === 'live'),
    getVideoTracks: () => pistas.filter((p) => p.kind === 'video' && p.readyState === 'live'),
    removeTrack: (p: { readyState: string }) => void (p.readyState = 'ended'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaStream & { pistas: ReturnType<typeof pista>[] };
};
const conGetUserMedia = (g: unknown) => vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia: g } });

afterEach(() => vi.unstubAllGlobals());

describe('Diálogo previo a la llamada (US-12)', () => {
  it('con permiso muestra qué se comparte y entra con lo que se dejó marcado', async () => {
    const stream = streamDe('audio', 'video');
    conGetUserMedia(vi.fn().mockResolvedValue(stream));
    const alEntrar = vi.fn();
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={alEntrar} />);
    const camara = await screen.findByRole('checkbox', { name: 'Cámara' });
    expect(screen.getByRole('checkbox', { name: 'Micrófono' })).toBeChecked();
    await userEvent.click(camara); // entra sin cámara
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a la llamada' }));
    expect(alEntrar).toHaveBeenCalledWith(stream);
    expect(stream.pistas[1].stop).toHaveBeenCalled(); // la cámara que no se quiso compartir se apaga
    expect(stream.pistas[0].stop).not.toHaveBeenCalled();
  });

  it('con la cámara en uso entra con el micrófono, lo explica y deja reintentar', async () => {
    const g = vi.fn().mockRejectedValueOnce(new DOMException('x', 'NotReadableError')).mockResolvedValueOnce(streamDe('audio'));
    conGetUserMedia(g);
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={vi.fn()} />);
    expect(await screen.findByText(/Tu cámara está en uso por otra aplicación u otro navegador: entrarás solo con el micrófono/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar a la llamada' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
  });

  it('si no se puede abrir nada porque está en uso lo dice y no culpa al permiso', async () => {
    conGetUserMedia(vi.fn().mockRejectedValue(new DOMException('x', 'NotReadableError')));
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={vi.fn()} />);
    expect(await screen.findByText('Tu cámara o tu micrófono están en uso')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar solo a ver y escuchar' })).toBeEnabled();
  });

  it('si el navegador no responde, tras unos segundos ofrece entrar sin medios, reintentar o probar solo con micrófono', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const g = vi.fn(() => new Promise(() => undefined)); // la cámara no responde nunca
      conGetUserMedia(g);
      const alEntrar = vi.fn();
      render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={alEntrar} />);
      expect(screen.getByRole('button', { name: 'Entrar a la llamada' })).toBeDisabled();
      await act(async () => void vi.advanceTimersByTime(8100));
      expect(screen.getByText('Está tardando más de lo normal')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Probar solo con micrófono' }));
      expect(g).toHaveBeenLastCalledWith({ audio: true, video: false });
      await act(async () => void vi.advanceTimersByTime(8100));
      await userEvent.click(screen.getByRole('button', { name: 'Entrar solo a ver y escuchar' }));
      expect(alEntrar).toHaveBeenCalledWith(null);
    } finally {
      vi.useRealTimers();
    }
  });

  it('mientras espera el permiso no deja entrar', () => {
    conGetUserMedia(() => new Promise(() => undefined));
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Entrar a la llamada' })).toBeDisabled();
  });

  it('si niega el permiso explica cómo habilitarlo y deja entrar solo a ver y escuchar', async () => {
    conGetUserMedia(vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')));
    const alEntrar = vi.fn();
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={alEntrar} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No tenemos permiso para usar tu cámara y tu micrófono');
    expect(screen.getByRole('alert')).toHaveTextContent('permite la cámara y el micrófono');
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar solo a ver y escuchar' }));
    expect(alEntrar).toHaveBeenCalledWith(null);
  });

  it('sin cámara avisa que entrará solo con el micrófono', async () => {
    conGetUserMedia(vi.fn().mockRejectedValueOnce(new DOMException('x', 'NotFoundError')).mockResolvedValueOnce(streamDe('audio')));
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={vi.fn()} />);
    expect(await screen.findByText('No encontramos una cámara: entrarás solo con el micrófono.')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Cámara' })).toBeDisabled();
  });

  it('desmarcando todo entra solo a ver y escuchar', async () => {
    const stream = streamDe('audio');
    conGetUserMedia(vi.fn().mockResolvedValue(stream));
    const alEntrar = vi.fn();
    render(<DialogoLlamada alCerrar={vi.fn()} alEntrar={alEntrar} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Micrófono' }));
    await userEvent.click(screen.getByRole('button', { name: 'Entrar solo a ver y escuchar' }));
    expect(alEntrar).toHaveBeenCalledWith(null);
    expect(stream.pistas[0].stop).toHaveBeenCalled();
  });

  it('al cancelar suelta la cámara y el micrófono', async () => {
    const stream = streamDe('audio', 'video');
    conGetUserMedia(vi.fn().mockResolvedValue(stream));
    const alCerrar = vi.fn();
    const { unmount } = render(<DialogoLlamada alCerrar={alCerrar} alEntrar={vi.fn()} />);
    await screen.findByRole('checkbox', { name: 'Cámara' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(alCerrar).toHaveBeenCalled();
    unmount();
    await waitFor(() => expect(stream.pistas.every((p) => p.stop.mock.calls.length > 0)).toBe(true));
  });

  it('Esc cierra el diálogo', async () => {
    conGetUserMedia(vi.fn().mockResolvedValue(streamDe('audio')));
    const alCerrar = vi.fn();
    render(<DialogoLlamada alCerrar={alCerrar} alEntrar={vi.fn()} />);
    await screen.findByRole('checkbox', { name: 'Micrófono' });
    await userEvent.keyboard('{Escape}');
    expect(alCerrar).toHaveBeenCalled();
  });
});
