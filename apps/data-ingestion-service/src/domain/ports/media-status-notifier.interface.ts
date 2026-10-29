export interface MediaStatusPayload {
  mediaAssetId: string;
  ownerType?: string;
  ownerId?: string;
  status?: string; // moderación
  avStatus?: string;
  transcodeStatus?: string;
  kind?: string;
  message?: string;
  error?: string;
}

/**
 * Puerto para notificar cambios de estado de un media asset en vivo (vía el
 * websocket-service por gRPC). Tolerante a fallos: si el websocket-service no
 * está disponible, la notificación se pierde sin romper el flujo de negocio.
 */
export interface MediaStatusNotifier {
  notifyStatus(payload: MediaStatusPayload): Promise<void>;
}

export const MEDIA_STATUS_NOTIFIER = 'MEDIA_STATUS_NOTIFIER';
