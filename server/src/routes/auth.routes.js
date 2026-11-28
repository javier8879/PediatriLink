import express from 'express';
import { db } from '../db.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  publicUser,
  emailExists,
} from '../auth.js';
import {
  getPatientPlan,
  getDoctorPlan,
  COMPLETE_PROFILE_FIELDS,
  BASIC_SIGNUP,
} from '@medicitas/shared';
import { patientProfile, doctorProfile, serializeDoctor } from '../services.js';

const router = express.Router();

function coordinate(value, min, max) {
  const number = Number(value);
  return value !== '' && value !== null && value !== undefined && Number.isFinite(number) && number >= min && number <= max
    ? number
    : null;
}

const now = () => new Date().toISOString();

function sessionPayload(user) {
  return { token: signToken({ sub: user.id, role: user.role, plan: user.plan }), user: publicUser(user) };
}

/** Perfil completo segun rol, con los datos publicables. */
function buildProfile(user) {
  if (user.role === 'patient') {
    const p = patientProfile(user.id) || {};
    return {
      birthDate: p.birth_date || null,
      gender: p.gender || null,
      dni: p.dni || null,
      address: p.address || null,
      bloodType: p.blood_type || null,
      allergies: p.allergies || null,
      conditions: p.conditions || null,
      medications: p.medications || null,
      insurance: p.insurance || null,
      emergencyContactName: p.emergency_contact_name || null,
      emergencyContactPhone: p.emergency_contact_phone || null,
      notes: p.notes || null,
      verificationStatus: p.verification_status || 'pendiente',
      completedAt: p.completed_at || null,
    };
  }
  const d = doctorProfile(user.id) || {};
  return {
    specialty: d.specialty || null,
    subSpecialties: d.sub_specialties ? JSON.parse(d.sub_specialties) : [],
    licenseNumber: d.license_number || null,
    licenseIssuer: d.license_issuer || null,
    yearsExperience: d.years_experience ?? null,
    bio: d.bio || '',
    clinicName: d.clinic_name || '',
    clinicAddress: d.clinic_address || '',
    city: d.city || '',
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
    secondClinicAddress: d.second_clinic_address || '',
    languages: d.languages ? d.languages.split(',').filter(Boolean) : [],
    consultationPrice: d.consultation_price ?? 0,
    photoUrl: d.photo_url || '',
    verificationStatus: d.verification_status || 'pendiente',
    verifiedAt: d.verified_at || null,
    completedAt: d.completed_at || null,
  };
}

/* ------------------------------------------------------------------ */
/* Registro (paso 1: datos basicos -> plan basico)                      */
/* ------------------------------------------------------------------ */

router.post('/register', (req, res) => {
  const body = req.body || {};
  const role = body.role === 'doctor' ? 'doctor' : 'patient';
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim();
  const phone = String(body.phone || '').trim();

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ message: 'Introduce un email valido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'La contrasena debe tener al menos 6 caracteres.' });
  }
  if (fullName.length < 3) {
    return res.status(400).json({ message: 'Introduce tu nombre completo.' });
  }
  if (!phone) {
    return res.status(400).json({ message: 'Introduce un telefono de contacto.' });
  }
  if (emailExists(email)) {
    return res.status(409).json({ message: 'Ese email ya esta registrado. Inicia sesion.' });
  }

  if (role === 'patient' && !body.birthDate) {
    return res.status(400).json({ message: 'Indica tu fecha de nacimiento.' });
  }
  if (role === 'doctor' && !body.specialty) {
    return res.status(400).json({ message: 'Indica tu especialidad.' });
  }

  const ts = now();
  const info = db
    .prepare(
      `INSERT INTO users (role, email, password_hash, full_name, phone, plan, profile_complete, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'basico', 0, 'activo', ?, ?)`,
    )
    .run(role, email, hashPassword(password), fullName, phone, ts, ts);

  const userId = info.lastInsertRowid;

  if (role === 'patient') {
    db.prepare(
      `INSERT INTO patient_profiles (user_id, birth_date, verification_status) VALUES (?, ?, 'pendiente')`,
    ).run(userId, body.birthDate);
  } else {
    db.prepare(
      `INSERT INTO doctor_profiles (user_id, specialty, sub_specialties, languages, verification_status)
       VALUES (?, ?, '[]', '', 'pendiente')`,
    ).run(userId, body.specialty);
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  res.status(201).json({ ...sessionPayload(user), profile: buildProfile(user) });
});

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ message: 'Email o contrasena incorrectos.' });
  }
  if (user.status === 'bloqueado') {
    return res.status(403).json({ message: 'Tu cuenta esta bloqueada. Contacta con soporte.' });
  }
  res.json({ ...sessionPayload(user), profile: buildProfile(user) });
});

