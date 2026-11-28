# PediatriLink

## Sistema de Gestión de Citas Médicas Pediátricas con Asignación Dinámica

**Documento de resumen del proyecto**  
Última actualización: 24 de noviembre de 2026

---

## 1. Resumen del proyecto

### Título

**PediatriLink: Sistema de Gestión de Citas Médicas Pediátricas con Asignación
Dinámica.**

### Objetivo

Desarrollar un sistema web que automatice el agendamiento de citas pediátricas,
permitiendo a los médicos aceptar consultas según su especialidad y
disponibilidad, gestionando simultáneamente la asignación de **consultorios** y
horarios específicos.

### Fundamentos teóricos

El proyecto se sustenta en:

1. **Modelo de Aceptación de Tecnología (TAM)** de Davis, Bagozzi y Warshaw
   (1989): la utilidad percibida y la facilidad de uso explican la adopción de
   la plataforma por familias y pediatras.
2. **Teoría de colas** aplicada a la gestión de turnos en salud: capacidad de
   atención por franja, prioridades de espera y control de la demanda.
3. **Modelo de agendamiento dinámico**: regula la oferta y la demanda de citas
   mediante reglas de clasificación de pacientes, disponibilidad del pediatra y
   asignación de consultorios.

### Metodología

- Enfoque de **investigación cualitativa descriptiva** para el análisis de
  requisitos.
- Metodología ágil **Scrum** para el desarrollo iterativo.
- Arquitectura **cliente-servidor** con tecnologías web modernas.
- Pruebas funcionales de **caja negra** para validar los escenarios de
  agendamiento.

### Resultados esperados

- Reducir el tiempo de procesamiento de citas de **10–15 minutos a 2–3 minutos**.
- Eliminar errores de registro manual.
- Proporcionar **transparencia en tiempo real** sobre la disponibilidad de
  médicos y consultorios mediante un **panel administrativo**.

### Palabras clave

Sistema de citas médicas; pediatría; agendamiento dinámico; gestión de
consultorios; asignación por especialidad.

---

## 2. Alcance funcional

### 2.1 Portal de Familias

- Registro por niveles: perfil **Básico** y perfil **Completo**.
- Gestión del menor: datos personales, alergias, medicación, seguro y contacto
  de emergencia.
- Búsqueda de pediatras por especialidad y disponibilidad.
- Reserva presencial o por videoconsulta, con motivo de consulta.
- Confirmación, cancelación, reprogramación y lista de espera.
- Historial de citas, informes y recetas.
- Chat con el pediatra y reseñas (plan Completo).
- Notificaciones de citas y mensajes.

### 2.2 Portal del Pediatra

- Agenda con filtros y acciones: confirmar, rechazar, completar, no asistió.
- Horario semanal y ausencias.
- Notas clínicas: diagnóstico, receta y nota privada.
- Lista de pacientes con privacidad según el plan de la familia.
- Métricas de actividad, ingresos y reputación.

### 2.3 Asignación dinámica de consultorios (núcleo del proyecto)

El flujo objetivo es:

1. La familia solicita una cita con un pediatra y una especialidad.
2. El pediatra acepta la solicitud según su disponibilidad.
3. El sistema busca un **consultorio libre** en la fecha y franja solicitadas,
   compatible con la especialidad y la sede.
4. Si hay varios, aplica reglas de asignación (especialidad, cercanía, carga).
5. Si no hay consultorio libre, la cita queda en espera o se ofrece otro horario.
6. La familia y el pediatra ven el consultorio asignado en la cita.
7. El panel administrativo muestra en tiempo real la ocupación de consultorios
   y la disponibilidad de los médicos.

**Estado en el prototipo**: implementado. Al confirmar una cita presencial, el
sistema busca un consultorio libre compatible con la sede y la especialidad del
pediatra, lo asigna y lo muestra a la familia y al pediatra. Si no hay
consultorio libre, la cita se confirma sin consultorio y queda marcada para
reasignación desde el panel.

### 2.4 Panel administrativo (implementado)

Acceso: `/admin/` con la clave `pediatrilink-admin` (configurable con
`MEDICITAS_ADMIN_KEY`).

- Alta y edición de consultorios (sede, planta, especialidad, equipamiento).
- Mapa de ocupación por fecha y franja.
- Asignación manual o automática de consultorio a una cita.
- Disponibilidad en tiempo real de pediatras y consultorios.
- Gestión de especialidades y sedes.
- Indicadores: ocupación y citas del día.
- Los bloqueos puntuales (`room_blocks`) quedan para la siguiente iteración.

---

## 3. Aplicación de los fundamentos teóricos

### 3.1 TAM (utilidad percibida y facilidad de uso)

| Constructo | Cómo se aplica |
|---|---|
| Utilidad percibida | Reserva en 2–3 minutos, recordatorios, historial e informes centralizados. |
| Facilidad de uso | Dos portales separados, navegación inferior en móvil, cuentas demo y formularios guiados. |
| Actitud hacia el uso | Planes gratuitos, transparencia de disponibilidad y confirmación inmediata. |

