import { api } from './base';

/** Servidores STUN/TURN que el backend configura por variables de entorno (TS-03). Requiere sesión. */
export const servidoresIce = () => api<{ iceServers: RTCIceServer[] }>('/api/rtc/ice-servers').then((r) => r.iceServers);
