/**
 * Notificaciones del sistema Android mediante @capacitor/local-notifications.
 * En la web no hace nada (devuelve null/false).
 *
 * Importante: el proxy que devuelve Capacitor es un "thenable" (tiene un
 * metodo `then`), asi que NUNCA se puede devolver desde una funcion async:
 * JavaScript intentaria esperarlo y lanzaria
 * "LocalNotifications.then() is not implemented". Por eso siempre viaja
 * envuelto en un objeto plano.
 *
 * Limitacion: el aviso se genera cuando la app esta viva (primer plano o
 * segundo plano reciente) y su sondeo detecta el mensaje. Con la app cerrada
 * del todo hace falta push real (FCM/APNs).
 */

const CHANNEL_ID = 'medicitas_messages_v1';
const SMALL_ICON = 'ic_stat_medicitas';
const ICON_COLOR = '#4F8CFF';
const SOUND = 'medicitas_notification.wav';

let loaderPromise = null;

export function isNativeApp() {
  try {
    return Boolean(
      window.androidBridge ||
        window.webkit?.messageHandlers?.bridge ||
        window.Capacitor?.isNativePlatform?.(),
    );
  } catch {
    return false;
  }
}

/** Devuelve { instance } (objeto plano), nunca el proxy suelto. */
async function loadPlugin() {
  if (!isNativeApp()) return { instance: null };
  if (!loaderPromise) {
    loaderPromise = import('@capacitor/local-notifications')
      .then((mod) => ({ instance: mod.LocalNotifications || null }))
      .catch(() => ({ instance: null }));
  }
  return loaderPromise;
}

export async function getNativePermission() {
  const { instance: plugin } = await loadPlugin();
  if (!plugin) return null;
  try {
    const status = await plugin.checkPermissions();
    return status.display || null;
  } catch {
    return null;
  }
}

export async function requestNativePermission() {
  const { instance: plugin } = await loadPlugin();
  if (!plugin) return null;
  try {
    const status = await plugin.requestPermissions();
    return status.display || null;
  } catch {
    return null;
  }
}

let setupPromise = null;

/**
 * Crea el canal de Android, pide permiso y escucha los toques en el aviso.
 * Se llama una vez por sesion desde el layout autenticado.
 */
export async function setupNativeNotifications() {
  const { instance: plugin } = await loadPlugin();
  if (!plugin) return false;

  if (!setupPromise) {
    setupPromise = (async () => {
      try {
        await plugin.createChannel({
          id: CHANNEL_ID,
          name: 'Mensajes',
          description: 'Mensajes de tus consultas',
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: ICON_COLOR,
          sound: SOUND,
        });
      } catch {
        /* canal ya creado o no soportado */
      }

      try {
        await plugin.requestPermissions();
      } catch {
        /* el usuario puede denegar */
      }

      try {
        await plugin.addListener('localNotificationActionPerformed', (action) => {
          const link = action?.notification?.extra?.link;
          if (typeof link === 'string' && link.startsWith('/')) {
            window.location.hash = `#${link}`;
          }
        });
      } catch {
        /* sin listener */
      }

      return true;
    })();
  }

  return setupPromise;
}

/**
 * Muestra una notificacion en la barra de Android.
 * Devuelve true si se pudo publicar.
 */
export async function showNativeMessageNotification({ id, title, body, link = '/mensajes' }) {
  const { instance: plugin } = await loadPlugin();
  if (!plugin) return false;

  try {
    const permission = await plugin.checkPermissions();
    if (permission.display !== 'granted') return false;

    await plugin.schedule({
      notifications: [
        {
          id: Math.abs(Math.trunc(Number(id))) || Date.now() % 2147483647,
          title: String(title || 'Nuevo mensaje'),
          body: String(body || ''),
          channelId: CHANNEL_ID,
          smallIcon: SMALL_ICON,
          iconColor: ICON_COLOR,
          autoCancel: true,
          isExactNotification: false,
          extra: { link },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