### 3.2 Teoría de colas

- Capacidad diaria por pediatra según su plan (3 o 20 citas/día).
- Duración de hueco (60 min Básico / 15 min Completo).
- Lista de espera con prioridad preferente/estándar.
- Ventana de reserva (7 o 90 días) para regular la demanda.
- Cálculo de huecos a partir de la plantilla semanal, ausencias y citas ocupadas.

### 3.3 Agendamiento dinámico

- Reglas de clasificación: plan de la familia, prioridad de espera, especialidad.
- Oferta variable: disponibilidad del pediatra y consultorios libres.
- Asignación de consultorio en el momento de la confirmación.
- Reasignación si hay cancelaciones o bloqueos.

---

## 4. Arquitectura

```
┌──────────────────────┐   ┌──────────────────────┐   ┌──────────────────────┐
│  Portal de Familias  │   │  Portal del Pediatra │   │ Panel administrativo │
│  React + Vite        │   │  React + Vite        │   │  React + Vite        │
│  Capacitor (APK)     │   │  Capacitor (APK)     │   │                      │
└──────────┬───────────┘   └──────────┬───────────┘   └──────────┬───────────┘
           │                           │                           │
           └───────────────────────────┼───────────────────────────┘
                                       ▼
                         ┌─────────────────────────────┐
                         │  API REST (Express)         │
                         │  JWT + scrypt               │
                         │  Reglas de plan y agenda    │
                         │  Asignación de consultorios │
                         └──────────────┬──────────────┘
                                        ▼
                         ┌─────────────────────────────┐
                         │  SQLite (better-sqlite3)    │
                         │  users, perfiles, citas,    │
                         │  consultorios, notas, chat  │
                         └─────────────────────────────┘
```

### Stack implementado

- **Backend**: Node.js 20, Express 4, SQLite, JWT HS256 con `crypto`,
  contraseñas con `scrypt`.
- **Frontend**: React 18, Vite 5, React Router (HashRouter), CSS propio.
- **Compartido**: `packages/shared` (planes, cliente API, tema, iconos, sesión,
  cuentas demo).
- **Android**: Capacitor 8, dos proyectos nativos y APK firmadas.
- **Notificaciones**: `@capacitor/local-notifications` + servicio nativo en
  primer plano.

### Modelo de datos actual

- `users` (familia/pediatra), `patient_profiles`, `doctor_profiles`.
- `appointments` (con `room_id`), `appointment_notes`, `reviews`.
- `rooms` (consultorios), `doctor_availability`, `doctor_time_off`,
  `waiting_requests`.
- `messages`, `notifications`, `user_settings`.

### Modelo de datos de consultorios (implementado)

```
rooms(id, name, site, floor, specialty, capacity, active, created_at)
appointments.room_id -> rooms(id)      -- migracion aditiva
room_blocks(...)                       -- siguiente iteracion
```

---

## 5. Roles

| Rol | Descripción |
|---|---|
| **Familia / tutor** | Gestiona la cuenta del menor y las citas. |
| **Paciente pediátrico** | Menor atendido; en el prototipo, una cuenta familiar = un niño/a. |
| **Pediatra** | Acepta consultas, publica disponibilidad y registra informes. |
| **Administración** | Gestiona consultorios, sedes, especialidades y ocupación del día. |

---

## 6. Planes

| | Básico | Completo |
|---|---|---|
| Coste | Gratuito | Gratuito |
| Registro | Rápido | Verificado |
| Ventana de reserva | 7 días | 90 días |
| Citas activas | 2 | 10 |
| Cancelación | 24 h | 2 h |
| Historial | 3 meses | 12 meses |
| Videoconsulta | No | Sí |
| Chat | No | Sí |
| Reseñas | No | Sí |
| Recordatorios | Email | Email, SMS y push |
| Historial médico visible | No | Sí |

---

## 7. Privacidad y seguridad

- Contraseñas con `scrypt` y salt; nunca en claro.
- JWT con caducidad de 30 días y renovación deslizante.
- Control de acceso por rol.
- Enmascarado de contacto e historial según el plan familiar.
- Notas privadas del pediatra no visibles para la familia.
- Para producción: consentimiento del tutor, cifrado en reposo, auditoría de
  accesos y cumplimiento RGPD/LOPDGDD.

---

## 8. Metodología y pruebas

- **Scrum**: iteraciones de registro, agenda, reserva, informes, notificaciones
  y APK.
- **Caja negra**: batería de 32 pruebas de API (`npm run test:api`) y pruebas de
  interfaz con navegador headless.
- Escenarios cubiertos: registro, login, perfiles por niveles, búsqueda,
  disponibilidad, reserva, confirmación, cancelación, reprogramación, notas,
  chat, notificaciones y privacidad.

