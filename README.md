# PediatriLink

**Sistema de Gestión de Citas Médicas Pediátricas con Asignación Dinámica** con
**dos aplicaciones separadas**: una para familias y otra para pediatras. Ambas
comparten backend y base de datos, pero son apps independientes (listas para
empaquetarse por separado en Android con Capacitor).

> Resumen completo del proyecto, arquitectura, funcionalidades y roadmap:
> [`RESUMEN.md`](RESUMEN.md).

## Descarga de APKs (v1.0.0)

Escanea el QR de cada aplicación o usa el enlace directo. La hoja imprimible con
ambos códigos está en [`docs/qr-descarga-apks.png`](docs/qr-descarga-apks.png).

| Aplicación | QR de descarga | Enlace directo |
|---|---|---|
| Portal de Familias | <img src="docs/qr-descarga-paciente.png" width="180" alt="QR APK Familias"> | [medicitas-paciente.apk](https://github.com/javier8879/PediatriLink/releases/download/v1.0.0/medicitas-paciente.apk) |
| Portal del Pediatra | <img src="docs/qr-descarga-doctor.png" width="180" alt="QR APK Pediatra"> | [medicitas-doctor.apk](https://github.com/javier8879/PediatriLink/releases/download/v1.0.0/medicitas-doctor.apk) |

Código fuente, documentos y capturas: [release v1.0.0](https://github.com/javier8879/PediatriLink/releases/tag/v1.0.0).

```
medicitas/
├── packages/shared/     # Nucleo compartido: planes, cliente API, tema, iconos
├── server/              # API REST + SQLite (Express)
├── web-paciente/        # Portal de Familias (Vite + React)  -> puerto 5173
└── web-doctor/          # Portal del Pediatra (Vite + React) -> puerto 5174
```

---

## Puesta en marcha

```bash
cd medicitas
npm install          # instala todo (workspaces npm)
npm run seed         # carga datos de ejemplo pediátricos
npm run dev          # API + familias + pediatras + panel administrativo
```

| Servicio | URL |
|---|---|
| API | http://localhost:4000 |
| Portal de Familias | http://localhost:5173 |
| Portal del Pediatra | http://localhost:5174 |
| Panel administrativo (dev) | http://localhost:5175 |
| Panel administrativo (servido) | http://localhost:4000/admin/ |
| Landing con enlaces a las apps | http://localhost:4000 |

Para ver las apps ya compiladas por el servidor: `npm run build` y abrir
http://localhost:4000/paciente/, http://localhost:4000/doctor/ y
http://localhost:4000/admin/.

### Consultorios y panel administrativo

El nucleo de PediatriLink se completa con:

- **Consultorios** (`rooms`): sede, planta, especialidad, aforo y estado.
- **Asignacion dinamica**: al confirmar una cita presencial, el sistema elige un
  consultorio libre compatible con la sede/especialidad del pediatra.
- **Panel administrativo** en `/admin/`, con clave demo
  **`pediatrilink-admin`** (se cambia con `MEDICITAS_ADMIN_KEY`).
- CRUD de consultorios, vista de ocupacion del dia y asignacion manual.
- La cita muestra el consultorio asignado en las dos apps y en la notificacion.

Los endpoints estan bajo `/api/admin/...` y requieren la cabecera
`x-admin-key`. La columna `appointments.room_id` se anade con una migracion
aditiva, sin romper las citas existentes.

### Cuentas de ejemplo (contraseña: `demo1234`)

En el prototipo, cada cuenta familiar representa a un niño/a; el email y el
teléfono son del tutor/a.

| Rol | Menor / profesional | Email | Plan |
|---|---|---|---|
| Familia López | Lucía López Prieto (8 años) | `ana.lopez@correo.es` | Completo |
| Familia Méndez | Hugo Méndez Gil (4 años) | `carlos.mendez@correo.es` | Básico |
| Familia Durán | Valeria Durán Nieto (12 años) | `marta.duran@correo.es` | Completo |
| Pediatría general | Dra. Elena Ruiz Alonso | `elena.ruiz@clinicademo.es` | Completo |
| Neumología pediátrica | Dr. Marco Navarro Serra | `marco.navarro@clinicademo.es` | Completo |
| Dermatología pediátrica | Dr. Iván Torres Mena | `ivan.torres@clinicademo.es` | Completo |
| Pediatría general | Dra. Sofía Delgado Lara | `sofia.delgado@clinicademo.es` | Básico |
| Endocrinología pediátrica | Dra. Lucía Fernández Cano | `lucia.fernandez@clinicademo.es` | Básico |

Las mismas cuentas aparecen en la pantalla de acceso de cada app (sección
**Cuentas de prueba**), con un botón **Entrar** que inicia sesión directamente.

Para una prueba guiada de principio a fin, sigue
[`docs/caso-de-ejemplo.md`](docs/caso-de-ejemplo.md): una crisis de asma leve
de Lucía con el Dr. Navarro, con videoconsulta, informe clínico y reseña.

### Comandos

```bash
npm run dev            # todo en modo desarrollo
npm run dev:api        # solo la API
npm run dev:paciente   # solo la app del paciente
npm run dev:doctor     # solo la app del doctor
npm run build          # compila las dos apps a dist/
npm run start          # API sirviendo tambien las apps compiladas
npm run seed           # carga datos de ejemplo
npm run reset          # regenera la base de datos desde cero
npm run test:api       # test de humo de la API (28 comprobaciones, sin dependencias)
```

---

## Modelo de niveles: Basico vs Completo

El registro **basico** es inmediato y sin coste, con funciones limitadas. Al **completar el perfil**
el usuario pasa al plan **Completo** y se desbloquean los beneficios. La matriz completa vive en
`packages/shared/index.js` y la aplica el servidor en cada endpoint.

### Paciente

| Capacidad | Basico | Completo |
|---|---|---|
| Antelacion maxima de reserva | 7 dias | 90 dias |
| Historial consultable | 3 meses | 12 meses |
| Citas activas simultaneas | 2 | 10 |
| Cancelar / reprogramar | con 24 h | con 2 h |
| Recordatorios | email | email + SMS + push |
| Videoconsulta | no | si |
| Chat con el doctor | no | si |
| Resena del doctor | no | si |
| Prioridad en lista de espera | estandar | preferente |
| Historial medico visible al doctor | **oculto** | visible |

### Doctor

| Capacidad | Basico | Completo |
|---|---|---|
| Citas por dia | 3 | 20 |
| Duracion del hueco | 60 min | 15 min |
| Publicar disponibilidad | 30 dias vista | 90 dias vista |
| Videoconsulta | no | si |
| Chat con pacientes | no | si |
| Panel de metricas | no | si |
| Panel de ingresos | no | si |
| Multiples clinicas | no | si |
| Posicion en el buscador | estandar | preferente |

### Privacidad cruzada (lo mas importante del diseno)

El **nivel lo decide el paciente**, no el doctor:

- Paciente **Basico** -> el doctor ve nombre, edad aproximada, motivo de la consulta y contacto
  enmascarado (`ca***********@correo.es`). **No** ve alergias, antecedentes, medicacion, DNI ni
  direccion.
- Paciente **Completo** -> el doctor ve la ficha clinica completa.

Esto se implementa en `serializePatientForDoctor()` (`server/src/services.js`).

---

## Flujo de trabajo

**Paciente**
1. Se registra con datos basicos (nombre, email, telefono, fecha de nacimiento) -> plan Basico.
2. Completa el perfil (DNI, direccion, sexo, grupo sanguineo, datos medicos) -> plan Completo.
3. Busca doctores por especialidad, nombre o ciudad; usa su ubicacion (o elige una ciudad) para
   ordenar por cercania y valoracion, ajustar el radio y verlos en el mapa; comprueba su proximo
   hueco y reserva (presencial o video).
4. El doctor recibe la solicitud y la confirma, rechaza, completa o cancela.
5. El paciente consulta el diagnostico y la receta que publica el doctor, reprograma, cancela
   (segun su plan) y deja resena.
6. Si el hueco estaba ocupado, entra en **lista de espera**: al cancelar el doctor, el hueco se
   ofrece al paciente con mayor prioridad.

**Doctor**
1. Se registra con datos basicos (nombre, email, telefono, especialidad) -> plan Basico.
2. Completa su perfil profesional (colegiacion, colegio, experiencia, clinica) -> plan Completo.
3. Publica su horario semanal y sus ausencias; la plataforma genera los huecos automaticamente.
4. Gestiona las solicitudes en la agenda: confirmar, rechazar, completar, marcar no asistio o cancelar.
5. Escribe notas clinicas: **diagnostico y receta** (visibles para el paciente) y **nota privada**
   (solo para el).
6. Consulta sus pacientes, el chat y las metricas de actividad e ingresos.

---

## API (resumen)

| Metodo | Ruta | Descripcion |
|---|---|---|
| POST | `/api/auth/register` | Alta basica (paciente o doctor) |
| POST | `/api/auth/login` | Inicio de sesion (devuelve JWT) |
| GET | `/api/auth/me` | Sesion actual + plan + beneficios |
| POST | `/api/auth/complete-profile` | Paso 2 -> plan Completo |
| PUT | `/api/auth/me/profile` | Editar datos |
| POST | `/api/auth/me/password` | Cambiar contrasena |
| GET | `/api/doctors` | Buscar doctores (`specialty`, `q`, `lat`, `lng`, `radius`, `sort`, `minRating`, `onlyAvailable`) |
| GET | `/api/doctors/locations` | Ciudades con consultorios georreferenciados |
| GET | `/api/doctors/:id` | Ficha + horario + resenas (`lat`, `lng` para la distancia) |
| GET | `/api/doctors/:id/slots` | Huecos libres en un rango de fechas |
| POST | `/api/appointments` | Reservar cita |
| GET | `/api/appointments/mine` | Mis citas (`scope=upcoming\|past\|all`) |
| PATCH | `/api/appointments/:id/cancel` | Cancelar |
| PATCH | `/api/appointments/:id/reschedule` | Reprogramar |
| POST | `/api/appointments/:id/review` | Resenar (solo plan Completo) |
| GET | `/api/doctor/appointments` | Agenda del doctor (`scope=today\|pending\|upcoming\|past\|all`) |
| PATCH | `/api/doctor/appointments/:id` | `action=confirm\|reject\|complete\|cancel\|no_show` |
| PUT | `/api/doctor/appointments/:id/notes` | Notas clinicas |
| GET/PUT | `/api/doctor/availability` | Horario semanal y ausencias |
| GET | `/api/doctor/patients/:id` | Ficha del paciente (con privacidad aplicada) |
| GET | `/api/doctor/stats` | Metricas e ingresos (bloqueado en plan Basico) |
| GET/POST | `/api/messages/:appointmentId` | Chat con la otra parte |
| GET | `/api/notifications` | Notificaciones |

---

## Detalles tecnicos

- **Backend**: Node 20 + Express 4 + SQLite (`better-sqlite3`, modo WAL).
- **Sin dependencias nativas de compilacion**: las contrasenas usan `crypto.scrypt` y los tokens son
  JWT HS256 implementados sobre `crypto.createHmac` (sin `bcrypt` ni `jsonwebtoken`).
- **Frontend**: React 18 + React Router 6 + Vite 5. `HashRouter` y `base: './'` para que las dos
  apps funcionen en dev, en produccion y dentro de un WebView de Android sin cambios.
- **Tema**: un unico CSS compartido (`packages/shared/theme.css`), sin framework de estilos.
- **Mapa y cercania**: Leaflet + OpenFreeMap (MapLibre) sin API key; si el WebView no soporta WebGL
  usa teselas raster de OpenStreetMap. Los marcadores y el radio funcionan sin red; el fondo se
  muestra con conexion. La distancia se calcula con Haversine en el servidor.
- **Directorio de centros**: `/api/centers` lista hospitales y clínicas de Venezuela (no solo
  pediatría) con filtros por nombre, ciudad, tipo y radio. El buscador y el mapa muestran ambos
  layers; los pediatras siguen teniendo reserva de citas.
- **Datos de ejemplo**: `npm run seed`. La base de datos vive en `server/data/medicitas.db`.
  Los consultorios y centros de prueba están en Venezuela: Caracas, Maracaibo, Valencia,
  Barquisimeto y Mérida.

### Migrar a Android (APKs ya generados)

Las dos apps se empaquetan con **Capacitor 8** (proyecto Android nativo en
`web-paciente/android/` y `web-doctor/android/`).

```bash
npm run android:apk      # compila los dos APK de release -> dist-android/
npm run android:install  # los instala en el movil por adb (y crea el puente USB)
```

| Artefacto | Paquete | Tamaño |
|---|---|---|
| `dist-android/medicitas-paciente.apk` | `es.medicitas.paciente` | ~3,3 MB |
| `dist-android/medicitas-doctor.apk` | `es.medicitas.doctor` | ~3,2 MB |

Requisitos ya cubiertos en esta máquina:

- **Android SDK** en `~/Android/Sdk` (platform 36, build-tools 36.0.0).
- **JDK 21** (`sudo apt install openjdk-21-jdk-headless`).
- **Node 22** para el CLI de Capacitor 8 (en `~/.local/node22`).
- **Gradle 8.14.3** (lo descarga el wrapper; aqui ya esta en cache).

Variables de entorno que usa el build:

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$HOME/.local/node22/bin:$PATH
```

#### Firma

Los APK se firman con `keystore/medicitas-release.keystore` (alias `medicitas`,
contrasena `medicitas`). Para produccion, sustituye el keystore y exporta:

```bash
export MEDICITAS_KEYSTORE=/ruta/al/keystore.jks
export MEDICITAS_KEYSTORE_PASS=...
export MEDICITAS_KEY_ALIAS=...
export MEDICITAS_KEY_PASS=...
```

#### Iconos y splash

Se generan con `python3 tools/android-assets.py` (PIL). Paciente: degradado
azul-menta con "M" oscura. Doctor: degradado violeta-azul con "M" blanca.

#### Conectar la app a la API

**Importante**: en Android la app se sirve desde `http://localhost` (el servidor interno de
Capacitor), asi que la ruta relativa `/api` apuntaria al propio movil y no a tu backend. Por eso
el build de Android incrusta una URL absoluta mediante `VITE_API_URL`:

```bash
# puente USB: el movil llega a la API de este equipo
adb reverse tcp:4000 tcp:4000
VITE_API_URL="http://localhost:4000/api" npm run android:apk

# o con la IP de la red (Wi-Fi)
VITE_API_URL="http://192.168.1.20:4000/api" npm run android:apk

# o un servidor publico
VITE_API_URL="https://api.medicitas.es/api" npm run android:apk
```

Ademas, la app incluye una pantalla **Mi perfil > Servidor** para cambiar la URL de la API en
caliente, sin recompilar (guarda la preferencia y pide volver a iniciar sesion).

Los APK actuales ya vienen con `http://localhost:4000/api` y funcionan mientras:
la API este levantada en este equipo (`npm run dev`) y el puente USB siga activo
(`adb reverse tcp:4000 tcp:4000`). Si desconectas el cable, vuelve a ejecutar el comando.

#### Web publicada en InfinityFree

La web de **PediatriLink** esta subida en una carpeta nueva, sin tocar la
aplicacion PHP que ya existia en el hosting:

- Landing: `https://implantacion-sistemas.infinityfreeapp.com/medicitas/`
- Familias: `https://implantacion-sistemas.infinityfreeapp.com/medicitas/paciente/`
- Pediatras: `https://implantacion-sistemas.infinityfreeapp.com/medicitas/doctor/`
- Administracion: `https://implantacion-sistemas.infinityfreeapp.com/medicitas/admin/`
  (clave `pediatrilink-admin`)
- API actual: `https://defeat-cut-chest-logs.trycloudflare.com/api`
- Carpeta FTP: `/implantacion-sistemas.infinityfreeapp.com/htdocs/medicitas/`

La web y el panel se compilaron con la URL del tunel actual. Si el tunel cambia,
hay que ejecutar `npm run online`, recompilar con la nueva URL y volver a subir
`web-paciente/dist`, `web-doctor/dist` y `web-admin/dist`.

InfinityFree es **PHP/MySQL**, no ejecuta Node.js, y ademas impone un **desafio
JavaScript anti-bot** a todas las peticiones. Consecuencias:

- La API de MediCitas **no puede alojarse** en ese dominio: el servicio nativo de
  las APK no puede resolver el desafio y el backend es Express + SQLite.
- La web publicada funciona porque el navegador resuelve el desafio y llama a la
  API del tunel de Cloudflare (CORS abierto).
- Las APK apuntan a la API del tunel, no al dominio de InfinityFree.

Para que el dominio sirva tambien la API hace falta un host **Node.js/VPS**
(Render, Railway, Fly.io, un servidor propio...) o reescribir el backend en
PHP/MySQL. La reescritura no es recomendable: el desafio anti-bot seguiria
bloqueando al servicio en segundo plano de las APK.

#### Servicio online (tunel HTTPS)

Para usar las apps sin cable ni estar en la misma red:

```bash
npm run online          # arranca la API y abre un tunel de Cloudflare
```

El comando imprime una URL publica del tipo
`https://algo-aleatorio.trycloudflare.com` con:

- API: `https://.../api`
- Web paciente: `https://.../paciente/`
- Web doctor: `https://.../doctor/`

Para compilar las APK contra esa URL:

```bash
VITE_API_URL="https://algo-aleatorio.trycloudflare.com/api" npm run android:apk
npm run android:install
```

Tambien puedes cambiar el servidor sin recompilar desde **Mi perfil > Servidor**
(la app pide volver a iniciar sesion).

**Importante**: el tunel rapido de Cloudflare es temporal. La URL cambia cada
vez que se reinicia y solo funciona mientras este equipo y el proceso del tunel
sigan encendidos. Si el entorno se reinicia, hay que ejecutar `npm run online`
de nuevo, recompilar con la nueva URL y volver a subir la web al hosting. Para una URL fija de produccion hace falta un dominio + tunel
con nombre de Cloudflare o desplegar la API en un VPS/PaaS. Mientras el tunel
este publico, cualquiera con la URL puede acceder a los datos de demostracion.

Alternativa en la misma red Wi-Fi: `http://<IP-DEL-EQUIPO>:4000/api`. La API
escucha en todas las interfaces; comprueba que el firewall no bloquee el puerto.

#### Sesion persistente y cuentas recordadas

La sesion sobrevive a cerrar la app o reiniciar el movil:

- El token se guarda en `localStorage` y vale **30 dias**.
- Se **renueva solo** mientras se usa la app: el servidor emite un token nuevo
  (`X-Mediticas-Token`) cuando al actual le queda menos de la mitad de vida.
- Se guarda una copia local de usuario/perfil/plan, asi la app abre al instante
  con los datos de la cuenta y revalida contra el servidor en segundo plano.
- Un corte de red **no cierra la sesion**. Solo se borra si el servidor responde
  `401` (token invalido o cuenta bloqueada).
- La pantalla de acceso recuerda hasta 6 cuentas por app ("Continuar con"),
  rellena el ultimo email y permite olvidar una cuenta con la **x**.
  Las contrasenas nunca se guardan.

Claves de almacenamiento (por app):

| Clave | Contenido |
|---|---|
| `medicitas.token.paciente` / `.doctor` | JWT de sesion |
| `medicitas.session.paciente` / `.doctor` | Usuario, perfil y plan cacheados |
| `medicitas.accounts.paciente` / `.doctor` | Cuentas recordadas |
| `medicitas.lastEmail.paciente` / `.doctor` | Ultimo email usado |
| `medicitas.apiBase` | URL de la API elegida en "Mi perfil > Servidor" |

Para cambiar la duracion del token en el servidor:

```bash
MEDICITAS_TOKEN_TTL=2592000 npm run dev   # segundos (30 dias por defecto)
```

#### Notificaciones de chat

Los mensajes generan un aviso para quien los recibe (`type: 'message'`). El
usuario puede controlarlos sin salir de la app:

- **Mi perfil → Notificaciones**: interruptores para *Mensajes de chat* y
  *Citas y recordatorios*. Se guardan en el servidor (tabla `user_settings`),
  asi que valen para cualquier dispositivo. Si se desactivan, el servidor deja
  de crear ese tipo de aviso.
- **Contador separado**: la barra lateral muestra los avisos de chat en
  *Mensajes* y el resto en *Notificaciones* (paciente) o *Agenda* (doctor).
  En movil aparece un punto rojo sobre el icono de Mensajes.
- **Toast en vivo**: mientras la app esta abierta, un mensaje nuevo muestra un
  aviso flotante con el remitente y un enlace directo al chat (sondeo cada 30 s).
- **Leido automatico**: al abrir una conversacion se marcan como leidos sus
  avisos de chat, sin tocar los de citas.
- **Filtros** en Notificaciones: *Todas / Mensajes / Citas*.

API:

```http
GET  /api/notifications              -> { notifications, unread, unreadMessages }
POST /api/notifications/read         -> { ids?: number[], type?: 'message' }
GET  /api/notifications/settings     -> { settings: { messages, appointments } }
PUT  /api/notifications/settings     -> { messages?: bool, appointments?: bool }
```

Estos avisos son **dentro de la app**. Para notificaciones del sistema con la
app cerrada haria falta push real (FCM/APNs) y un servidor que las envie.

#### Notificaciones del sistema (Android)

Las APK publican avisos en la barra de Android, no solo el toast interno:

- **`@capacitor/local-notifications`** crea el canal `medicitas_messages_v1`
  (importancia alta, sonido propio `res/raw/medicitas_notification.wav`,
  icono `res/drawable/ic_stat_medicitas.xml`, color azul/violeta).
- En Android 13+ se pide el permiso `POST_NOTIFICATIONS`. En **Mi perfil →
  Notificaciones** aparece el estado y un boton **Activar** si falta.
- Mientras la app esta visible, el WebView publica el aviso al detectar el
  mensaje (sondeo cada 30 s) y muestra el toast.
- Al tocar la notificacion se abre la app en **Mensajes**.

**Con la app cerrada**: se incluye un servicio nativo en primer plano,
`MessagePollService`, que consulta la API cada 30 s y publica los mensajes
nuevos. Sobrevive al cambio de app y a cerrar desde recientes.

- Muestra una notificacion permanente de baja prioridad
  ("MediCitas · Avisos de mensajes activos"), obligatoria en Android para un
  servicio en primer plano.
- Tipo `remoteMessaging` (Android 14+) y permisos
  `FOREGROUND_SERVICE[_REMOTE_MESSAGING]`.
- Lee el token y la URL de la API de `SharedPreferences` (`CapacitorStorage`),
  que se sincronizan al iniciar sesion (`@capacitor/preferences`).
- Si la app esta en primer plano, no duplica el aviso (lo gestiona el WebView).
- Si la API responde `401`, deja de avisar hasta el siguiente inicio de sesion.

Limitaciones reales:

- Si **fuerzas la parada** desde Ajustes, el servicio se detiene hasta que
  vuelvas a abrir la app.
- Algunos fabricantes (Xiaomi/MIUI, Huawei...) matan servicios en segundo plano:
  desactiva la optimizacion de bateria para MediCitas en Ajustes.
- La API debe ser alcanzable desde el movil. Con `http://localhost:4000/api` y
  `adb reverse` solo funciona con el cable conectado; para uso real despliega
  la API y configura su URL en **Mi perfil → Servidor**.
- Para produccion a gran escala, FCM/APNs sigue siendo la opcion recomendada:
  el sondeo cada 30 s consume mas bateria que una push real.

#### Reconstruir tras tocar el codigo web

```bash
cd web-paciente
npm run build && npx cap sync android
cd android && ./gradlew assembleRelease
```

---

## Resetear la base de datos

```bash
npm run reset    # borra y regenera server/data/medicitas.db con los datos de ejemplo
```

---

## Documentos academicos

- `docs/PediatriLink_Poster.pdf`: poster de 90 x 120 cm para la VI TECNOFINGNOVA 2026.
- `docs/PediatriLink_Extenso.pdf` y `docs/PediatriLink_Extenso.docx`: extenso de
  14 paginas en formato carta, Arial 12, interlineado 1,5 y 20 referencias APA 7.
- `docs/DOCUMENTOS.md`: inventario de entregables, datos pendientes (docente
  tutor) y lista de verificacion para el envio.

El extenso se regenera con `python3 tools/generate-extenso.py` y el poster con
`node tools/build-poster.cjs`.
