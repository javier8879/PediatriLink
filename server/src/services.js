import { db } from './db.js';
import { getPatientPlan, getDoctorPlan } from '@medicitas/shared';

/* ------------------------------------------------------------------ */
/* Notificaciones                                                      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Preferencias de notificaciones                                      */
/* ------------------------------------------------------------------ */

export function getNotificationSettings(userId) {
  const row = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId);
  return {
    messages: row ? !!row.notify_messages : true,
    appointments: row ? !!row.notify_appointments : true,
  };
}

export function updateNotificationSettings(userId, patch = {}) {
  const current = getNotificationSettings(userId);
  const next = {
    messages:
      patch.messages === undefined ? current.messages : Boolean(patch.messages),
    appointments:
      patch.appointments === undefined ? current.appointments : Boolean(patch.appointments),
  };

  db.prepare(
    `INSERT INTO user_settings (user_id, notify_messages, notify_appointments, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       notify_messages = excluded.notify_messages,
       notify_appointments = excluded.notify_appointments,
       updated_at = excluded.updated_at`,
  ).run(
    userId,
    next.messages ? 1 : 0,
    next.appointments ? 1 : 0,
    new Date().toISOString(),
  );

  return next;
}

function settingsAllows(userId, type) {
  const settings = getNotificationSettings(userId);
  return type === 'message' ? settings.messages : settings.appointments;
}

