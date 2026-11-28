import { db } from './db.js';
import { hashPassword } from './auth.js';

const RESET = process.argv.includes('--reset');
const PASSWORD = 'demo1234';

const ts = () => new Date().toISOString();

function createUser({ role, email, password, fullName, phone, plan = 'basico', status = 'activo' }) {
  const exists = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (exists) return exists;
  const t = ts();
  const info = db
    .prepare(
      `INSERT INTO users (role, email, password_hash, full_name, phone, plan, profile_complete, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(role, email, hashPassword(password), fullName, phone, plan, plan === 'completo' ? 1 : 0, status, t, t);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
}

function createPatientProfile(user, data) {
  const t = ts();
  db.prepare(
    `INSERT OR REPLACE INTO patient_profiles
      (user_id, birth_date, gender, dni, address, blood_type, allergies, conditions, medications, insurance,
       emergency_contact_name, emergency_contact_phone, notes, completed_at, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    user.id,
    data.birthDate || null,
    data.gender || null,
    data.dni || null,
    data.address || null,
    data.bloodType || null,
    data.allergies || null,
    data.conditions || null,
    data.medications || null,
    data.insurance || null,
    data.emergencyContactName || null,
    data.emergencyContactPhone || null,
    data.notes || null,
    data.complete ? t : null,
    data.complete ? 'verificado' : 'pendiente',
  );
}

function createDoctorProfile(user, data) {
  const t = ts();
  db.prepare(
    `INSERT OR REPLACE INTO doctor_profiles
      (user_id, specialty, sub_specialties, license_number, license_issuer, years_experience, bio,
       clinic_name, clinic_address, city, latitude, longitude, second_clinic_address, languages,
       consultation_price, rating, review_count, photo_url, completed_at, verification_status, verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    user.id,
    data.specialty,
    JSON.stringify(data.subSpecialties || []),
    data.licenseNumber || null,
    data.licenseIssuer || null,
    data.yearsExperience ?? null,
    data.bio || '',
    data.clinicName || '',
    data.clinicAddress || '',
    data.city || '',
    data.latitude ?? null,
    data.longitude ?? null,
    data.secondClinicAddress || null,
    (data.languages || []).join(','),
    data.consultationPrice ?? 0,
    data.rating ?? 0,
    data.reviewCount ?? 0,
    data.photoUrl || '',
    data.complete ? t : null,
    data.complete ? 'verificado' : 'pendiente',
    data.complete ? t : null,
  );
}

function createAvailability(doctorId, { slotMinutes = 30, days = [1, 2, 3, 4, 5], blocks = [['09:00', '13:00'], ['16:00', '19:00']] } = {}) {
  const stmt = db.prepare(
    `INSERT INTO doctor_availability (doctor_id, weekday, start_time, end_time, slot_minutes, active)
     VALUES (?, ?, ?, ?, ?, 1)`,
  );
  for (const weekday of days) {
    for (const [start, end] of blocks) {
      stmt.run(doctorId, weekday, start, end, slotMinutes);
    }
  }
}

function seedAppointments(users) {
  const offset = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const insert = db.prepare(
    `INSERT INTO appointments (patient_id, doctor_id, date, start_time, end_time, mode, status, reason, price, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertNote = db.prepare(
    `INSERT INTO appointment_notes (appointment_id, doctor_id, diagnosis, prescription, private_note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertReview = db.prepare(
    `INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertNotif = db.prepare(
    `INSERT INTO notifications (user_id, title, body, type, link, read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );

  const rows = [
    // familia completa -> pediatra completa, revisión ya realizada
    {
      patient: 'ana', doctor: 'elena', date: offset(-12), time: '10:00', end: '10:30',
      status: 'completada', mode: 'presencial', reason: 'Revisión de niño sano (8 años)', price: 40, roomName: 'Alameda 1',
      diagnosis: 'Crecimiento y desarrollo adecuados',
      prescription: 'Vacuna tetravalente según calendario. Sin tratamiento.',
      private: 'Peso y talla en percentil 50.', rating: 5,
      comment: 'Muy cercana y explicó todo con paciencia.',
    },
    // familia básica -> pediatra básica, cita pendiente
    {
      patient: 'carlos', doctor: 'sofia', date: offset(3), time: '09:00', end: '10:00',
      status: 'pendiente', mode: 'presencial', reason: 'Fiebre de 38,5 °C desde ayer', price: 35,
    },
    // familia completa -> neumología pediátrica, videoconsulta pendiente
    {
      patient: 'ana', doctor: 'marco', date: offset(5), time: '09:00', end: '09:30',
      status: 'pendiente', mode: 'video', reason: 'Seguimiento de asma: tos seca y sibilancias', price: 0,
    },
    // familia completa -> dermatología pediátrica, cita confirmada
    {
      patient: 'marta', doctor: 'ivan', date: offset(2), time: '16:00', end: '16:30',
      status: 'confirmada', mode: 'presencial', reason: 'Dermatitis atópica en brazos', price: 50, roomName: 'Piel Sana 1',
    },
    // familia básica -> pediatría general, histórico
    {
      patient: 'carlos', doctor: 'elena', date: offset(-25), time: '11:00', end: '11:30',
      status: 'completada', mode: 'presencial', reason: 'Otitis media', price: 40, roomName: 'Alameda 2',
      diagnosis: 'Otitis media aguda',
      prescription: 'Amoxicilina 250 mg/5 ml cada 8 h durante 7 días',
      private: 'Revisar en 10 días si persiste.',
    },
    // familia completa -> endocrinología pediátrica, histórico
    {
      patient: 'marta', doctor: 'lucia', date: offset(-40), time: '10:00', end: '11:00',
      status: 'completada', mode: 'presencial', reason: 'Control de crecimiento y pubertad', price: 45, roomName: 'Endocrino 1',
      diagnosis: 'Desarrollo puberal normal',
      prescription: 'Ninguna. Control en 6 meses.',
      rating: 4, comment: 'Muy profesional, resolvió nuestras dudas.',
    },
    // dos citas de hoy para el panel administrativo
    {
      patient: 'marta', doctor: 'ivan', date: offset(0), time: '10:00', end: '10:30',
      status: 'confirmada', mode: 'presencial', reason: 'Revisión de dermatitis atópica', price: 50,
      roomName: 'Piel Sana 1',
    },
    {
      patient: 'carlos', doctor: 'sofia', date: offset(0), time: '12:00', end: '13:00',
      status: 'pendiente', mode: 'presencial', reason: 'Control de fiebre', price: 35,
    },
  ];

  for (const r of rows) {
    const created = new Date(`${r.date}T08:00:00Z`).toISOString();
    const info = insert.run(
      users[r.patient].id,
      users[r.doctor].id,
      r.date,
      r.time,
      r.end,
      r.mode,
      r.status,
      r.reason,
      r.price,
      created,
      created,
    );
    const apptId = info.lastInsertRowid;

    if (r.roomName) {
      const room = db.prepare('SELECT id FROM rooms WHERE name = ?').get(r.roomName);
      if (room) {
        db.prepare('UPDATE appointments SET room_id = ? WHERE id = ?').run(room.id, apptId);
      }
    }

    if (r.diagnosis) {
      insertNote.run(apptId, users[r.doctor].id, r.diagnosis, r.prescription, r.private || '', created, created);
    }
    if (r.rating) {
      insertReview.run(apptId, users[r.patient].id, users[r.doctor].id, r.rating, r.comment, created);
    }
  }

  // Recalcular valoracion de los doctores a partir de las resenas reales
  const doctors = db.prepare(`SELECT id FROM users WHERE role = 'doctor'`).all();
  for (const d of doctors) {
    const stats = db
      .prepare('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE doctor_id = ?')
      .get(d.id);
    if (stats.n > 0) {
      db.prepare('UPDATE doctor_profiles SET rating = ?, review_count = ? WHERE user_id = ?').run(
        Number(stats.avg.toFixed(2)),
        stats.n,
        d.id,
      );
    }
  }

  // Notificaciones de bienvenida
  const t = ts();
  insertNotif.run(
    users.ana.id,
    'Bienvenida a MediCitas Pediátrico',
    'Completa el perfil de Lucía para desbloquear videoconsulta, chat, informes y reservas con 90 días de antelación.',
    'info',
    '/completar-perfil',
    0,
    t,
  );
  insertNotif.run(
    users.elena.id,
    'Tienes solicitudes por confirmar',
    'Revisa tu agenda pediátrica y confirma las citas pendientes de las familias.',
    'appointment',
    '/agenda',
    0,
    t,
  );
  insertNotif.run(
    users.sofia.id,
    'Bienvenido a MediCitas',
    'Publica tu horario semanal para empezar a recibir solicitudes de familias.',
    'info',
    '/horario',
    0,
    t,
  );
}

function seed() {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;

  if (existing > 0 || RESET) {
    if (!RESET) {
      console.log('La base ya tiene datos. Usa "npm run reset" para regenerarla desde cero.');
      printCredentials();
      return;
    }

    // Vaciado completo en orden hijo -> padre.
    db.exec(`
      DELETE FROM messages;
      DELETE FROM notifications;
      DELETE FROM user_settings;
      DELETE FROM reviews;
      DELETE FROM appointment_notes;
      DELETE FROM appointments;
      DELETE FROM rooms;
      DELETE FROM health_centers;
      DELETE FROM waiting_requests;
      DELETE FROM doctor_time_off;
      DELETE FROM doctor_availability;
      DELETE FROM doctor_profiles;
      DELETE FROM patient_profiles;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);
    console.log('Base de datos vaciada.');
  }

  const doctors = [
    {
      key: 'elena',
      email: 'elena.ruiz@clinicademo.es',
      fullName: 'Dra. Elena Ruiz Alonso',
      phone: '+58 412 111 2222',
      plan: 'completo',
      specialty: 'Pediatría general',
      subSpecialties: ['Pediatría preventiva', 'Control del niño sano'],
      licenseNumber: 'COL-28-99123',
      licenseIssuer: 'Colegio de Médicos del Distrito Capital',
      yearsExperience: 14,
      bio: 'Pediatra con enfoque preventivo. Atención continuada de lactantes, niños y adolescentes.',
      clinicName: 'Centro Pediátrico Alameda',
      clinicAddress: 'Av. Francisco de Miranda 12, Caracas',
      city: 'Caracas',
      latitude: 10.4806,
      longitude: -66.9036,
      secondClinicAddress: 'Clínica Retiro, Calle Narváez 4, Caracas',
      languages: ['Español', 'Inglés'],
      consultationPrice: 40,
      rating: 4.8,
      reviewCount: 37,
      complete: true,
    },
    {
      key: 'marco',
      email: 'marco.navarro@clinicademo.es',
      fullName: 'Dr. Marco Navarro Serra',
      phone: '+58 412 333 4444',
      plan: 'completo',
      specialty: 'Neumología pediátrica',
      subSpecialties: ['Asma infantil', 'Bronquiolitis'],
      licenseNumber: 'COL-08-55210',
      licenseIssuer: 'Colegio de Médicos de Zulia',
      yearsExperience: 22,
      bio: 'Neumólogo pediátrico especializado en asma, bronquiolitis y seguimiento respiratorio infantil.',
      clinicName: 'Instituto Respiratorio Infantil',
      clinicAddress: 'Av. 5 de Julio 88, Maracaibo',
      city: 'Maracaibo',
      latitude: 10.651,
      longitude: -71.63,
      languages: ['Español', 'Inglés'],
      consultationPrice: 70,
      rating: 4.9,
      reviewCount: 64,
      complete: true,
    },
    {
      key: 'sofia',
      email: 'sofia.delgado@clinicademo.es',
      fullName: 'Dra. Sofía Delgado Lara',
      phone: '+58 412 555 6666',
      plan: 'basico',
      specialty: 'Pediatría general',
      subSpecialties: [],
      bio: 'Pediatra. Seguimiento del lactante y del niño en edad escolar.',
      clinicName: 'Centro Pediátrico Aurora',
      clinicAddress: 'Av. Cedeño 30, Valencia',
      city: 'Valencia',
      latitude: 10.1801,
      longitude: -67.1901,
      languages: ['Español'],
      consultationPrice: 35,
      rating: 4.5,
      reviewCount: 12,
      complete: false,
    },
    {
      key: 'ivan',
      email: 'ivan.torres@clinicademo.es',
      fullName: 'Dr. Iván Torres Mena',
      phone: '+58 412 777 8888',
      plan: 'completo',
      specialty: 'Dermatología pediátrica',
      subSpecialties: ['Dermatitis atópica', 'Alergias cutáneas'],
      licenseNumber: 'COL-46-30455',
      licenseIssuer: 'Colegio de Médicos de Lara',
      yearsExperience: 9,
      bio: 'Dermatólogo pediátrico. Diagnóstico y tratamiento de dermatitis atópica y patología cutánea infantil.',
      clinicName: 'Clínica Piel Sana',
      clinicAddress: 'Carrera 15 con Calle 20, Barquisimeto',
      city: 'Barquisimeto',
      latitude: 10.0703,
      longitude: -69.3319,
      languages: ['Español', 'Portugués'],
      consultationPrice: 50,
      rating: 4.7,
      reviewCount: 21,
      complete: true,
    },
    {
      key: 'lucia',
      email: 'lucia.fernandez@clinicademo.es',
      fullName: 'Dra. Lucía Fernández Cano',
      phone: '+58 412 999 0000',
      plan: 'basico',
      specialty: 'Endocrinología pediátrica',
      subSpecialties: [],
      bio: 'Endocrinóloga pediátrica. Control de crecimiento, talla y desarrollo puberal.',
      clinicName: 'Centro Endocrino Infantil',
      clinicAddress: 'Av. 16 de Septiembre 100, Mérida',
      city: 'Mérida',
      latitude: 8.5833,
      longitude: -71.1303,
      languages: ['Español', 'Inglés'],
      consultationPrice: 45,
      rating: 4.3,
      reviewCount: 8,
      complete: false,
    },
  ];

  const users = {};

  for (const d of doctors) {
    const user = createUser({
      role: 'doctor',
      email: d.email,
      password: PASSWORD,
      fullName: d.fullName,
      phone: d.phone,
      plan: d.plan,
    });
    createDoctorProfile(user, d);
    createAvailability(user.id, { slotMinutes: d.plan === 'completo' ? 30 : 60 });
    users[d.key] = user;
  }

  const patients = [
    {
      key: 'ana',
      email: 'ana.lopez@correo.es',
      fullName: 'Lucía López Prieto',
      phone: '+58 414 010 1010',
      plan: 'completo',
      complete: true,
      birthDate: '2018-04-12',
      gender: 'Mujer',
      dni: 'V-12345678',
      address: 'Calle Bolívar 5, Caracas',
      bloodType: 'O+',
      allergies: 'Penicilina',
      conditions: 'Asma leve',
      medications: 'Salbutamol a demanda',
      insurance: 'Seguros Caracas',
      emergencyContactName: 'Carlos López',
      emergencyContactPhone: '+58 414 010 1011',
      notes: 'Tutora: Ana López (madre). Alergia estacional en primavera.',
    },
    {
      key: 'carlos',
      email: 'carlos.mendez@correo.es',
      fullName: 'Hugo Méndez Gil',
      phone: '+58 414 020 2020',
      plan: 'basico',
      complete: false,
      birthDate: '2022-11-02',
    },
    {
      key: 'marta',
      email: 'marta.duran@correo.es',
      fullName: 'Valeria Durán Nieto',
      phone: '+58 414 030 3030',
      plan: 'completo',
      complete: true,
      birthDate: '2014-07-21',
      gender: 'Mujer',
      dni: 'V-87654321',
      address: 'Av. Cedeño 44, Valencia',
      bloodType: 'A-',
      allergies: 'Ninguna conocida',
      conditions: 'Ninguna',
      medications: 'Ninguno',
      insurance: 'Mapfre',
      emergencyContactName: 'Luis Durán',
      emergencyContactPhone: '+58 414 030 3031',
      notes: 'Tutora: Marta Durán (madre).',
    },
  ];

  for (const p of patients) {
    const user = createUser({
      role: 'patient',
      email: p.email,
      password: PASSWORD,
      fullName: p.fullName,
      phone: p.phone,
      plan: p.plan,
    });
    createPatientProfile(user, p);
    users[p.key] = user;
  }

  const rooms = [
    { name: 'Alameda 1', site: 'Centro Pediátrico Alameda', floor: 'Planta 1', specialty: 'Pediatría general' },
    { name: 'Alameda 2', site: 'Centro Pediátrico Alameda', floor: 'Planta 1', specialty: 'Pediatría general' },
    { name: 'Respiratorio 1', site: 'Instituto Respiratorio Infantil', floor: 'Planta 2', specialty: 'Neumología pediátrica' },
    { name: 'Piel Sana 1', site: 'Clínica Piel Sana', floor: 'Planta 1', specialty: 'Dermatología pediátrica' },
    { name: 'Endocrino 1', site: 'Centro Endocrino Infantil', floor: 'Planta 0', specialty: 'Endocrinología pediátrica' },
    { name: 'Aurora 1', site: 'Centro Pediátrico Aurora', floor: 'Planta 1', specialty: 'Pediatría general' },
  ];
  const insertRoom = db.prepare(
    'INSERT INTO rooms (name, site, floor, specialty, capacity, active, created_at) VALUES (?, ?, ?, ?, 1, 1, ?)',
  );
  for (const room of rooms) {
    insertRoom.run(room.name, room.site, room.floor, room.specialty, ts());
  }

  // Hospitales y clinicas de Venezuela. No se limitan a pediatria: el mapa y
  // el buscador muestran tambien atencion general, especialidades y urgencias.
  const centers = [
    {
      name: 'Hospital General de Caracas', type: 'hospital', city: 'Caracas',
      address: 'Av. Universidad, Caracas', latitude: 10.4939, longitude: -66.9236,
      phone: '+58 212 555 0101',
      services: 'Urgencias generales, pediatría, ginecología, cirugía',
    },
    {
      name: 'Hospital Universitario de Caracas', type: 'hospital', city: 'Caracas',
      address: 'Ciudad Universitaria, Caracas', latitude: 10.487, longitude: -66.89,
      phone: '+58 212 555 0102',
      services: 'Medicina interna, pediatría, traumatología, cirugía',
    },
    {
      name: 'Hospital de Niños Dr. José Manuel de los Ríos', type: 'hospital', city: 'Caracas',
      address: 'Av. El Conquistador, Caracas', latitude: 10.5002, longitude: -66.9301,
      phone: '+58 212 555 0103',
      services: 'Pediatría especializada, neonatología, urgencias pediátricas',
    },
    {
      name: 'Clínica La Alameda', type: 'clinica', city: 'Caracas',
      address: 'Av. Francisco de Miranda 34, Caracas', latitude: 10.476, longitude: -66.902,
      phone: '+58 212 555 0104',
      services: 'Consulta externa, pediatría, laboratorio, imagenología',
    },
    {
      name: 'Centro Médico La Trinidad', type: 'clinica', city: 'Caracas',
      address: 'Autopista Prados del Este, Caracas', latitude: 10.49, longitude: -66.85,
      phone: '+58 212 555 0105',
      services: 'Cardiología, dermatología, fisioterapia, chequeos generales',
    },
    {
      name: 'Hospital Universitario de Maracaibo', type: 'hospital', city: 'Maracaibo',
      address: 'Av. 5 de Julio, Maracaibo', latitude: 10.646, longitude: -71.62,
      phone: '+58 261 555 0201',
      services: 'Urgencias, cirugía, pediatría, obstetricia',
    },
    {
      name: 'Clínica Santa Inés', type: 'clinica', city: 'Maracaibo',
      address: 'Calle 76 con Av. Libertador, Maracaibo', latitude: 10.657, longitude: -71.632,
      phone: '+58 261 555 0202',
      services: 'Consulta externa, ginecología, odontología, laboratorio',
    },
    {
      name: 'Hospital General de Valencia', type: 'hospital', city: 'Valencia',
      address: 'Av. Cedeño, Valencia', latitude: 10.174, longitude: -67.185,
      phone: '+58 241 555 0301',
      services: 'Urgencias generales, maternidad, pediatría, cirugía',
    },
    {
      name: 'Clínica El Ávila', type: 'clinica', city: 'Valencia',
      address: 'Av. Bolívar Norte, Valencia', latitude: 10.183, longitude: -67.196,
      phone: '+58 241 555 0302',
      services: 'Oftalmología, dermatología, consulta general, imagenología',
    },
    {
      name: 'Hospital Central Dr. Antonio María Pineda', type: 'hospital', city: 'Barquisimeto',
      address: 'Carrera 17, Barquisimeto', latitude: 10.074, longitude: -69.331,
      phone: '+58 253 555 0401',
      services: 'Urgencias, pediatría, maternidad, cirugía general',
    },
    {
      name: 'Clínica Santa Rosa', type: 'clinica', city: 'Barquisimeto',
      address: 'Calle 20 con Carrera 15, Barquisimeto', latitude: 10.068, longitude: -69.34,
      phone: '+58 253 555 0402',
      services: 'Cardiología, laboratorio, consulta externa, fisioterapia',
    },
    {
      name: 'Hospital Universitario de Mérida', type: 'hospital', city: 'Mérida',
      address: 'Av. 16 de Septiembre, Mérida', latitude: 8.585, longitude: -71.13,
      phone: '+58 274 555 0501',
      services: 'Medicina interna, pediatría, cirugía, urgencias',
    },
    {
      name: 'Clínica Los Andes', type: 'clinica', city: 'Mérida',
      address: 'Av. Sucre, Mérida', latitude: 8.592, longitude: -71.142,
      phone: '+58 274 555 0502',
      services: 'Consulta general, odontología, ginecología, laboratorio',
    },
  ];

  const insertCenter = db.prepare(
    `INSERT INTO health_centers
      (name, type, services, address, city, latitude, longitude, phone, website, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const center of centers) {
    insertCenter.run(
      center.name, center.type, center.services, center.address, center.city,
      center.latitude, center.longitude, center.phone, center.website || null, ts(),
    );
  }

  seedAppointments(users);

  console.log('Datos de ejemplo cargados.');
  printCredentials();
}

function printCredentials() {
  console.log('\n--- Cuentas de ejemplo (contraseña: %s) ---', PASSWORD);
  console.log('Familia  COMPLETO : ana.lopez@correo.es      (Lucía, 8 años)');
  console.log('Familia  BASICO   : carlos.mendez@correo.es  (Hugo, 4 años)');
  console.log('Familia  COMPLETO : marta.duran@correo.es    (Valeria, 12 años)');
  console.log('Pediatra COMPLETO : elena.ruiz@clinicademo.es    (Pediatría general)');
  console.log('Pediatra COMPLETO : marco.navarro@clinicademo.es (Neumología pediátrica)');
  console.log('Pediatra BASICO   : sofia.delgado@clinicademo.es (Pediatría general)');
  console.log('Pediatra COMPLETO : ivan.torres@clinicademo.es   (Dermatología pediátrica)');
  console.log('Pediatra BASICO   : lucia.fernandez@clinicademo.es (Endocrinología pediátrica)');
  console.log('-------------------------------------------\n');
}

seed();