---

## 9. Despliegue

- **Web** publicada en InfinityFree (actualizada el 24/11/2026):
  - Landing: `https://implantacion-sistemas.infinityfreeapp.com/medicitas/`
  - Familias: `.../medicitas/paciente/`
  - Pediatras: `.../medicitas/doctor/`
  - Administracion: `.../medicitas/admin/` (clave `pediatrilink-admin`)
- **API** Node.js/SQLite expuesta con un túnel HTTPS de Cloudflare:
  `https://defeat-cut-chest-logs.trycloudflare.com/api`.
- InfinityFree es PHP/MySQL y aplica un desafío JavaScript anti-bot; no puede
  ejecutar el backend Node ni atender al servicio nativo de notificaciones.
- Para una URL fija de producción se necesita un host Node/VPS o un dominio con
  túnel nombrado de Cloudflare.
- APK firmadas: `dist-android/medicitas-paciente.apk` y
  `dist-android/medicitas-doctor.apk`.

---

## 10. Estado y siguiente iteración

### Implementado

- Registro por niveles y planes.
- Búsqueda de pediatras y ficha profesional.
- Agenda, huecos, reserva, cancelación, reprogramación y lista de espera.
- Informes clínicos y recetas.
- Chat, videoconsulta y reseñas (plan Completo).
- Privacidad por plan.
- Notificaciones in-app y Android.
- Dos APK firmadas.
- **Consultorios**: CRUD, sedes, plantas y especialidades.
- **Asignación dinámica** de consultorio al confirmar una cita presencial.
- **Panel administrativo** con ocupación del día, asignación manual y CRUD de
  consultorios.

### Siguiente iteración

1. Reasignación automática ante cancelaciones/bloqueos (`room_blocks`).
2. Métricas de ocupación y tiempos de espera.
3. Multi-hijo y separación tutor ↔ paciente.
4. Triaje pediátrico y calendario vacunal.
5. URL fija de producción para la API.

---

## 11. Cuentas de demostración

Contraseña para todas: **`demo1234`**

### Familias (el email es del tutor; el paciente es el menor)

| Menor | Edad | Tutor/a | Email | Plan |
|---|---|---|---|---|
| Lucía López Prieto | 8 | Ana López | `ana.lopez@correo.es` | Completo |
| Hugo Méndez Gil | 4 | Carlos Méndez | `carlos.mendez@correo.es` | Básico |
| Valeria Durán Nieto | 12 | Marta Durán | `marta.duran@correo.es` | Completo |

### Pediatras

| Profesional | Especialidad | Email | Plan |
|---|---|---|---|
| Dra. Elena Ruiz Alonso | Pediatría general | `elena.ruiz@clinicademo.es` | Completo |
| Dr. Marco Navarro Serra | Neumología pediátrica | `marco.navarro@clinicademo.es` | Completo |
| Dra. Sofía Delgado Lara | Pediatría general | `sofia.delgado@clinicademo.es` | Básico |
| Dr. Iván Torres Mena | Dermatología pediátrica | `ivan.torres@clinicademo.es` | Completo |
| Dra. Lucía Fernández Cano | Endocrinología pediátrica | `lucia.fernandez@clinicademo.es` | Básico |

---

## 12. Cómo ejecutar

```bash
cd medicitas
npm install
npm run reset      # datos de ejemplo pediátricos
npm run dev        # API + portal de familias + portal de pediatras
```

- API: `http://localhost:4000`
- Web familias: `http://localhost:4000/paciente/`
- Web pediatras: `http://localhost:4000/doctor/`
- Panel administrativo: `http://localhost:4000/admin/` (clave `pediatrilink-admin`)

APK:

```bash
VITE_API_URL="https://tu-api.example/api" npm run android:apk
npm run android:install
```

---

## 13. Conclusión

PediatriLink integra agendamiento pediátrico, disponibilidad de especialistas y
asignación dinámica de consultorios en una sola plataforma. El prototipo valida
el flujo completo de registro, reserva, consulta, informe y notificación, e
incorpora el módulo de consultorios y el panel administrativo con la ocupación
del día. La validación funcional superó los 32 escenarios de caja negra; la
siguiente etapa es un piloto con usuarios reales para medir tiempos y
satisfacción.

## 14. Documentos académicos

- `docs/PediatriLink_Poster.pdf`: póster de 90 × 120 cm, una página, con la
  plantilla oficial de la VI TECNOFINGNOVA 2026 y los módulos 1–7 más
  referencias.
- `docs/PediatriLink_Extenso.docx` y `docs/PediatriLink_Extenso.pdf`: extenso de
  14 páginas en carta, Arial 12, interlineado 1,5, márgenes de 2,5 cm, sangría
  de 1,27 cm y 20 referencias en APA 7.
- `docs/DOCUMENTOS.md`: inventario de entregables, datos pendientes y lista de
  verificación para el envío.