export function notify(userId, { title, body = '', type = 'info', link = null }) {
  // Si el usuario desactivo ese tipo de aviso no se crea la notificacion.
  if (!settingsAllows(userId, type)) return null;

  const stmt = db.prepare(
    `INSERT INTO notifications (user_id, title, body, type, link, read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
  );
  stmt.run(userId, title, body, type, link, new Date().toISOString());
  return true;
}

export function markNotificationsRead(userId, { ids = null, type = null } = {}) {
  if (Array.isArray(ids) && ids.length) {
    const placeholders = ids.map(() => '?').join(',');
    db.prepare(
      `UPDATE notifications SET read = 1 WHERE user_id = ? AND id IN (${placeholders})`,
    ).run(userId, ...ids.map(Number));
    return;
  }
  if (type) {
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND type = ?').run(
      userId,
      type,
    );
    return;
  }
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(userId);
}

export function listNotifications(userId, limit = 40) {
  return db
    .prepare(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    )
    .all(userId, limit)
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.type,
      link: n.link,
      read: !!n.read,
      createdAt: n.created_at,
    }));
}

/* ------------------------------------------------------------------ */
/* Planes                                                              */
/* ------------------------------------------------------------------ */

export function planLimits(role, plan) {
  return role === 'doctor' ? getDoctorPlan(plan).limits : getPatientPlan(plan).limits;
}

/* ------------------------------------------------------------------ */
/* Agenda: calculo de huecos libres                                    */
/* ------------------------------------------------------------------ */

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};

const toHHMM = (minutes) => {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const ISO_WEEKDAY = (iso) => new Date(`${iso}T00:00:00`).getDay();

export function getOccupiedSlots(doctorId, fromISO, toISO) {
  return db
    .prepare(
      `SELECT date, start_time, end_time FROM appointments
       WHERE doctor_id = ? AND date BETWEEN ? AND ?
         AND status IN ('pendiente','confirmada')`,
    )
    .all(doctorId, fromISO, toISO);
}

export function getTimeOff(doctorId, fromISO, toISO) {
  return db
    .prepare(
      `SELECT * FROM doctor_time_off WHERE doctor_id = ? AND date BETWEEN ? AND ?`,
    )
    .all(doctorId, fromISO, toISO);
}

export function activeAppointmentsOn(doctorId, dateISO) {
  return db
    .prepare(
      `SELECT COUNT(*) AS n FROM appointments
       WHERE doctor_id = ? AND date = ? AND status IN ('pendiente','confirmada')`,
    )
    .get(doctorId, dateISO).n;
}

/**
 * Devuelve los huecos de un doctor en un rango de fechas.
 * Respeta: plantilla semanal, ausencias, citas ocupadas y limite diario del plan.
 */
export function computeSlots(doctorId, fromISO, toISO) {
  const doctor = db.prepare('SELECT * FROM users WHERE id = ?').get(doctorId);
  if (!doctor) return [];

  const limits = planLimits('doctor', doctor.plan);
  const templates = db
    .prepare(
      'SELECT * FROM doctor_availability WHERE doctor_id = ? AND active = 1 ORDER BY weekday, start_time',
    )
    .all(doctorId);
  if (!templates.length) return [];

  const occupied = getOccupiedSlots(doctorId, fromISO, toISO);
  const timeOff = getTimeOff(doctorId, fromISO, toISO);

  const out = [];
  const cursor = new Date(`${fromISO}T00:00:00`);
  const end = new Date(`${toISO}T00:00:00`);

  while (cursor <= end) {
    const iso = cursor.toISOString().slice(0, 10);
    const weekday = ISO_WEEKDAY(iso);
    const dayTemplates = templates.filter((t) => t.weekday === weekday);
    const dayOff = timeOff.filter((t) => t.date === iso);
    const dayOccupied = occupied.filter((a) => a.date === iso);
    const bookedToday = activeAppointmentsOn(doctorId, iso);

    for (const tpl of dayTemplates) {
      const minutes = Math.max(tpl.slot_minutes || 60, limits.slotMinutes);
      const start = toMinutes(tpl.start_time);
      const endTime = toMinutes(tpl.end_time);

      for (let m = start; m + minutes <= endTime; m += minutes) {
        const slotStart = toHHMM(m);
        const slotEnd = toHHMM(m + minutes);

        const inTimeOff = dayOff.some((off) => {
          const offStart = off.start_time ? toMinutes(off.start_time) : 0;
          const offEnd = off.end_time ? toMinutes(off.end_time) : 24 * 60;
          return m < offEnd && m + minutes > offStart;
        });
        if (inTimeOff) continue;

        const taken = dayOccupied.some(
          (a) =>
            toMinutes(a.start_time) < m + minutes &&
            toMinutes(a.end_time) > m,
        );
        if (taken) continue;

        out.push({
          date: iso,
          time: slotStart,
          endTime: slotEnd,
          minutes,
          available: bookedToday < limits.maxAppointmentsPerDay,
          reason: bookedToday >= limits.maxAppointmentsPerDay ? 'limite_diario' : null,
        });
      }
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Vistas / serializacion                                              */
/* ------------------------------------------------------------------ */

export function patientProfile(userId) {
  return db.prepare('SELECT * FROM patient_profiles WHERE user_id = ?').get(userId);
}

export function doctorProfile(userId) {
  return db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(userId);
}

export function serializeDoctor(user, includeProfile = true) {
  const profile = includeProfile ? doctorProfile(user.id) : null;
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    plan: user.plan,
    profileComplete: !!user.profile_complete,
    verificationStatus: profile?.verification_status || 'pendiente',
    specialty: profile?.specialty || null,
    subSpecialties: profile?.sub_specialties ? JSON.parse(profile.sub_specialties) : [],
    yearsExperience: profile?.years_experience ?? null,
    bio: profile?.bio || '',
    clinicName: profile?.clinic_name || '',
    clinicAddress: profile?.clinic_address || '',
    city: profile?.city || '',
    latitude: profile?.latitude ?? null,
    longitude: profile?.longitude ?? null,
    secondClinicAddress: profile?.second_clinic_address || '',
    languages: profile?.languages ? profile.languages.split(',').map((l) => l.trim()).filter(Boolean) : [],
    consultationPrice: profile?.consultation_price ?? 0,
    rating: profile?.rating ?? 0,
    reviewCount: profile?.review_count ?? 0,
    photoUrl: profile?.photo_url || '',
    videoCall: getDoctorPlan(user.plan).limits.videoCall,
    chat: getDoctorPlan(user.plan).limits.chat,
    limits: getDoctorPlan(user.plan).limits,
    createdAt: user.created_at,
  };
}

/**
 * Lo que un doctor puede ver de un paciente depende del nivel de registro
 * del paciente: si es basico, el historial medico queda oculto.
 */
export function serializePatientForDoctor(patient, viewerDoctorPlan) {
  const profile = patientProfile(patient.id);
  const full = patient.plan === 'completo';
  const age = profile?.birth_date
    ? Math.floor(
        (Date.now() - new Date(`${profile.birth_date}T00:00:00`).getTime()) /
          (365.25 * 24 * 3600 * 1000),
      )
    : null;

  return {
    id: patient.id,
    fullName: patient.full_name,
    plan: patient.plan,
    profileComplete: !!patient.profile_complete,
    restricted: !full,
    restrictedReason: full
      ? null
      : 'El paciente se registro con datos basicos: no se comparten historial medico ni contactos completos.',
    phone: full ? patient.phone : maskPhone(patient.phone),
    email: full ? patient.email : maskEmail(patient.email),
    birthDate: full ? profile?.birth_date : null,
    age: full ? age : age ? `~${Math.floor(age / 5) * 5}+` : null,
    gender: full ? profile?.gender : null,
    dni: full ? profile?.dni : null,
    address: full ? profile?.address : null,
    bloodType: full ? profile?.blood_type : null,
    allergies: full ? profile?.allergies : null,
    conditions: full ? profile?.conditions : null,
    medications: full ? profile?.medications : null,
    insurance: full ? profile?.insurance : null,
    emergencyContact: full
      ? {
          name: profile?.emergency_contact_name || null,
          phone: profile?.emergency_contact_phone || null,
        }
      : null,
    canSeeMedicalRecord: full,
    viewerPlan: viewerDoctorPlan,
  };
}

function maskPhone(phone = '') {
  if (!phone) return '-';
  if (phone.length <= 4) return '*'.repeat(phone.length);
  return `${'*'.repeat(Math.max(phone.length - 4, 0))}${phone.slice(-4)}`;
}

function maskEmail(email = '') {
  if (!email || !email.includes('@')) return '-';
  const [user, domain] = email.split('@');
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(user.length - 2, 1))}@${domain}`;
}

/* ------------------------------------------------------------------ */
/* Consultorios                                                        */
/* ------------------------------------------------------------------ */

export function serializeRoom(room) {
  if (!room) return null;
  return {
    id: room.id,
    name: room.name,
    site: room.site,
    floor: room.floor || null,
    specialty: room.specialty || null,
    capacity: room.capacity || 1,
    active: !!room.active,
  };
}

export function getRoom(id) {
  return db.prepare('SELECT * FROM rooms WHERE id = ?').get(Number(id));
}

export function listRooms({ includeInactive = false } = {}) {
  const where = includeInactive ? '' : 'WHERE active = 1';
  return db
    .prepare(`SELECT * FROM rooms ${where} ORDER BY site, name`)
    .all()
    .map(serializeRoom);
}

export function isRoomFree(roomId, date, startTime, endTime, excludeAppointmentId = null) {
  const clash = db
    .prepare(
      `SELECT 1 AS busy FROM appointments
       WHERE room_id = ? AND date = ? AND id != ?
         AND status IN ('pendiente', 'confirmada')
         AND start_time < ? AND end_time > ?
       LIMIT 1`,
    )
    .get(Number(roomId), date, Number(excludeAppointmentId) || 0, endTime, startTime);
  return !clash;
}

/**
 * Asigna dinamicamente el consultorio mas adecuado a una cita confirmada:
 * primero la sede y la especialidad del pediatra, luego cualquiera libre.
 * Devuelve el consultorio asignado o null si no hay ninguno libre.
 */
export function assignRoomForAppointment(appointment) {
  if (!appointment) return null;
  if (appointment.mode === 'video') return null;

  const current = appointment.room_id ? getRoom(appointment.room_id) : null;
  if (
    current &&
    current.active &&
    isRoomFree(current.id, appointment.date, appointment.start_time, appointment.end_time, appointment.id)
  ) {
    return serializeRoom(current);
  }

  const profile = doctorProfile(appointment.doctor_id);
  const rooms = db
    .prepare(
      `SELECT * FROM rooms
       WHERE active = 1
       ORDER BY
         CASE WHEN site = ? THEN 0 ELSE 1 END,
         CASE WHEN specialty = ? THEN 0 ELSE 1 END,
         name`,
    )
    .all(profile?.clinic_name || '', profile?.specialty || '');

  for (const room of rooms) {
    if (isRoomFree(room.id, appointment.date, appointment.start_time, appointment.end_time, appointment.id)) {
      db.prepare('UPDATE appointments SET room_id = ?, updated_at = ? WHERE id = ?').run(
        room.id,
        new Date().toISOString(),
        appointment.id,
      );
      return serializeRoom(room);
    }
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Citas                                                               */
/* ------------------------------------------------------------------ */

export function serializeAppointment(row, { withPatient = false, withDoctor = false } = {}) {
  const base = {
    id: row.id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    mode: row.mode,
    status: row.status,
    reason: row.reason,
    price: row.price,
    createdAt: row.created_at,
    cancelledBy: row.cancelled_by,
    cancelReason: row.cancel_reason,
    room: row.room_id ? serializeRoom(getRoom(row.room_id)) : null,
  };
  if (withPatient) {
    const patient = db.prepare('SELECT * FROM users WHERE id = ?').get(row.patient_id);
    base.patient = patient ? serializePatientForDoctor(patient) : null;
  }
  if (withDoctor) {
    const doctor = db.prepare('SELECT * FROM users WHERE id = ?').get(row.doctor_id);
    base.doctor = doctor ? serializeDoctor(doctor) : null;
  }
  return base;
}

export function getNotes(appointmentId) {
  const row = db
    .prepare('SELECT * FROM appointment_notes WHERE appointment_id = ?')
    .get(appointmentId);
  if (!row) return null;
  return {
    diagnosis: row.diagnosis,
    prescription: row.prescription,
    privateNote: row.private_note,
    updatedAt: row.updated_at,
  };
}

export function getRatingFor(appointmentId) {
  return db
    .prepare('SELECT * FROM reviews WHERE appointment_id = ?')
    .get(appointmentId);
}