/* ------------------------------------------------------------------ */
/* Sesion actual                                                       */
/* ------------------------------------------------------------------ */

router.get('/me', requireAuth, (req, res) => {
  const user = req.user;
  const plan = user.role === 'doctor' ? getDoctorPlan(user.plan) : getPatientPlan(user.plan);
  res.json({
    user: publicUser(user),
    profile: buildProfile(user),
    plan,
    benefits: plan.benefits,
    requiredForCompletion:
      user.role === 'doctor'
        ? COMPLETE_PROFILE_FIELDS.doctor.required
        : COMPLETE_PROFILE_FIELDS.patient.required,
  });
});

/* ------------------------------------------------------------------ */
/* Paso 2: completar perfil -> plan completo                            */
/* ------------------------------------------------------------------ */

router.post('/complete-profile', requireAuth, (req, res) => {
  const user = req.user;
  const body = req.body || {};
  const role = user.role;
  const fields = role === 'doctor' ? COMPLETE_PROFILE_FIELDS.doctor : COMPLETE_PROFILE_FIELDS.patient;

  const missing = fields.required.filter((f) => {
    const value = body[f];
    return value === undefined || value === null || String(value).trim() === '';
  });
  if (missing.length) {
    const labels = {
      dni: 'DNI/NIE',
      address: 'Direccion',
      gender: 'Sexo',
      bloodType: 'Grupo sanguineo',
      licenseNumber: 'Numero de colegiacion',
      licenseIssuer: 'Colegio de emission',
      yearsExperience: 'Anos de experiencia',
      clinicName: 'Nombre de la clinica',
      clinicAddress: 'Direccion de la clinica',
    };
    return res.status(400).json({
      message: `Faltan datos obligatorios: ${missing.map((m) => labels[m] || m).join(', ')}.`,
      missing,
    });
  }

  const ts = now();

  if (role === 'patient') {
    db.prepare(
      `UPDATE patient_profiles SET
         dni = ?, address = ?, gender = ?, blood_type = ?,
         allergies = ?, conditions = ?, medications = ?, insurance = ?,
         emergency_contact_name = ?, emergency_contact_phone = ?, notes = ?,
         completed_at = ?, verification_status = 'verificado'
       WHERE user_id = ?`,
    ).run(
      body.dni, body.address, body.gender, body.bloodType,
      body.allergies || null, body.conditions || null, body.medications || null, body.insurance || null,
      body.emergencyContactName || null, body.emergencyContactPhone || null, body.notes || null,
      ts, user.id,
    );
  } else {
    const languages = Array.isArray(body.languages)
      ? body.languages.join(',')
      : String(body.languages || '').split(',').map((l) => l.trim()).filter(Boolean).join(',');
    db.prepare(
      `UPDATE doctor_profiles SET
         license_number = ?, license_issuer = ?, years_experience = ?,
         bio = ?, clinic_name = ?, clinic_address = ?, city = ?, latitude = ?, longitude = ?,
         second_clinic_address = ?, languages = ?, consultation_price = ?, completed_at = ?,
         verification_status = 'verificado', verified_at = ?
       WHERE user_id = ?`,
    ).run(
      body.licenseNumber, body.licenseIssuer, Number(body.yearsExperience) || 0,
      body.bio || '', body.clinicName, body.clinicAddress,
      body.city || null, coordinate(body.latitude, -90, 90), coordinate(body.longitude, -180, 180),
      body.secondClinicAddress || null, languages,
      Number(body.consultationPrice) || 0, ts, ts, user.id,
    );
  }

  db.prepare(
    `UPDATE users SET plan = 'completo', profile_complete = 1, updated_at = ? WHERE id = ?`,
  ).run(ts, user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  const plan = role === 'doctor' ? getDoctorPlan('completo') : getPatientPlan('completo');
  res.json({
    message: 'Perfil completado. Ya tienes todos los beneficios desbloqueados.',
    user: publicUser(updated),
    profile: buildProfile(updated),
    plan,
    benefits: plan.benefits,
  });
});

/* ------------------------------------------------------------------ */
/* Editar perfil                                                       */
/* ------------------------------------------------------------------ */

router.put('/me/profile', requireAuth, (req, res) => {
  const user = req.user;
  const body = req.body || {};
  const ts = now();

  if (body.fullName !== undefined || body.phone !== undefined || body.email !== undefined) {
    const fullName = body.fullName !== undefined ? String(body.fullName).trim() : user.full_name;
    const phone = body.phone !== undefined ? String(body.phone).trim() : user.phone;
    let email = user.email;
    if (body.email !== undefined) {
      email = String(body.email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ message: 'Email no valido.' });
      }
      const other = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(email, user.id);
      if (other) return res.status(409).json({ message: 'Ese email ya esta en uso.' });
    }
    if (fullName.length < 3) return res.status(400).json({ message: 'Nombre demasiado corto.' });
    db.prepare('UPDATE users SET full_name = ?, phone = ?, email = ?, updated_at = ? WHERE id = ?').run(
      fullName, phone, email, ts, user.id,
    );
  }

  if (user.role === 'patient') {
    const map = {
      birthDate: 'birth_date',
      gender: 'gender',
      dni: 'dni',
      address: 'address',
      bloodType: 'blood_type',
      allergies: 'allergies',
      conditions: 'conditions',
      medications: 'medications',
      insurance: 'insurance',
      emergencyContactName: 'emergency_contact_name',
      emergencyContactPhone: 'emergency_contact_phone',
      notes: 'notes',
    };
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(map)) {
      if (body[key] !== undefined) {
        sets.push(`${column} = ?`);
        values.push(body[key] === '' ? null : body[key]);
      }
    }
    if (sets.length) {
      values.push(user.id);
      db.prepare(`UPDATE patient_profiles SET ${sets.join(', ')} WHERE user_id = ?`).run(...values);
    }
  } else {
    const map = {
      specialty: 'specialty',
      licenseNumber: 'license_number',
      licenseIssuer: 'license_issuer',
      yearsExperience: 'years_experience',
      bio: 'bio',
      clinicName: 'clinic_name',
      clinicAddress: 'clinic_address',
      city: 'city',
      secondClinicAddress: 'second_clinic_address',
      photoUrl: 'photo_url',
    };
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(map)) {
      if (body[key] !== undefined) {
        sets.push(`${column} = ?`);
        values.push(body[key] === '' ? null : body[key]);
      }
    }
    if (body.languages !== undefined) {
      sets.push('languages = ?');
      values.push(
        Array.isArray(body.languages)
          ? body.languages.join(',')
          : String(body.languages).split(',').map((l) => l.trim()).filter(Boolean).join(','),
      );
    }
    if (body.consultationPrice !== undefined) {
      sets.push('consultation_price = ?');
      values.push(Number(body.consultationPrice) || 0);
    }
    for (const [key, column, min, max] of [
      ['latitude', 'latitude', -90, 90],
      ['longitude', 'longitude', -180, 180],
    ]) {
      if (body[key] !== undefined) {
        sets.push(`${column} = ?`);
        values.push(coordinate(body[key], min, max));
      }
    }
    if (sets.length) {
      values.push(user.id);
      db.prepare(`UPDATE doctor_profiles SET ${sets.join(', ')} WHERE user_id = ?`).run(...values);
    }
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: publicUser(updated), profile: buildProfile(updated) });
});

/* ------------------------------------------------------------------ */
/* Contrasena y referencia de campos                                   */
/* ------------------------------------------------------------------ */

router.post('/me/password', requireAuth, (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (next.length < 6) {
    return res.status(400).json({ message: 'La nueva contrasena debe tener al menos 6 caracteres.' });
  }
  if (!verifyPassword(current, req.user.password_hash)) {
    return res.status(400).json({ message: 'La contrasena actual no es correcta.' });
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(next),
    now(),
    req.user.id,
  );
  res.json({ message: 'Contrasena actualizada.' });
});

router.get('/signup-requirements/:role', (req, res) => {
  const role = req.params.role === 'doctor' ? 'doctor' : 'patient';
  res.json({
    basic: BASIC_SIGNUP[role],
    completion: COMPLETE_PROFILE_FIELDS[role],
    plan: role === 'doctor' ? getDoctorPlan('basico') : getPatientPlan('basico'),
    upgradedPlan: role === 'doctor' ? getDoctorPlan('completo') : getPatientPlan('completo'),
  });
});

export default router;
