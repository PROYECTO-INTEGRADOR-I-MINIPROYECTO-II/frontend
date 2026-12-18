import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Mensaje } from '../../realtime/tipos';
import PanelChat from './PanelChat';

const msg = (id: string, autor: string, texto: string, uid: string | null = 'u2'): Mensaje => ({ id, salaId: 's', uid, autor, texto, creado: '2026-11-19T18:31:00.000Z' });

describe('PanelChat', () => {
  it('sin mensajes invita a escribir el primero', () => {
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={vi.fn()} clara={false} />);
    expect(screen.getByText('Aún no hay mensajes. Escribe el primero.')).toBeInTheDocument();
  });

  it('muestra los mensajes en un registro con su autor', () => {
    render(<PanelChat mensajes={[msg('1', 'ana', 'Hola'), msg('2', 'yo', 'Buenas', 'u1')]} miUid="u1" conectado enviar={vi.fn()} clara />);
    const registro = screen.getByRole('log', { name: 'Mensajes de la sala' });
    expect(registro).toHaveTextContent('Hola');
    expect(registro).toHaveTextContent('Buenas');
  });

  it('Enter envía el mensaje recortado y vacía el campo', async () => {
    const enviar = vi.fn().mockResolvedValue(null);
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={enviar} clara />);
    await userEvent.type(screen.getByLabelText('Escribe un mensaje'), '  Hola a todos  {Enter}');
    expect(enviar).toHaveBeenCalledWith('Hola a todos');
    expect(screen.getByLabelText('Escribe un mensaje')).toHaveValue('');
  });

  it('el botón de enviar está desactivado sin texto o sin conexión', async () => {
    const { rerender } = render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={vi.fn()} clara />);
    expect(screen.getByRole('button', { name: 'Enviar mensaje' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Escribe un mensaje'), 'Hola');
    expect(screen.getByRole('button', { name: 'Enviar mensaje' })).toBeEnabled();
    rerender(<PanelChat mensajes={[]} miUid="u1" conectado={false} enviar={vi.fn()} clara />);
    expect(screen.getByRole('button', { name: 'Enviar mensaje' })).toBeDisabled();
  });

  it('si no se pudo enviar, deja el mensaje como «no se envió» con el motivo y lo reintenta', async () => {
    const enviar = vi.fn().mockResolvedValueOnce('Sin conexión con la sala.').mockResolvedValueOnce(null);
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={enviar} clara />);
    await userEvent.type(screen.getByLabelText('Escribe un mensaje'), 'Hola{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión con la sala.');
    expect(screen.getByRole('log')).toHaveTextContent('Hola');
    expect(screen.getByLabelText('Escribe un mensaje')).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(enviar).toHaveBeenLastCalledWith('Hola');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument());
  });

  it('el campo se vacía al enviar: lo que se escribe mientras llega la respuesta no se pierde (H-01)', async () => {
    let responder!: (v: null) => void;
    const enviar = vi.fn().mockImplementation(() => new Promise<null>((r) => (responder = r)));
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={enviar} clara />);
    const campo = screen.getByLabelText('Escribe un mensaje');
    await userEvent.type(campo, 'primero{Enter}');
    expect(campo).toHaveValue('');
    expect(screen.getByRole('log')).toHaveTextContent('Enviando…');
    await userEvent.type(campo, 'segundo mensaje');
    responder(null);
    await waitFor(() => expect(screen.getByRole('log')).not.toHaveTextContent('Enviando…'));
    expect(campo).toHaveValue('segundo mensaje');
  });

  it('con envíos seguidos no se pierde ninguno (H-01)', async () => {
    const enviar = vi.fn().mockImplementation(() => new Promise<null>(() => {}));
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={enviar} clara />);
    await userEvent.type(screen.getByLabelText('Escribe un mensaje'), 'uno{Enter}dos{Enter}tres{Enter}');
    expect(enviar.mock.calls.map((c) => c[0])).toEqual(['uno', 'dos', 'tres']);
  });

  it('avisa cuántos caracteres quedan al acercarse al límite y cuando se recorta un texto pegado (H-10)', async () => {
    render(<PanelChat mensajes={[]} miUid="u1" conectado enviar={vi.fn()} clara />);
    const campo = screen.getByLabelText('Escribe un mensaje');
    fireEvent.change(campo, { target: { value: 'a'.repeat(950) } });
    expect(screen.getByText('50 caracteres restantes')).toBeInTheDocument();
    fireEvent.paste(campo, { clipboardData: { getData: () => 'b'.repeat(200) } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Se recortó el texto pegado');
  });

  it('ofrece ver anteriores, y muestra la carga y el error con reintento (US-11)', async () => {
    const cargar = vi.fn();
    const props = { mensajes: [msg('1', 'ana', 'Hola')], miUid: 'u1', conectado: true, enviar: vi.fn(), clara: true, cargarAnteriores: cargar };
    const { rerender } = render(<PanelChat {...props} hayMas />);
    await userEvent.click(screen.getByRole('button', { name: 'ver anteriores' }));
    expect(cargar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('log')).toHaveFocus();
    rerender(<PanelChat {...props} hayMas anteriores="cargando" />);
    expect(screen.getByText('Cargando anteriores…')).toBeInTheDocument();
    rerender(<PanelChat {...props} hayMas anteriores="error" />);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it('si se están leyendo mensajes de arriba, avisa de los nuevos sin mover la lista (US-10)', async () => {
    const props = { miUid: 'u1', conectado: true, enviar: vi.fn(), clara: true };
    const { rerender } = render(<PanelChat {...props} mensajes={[msg('1', 'ana', 'Hola')]} />);
    const lista = screen.getByRole('log');
    Object.defineProperties(lista, { scrollHeight: { configurable: true, value: 500 }, clientHeight: { configurable: true, value: 100 } });
    lista.scrollTop = 400;
    fireEvent.scroll(lista);
    lista.scrollTop = 50;
    fireEvent.scroll(lista);
    rerender(<PanelChat {...props} mensajes={[msg('1', 'ana', 'Hola'), msg('2', 'ana', '¿Siguen?')]} />);
    expect(lista.scrollTop).toBe(50);
    await userEvent.click(screen.getByRole('button', { name: '1 mensaje nuevo' }));
    expect(lista.scrollTop).toBe(500);
    expect(screen.queryByRole('button', { name: /mensaje nuevo/ })).not.toBeInTheDocument();
  });

  it('que la lista encoja no cuenta como estar leyendo arriba: sigue los mensajes nuevos', () => {
    const props = { miUid: 'u1', conectado: true, enviar: vi.fn(), clara: true };
    const { rerender } = render(<PanelChat {...props} mensajes={[msg('1', 'ana', 'Hola')]} />);
    const lista = screen.getByRole('log');
    const medidas = (clientHeight: number) => Object.defineProperties(lista, { scrollHeight: { configurable: true, value: 500 }, clientHeight: { configurable: true, value: clientHeight } });
    medidas(100);
    lista.scrollTop = 400;
    fireEvent.scroll(lista);
    medidas(60); // aparece un aviso encima
    fireEvent.scroll(lista);
    rerender(<PanelChat {...props} mensajes={[msg('1', 'ana', 'Hola'), msg('2', 'ana', '¿Siguen?')]} />);
    expect(screen.queryByRole('button', { name: /mensaje nuevo/ })).not.toBeInTheDocument();
    expect(lista.scrollTop).toBe(500);
  });

  it('muestra quién fue entrando, en orden con los mensajes', () => {
    const entrada = { n: 1, tipo: 'entra' as const, uid: 'u3', nombre: 'Marta', creado: '2026-11-19T18:32:00.000Z' };
    render(<PanelChat mensajes={[msg('1', 'ana', 'Hola')]} entradas={[entrada]} miUid="u1" conectado enviar={vi.fn()} clara />);
    expect(screen.getByRole('log')).toHaveTextContent(/Hola.*Marta entra/);
  });
});
