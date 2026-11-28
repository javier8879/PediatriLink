/**
 * Test de humo de la API. No necesita dependencias externas: usa fetch nativo.
 *
 *   npm run test:api                    (con el servidor en marcha)
 *   API_URL=http://localhost:4000 npm run test:api
 */

const BASE = process.env.API_URL || 'http://localhost:4000';
const PASSWORD = 'demo1234';

let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name} ${extra}`);
  }
}

async function call(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { status: res.status, data };
}

const login = async (email) => {
  const res = await call('/auth/login', {
    method: 'POST',
    body: { email, password: PASSWORD },
  });
  if (res.status !== 200) throw new Error(`login ${email} -> ${res.status}`);
  return res.data.token;
};

const today = () => new Date().toISOString().slice(0, 10);
const nextMonday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
};

(async () => {
  console.log(`\nTest de humo de la API en ${BASE}\n`);

  console.log('Salud y catalogo');
  const health = await call('/meta/health');
  check('GET /meta/health', health.status === 200 && health.data.ok);

  const plans = await call('/meta/plans?role=patient');
  check(
    'GET /meta/plans devuelve los dos niveles',
    plans.data?.plans?.basico && plans.data?.plans?.completo,
  );

  console.log('\nRegistro y sesion');
  const email = `smoke.${Date.now()}@test.es`;
  const reg = await call('/auth/register', {
    method: 'POST',
    body: {
      role: 'patient',
      email,
      password: PASSWORD,
      fullName: 'Paciente Prueba',
      phone: '+58 414 000 0000',
      birthDate: '1990-01-01',
    },
  });
  check('POST /auth/register crea plan basico', reg.status === 201 && reg.data.user.plan === 'basico');
  const token = reg.data.token;

  const dup = await call('/auth/register', {
    method: 'POST',
    body: {
      role: 'patient',
      email,
      password: PASSWORD,
      fullName: 'Duplicado',
      phone: '+58 414 000 0001',
      birthDate: '1990-01-01',
    },
  });
  check('email duplicado rechazado', dup.status === 409);

  const me = await call('/auth/me', { token });
  check('GET /auth/me devuelve la sesion', me.status === 200 && me.data.user.email === email);
  check(
    'plan basico: sin videoconsulta ni chat',
    me.data.plan.limits.videoCall === false && me.data.plan.limits.chat === false,
  );

  console.log('\nBusqueda de doctores');
  const docs = await call('/doctors');
  check('GET /doctors devuelve la lista', Array.isArray(docs.data?.doctors) && docs.data.doctors.length > 0);

  const completo = docs.data.doctors.find((d) => d.plan === 'completo');
  const basico = docs.data.doctors.find((d) => d.plan === 'basico');
  check('hay doctores de los dos niveles', !!completo && !!basico);
  check(
    'los doctores completos priorizan en el buscador',
    docs.data.doctors[0].plan === 'completo',
  );

  const geosearch = await call('/doctors?lat=10.4806&lng=-66.9036&sort=distance');
  check(
    'GET /doctors calcula la distancia a cada consultorio',
    geosearch.data.doctors.every((d) => typeof d.distanceKm === 'number'),
  );
  check(
    'la busqueda por cercania devuelve primero el consultorio mas cercano',
    geosearch.data.doctors[0]?.fullName.includes('Elena'),
  );
  const radius = await call('/doctors?lat=10.4806&lng=-66.9036&radius=5');
  check(
    'GET /doctors filtra por radio',
    radius.data.doctors.length > 0 && radius.data.doctors.every((d) => d.distanceKm <= 5),
  );
  const places = await call('/doctors/locations');
  check('GET /doctors/locations lista ciudades', (places.data?.locations || []).length > 0);

  const centers = await call('/centers?lat=10.4806&lng=-66.9036&sort=distance');
  const centerRows = centers.data?.centers || [];
  check(
    'GET /centers lista hospitales y clinicas',
    centerRows.length > 0 && centerRows.some((c) => c.type === 'hospital') && centerRows.some((c) => c.type === 'clinica'),
  );
  check(
    'GET /centers incluye atencion no pediátrica',
    centerRows.some((c) => /Urgencias generales|Medicina interna|Cardiolog|Oftalmolog/.test(c.services || '')),
  );
  check(
    'GET /centers calcula distancia y ordena por cercania',
    centerRows.every((c) => typeof c.distanceKm === 'number') &&
      centerRows.every((c, i) => i === 0 || centerRows[i - 1].distanceKm <= c.distanceKm),
  );

  const slots = await call(`/doctors/${completo.id}/slots?from=${nextMonday()}&to=${nextMonday()}`);
  check('GET /doctors/:id/slots genera huecos', (slots.data?.slots || []).length > 0);

  console.log('\nReserva de citas');
  const slot = slots.data.slots[0];
  const far = new Date();
  far.setDate(far.getDate() + 60);
  const tooFar = await call('/appointments', {
    method: 'POST',
    token,
    body: { doctorId: completo.id, date: far.toISOString().slice(0, 10), time: slot.time },
  });
  check('plan basico no puede reservar a 60 dias', tooFar.status === 403 && tooFar.data.upgrade);

  const booked = await call('/appointments', {
    method: 'POST',
    token,
    body: {
      doctorId: completo.id,
      date: slot.date,
      time: slot.time,
      mode: 'video',
      reason: 'Prueba automatica',
    },
  });
  check('plan basico no puede pedir videoconsulta', booked.status === 403);

  const ok = await call('/appointments', {
    method: 'POST',
    token,
    body: {
      doctorId: completo.id,
      date: slot.date,
      time: slot.time,
      mode: 'presencial',
      reason: 'Prueba automatica',
    },
  });
  check('reserva presencial correcta', ok.status === 201);
  const apptId = ok.data?.appointment?.id;

  const mine = await call('/appointments/mine?scope=all', { token });
  check('la cita aparece en "mis citas"', (mine.data?.appointments || []).some((a) => a.id === apptId));

  console.log('\nGestion de la cita por el doctor');
  const docToken = await login(completo.email);
  const agenda = await call('/doctor/appointments?scope=all', { token: docToken });
  const found = (agenda.data?.appointments || []).find((a) => a.id === apptId);
  check('el doctor ve la cita en su agenda', !!found);
  check('el paciente basico aparece con datos restringidos', found?.patient?.restricted === true);
  check('el telefono del paciente basico va enmascarado', /^\*+/.test(found?.patient?.phone || ''));

  const confirm = await call(`/doctor/appointments/${apptId}`, {
    method: 'PATCH',
    token: docToken,
    body: { action: 'confirm' },
  });
  check('el doctor confirma la cita', confirm.status === 200);

  const notes = await call(`/doctor/appointments/${apptId}/notes`, {
    method: 'PUT',
    token: docToken,
    body: { diagnosis: 'Gripe', prescription: 'Paracetamol', privateNote: 'Nota interna' },
  });
  check('el doctor guarda notas clinicas', notes.status === 200);

  const detail = await call(`/appointments/${apptId}`, { token });
  check('el paciente ve diagnostico y receta', detail.data?.appointment?.clinical?.diagnosis === 'Gripe');
  check(
    'el paciente NO ve la nota privada',
    detail.data?.appointment?.clinical?.privateNote === undefined,
  );

  const review = await call(`/appointments/${apptId}/review`, {
    method: 'POST',
    token,
    body: { rating: 5, comment: 'Prueba' },
  });
  check('plan basico no puede resenar', review.status === 403);

  console.log('\nChat y notificaciones');
  const chat = await call(`/messages/${apptId}`, {
    method: 'POST',
    token,
    body: { body: 'Hola doctor' },
  });
  check('plan basico no puede usar el chat', chat.status === 403);

  const notifs = await call('/notifications', { token });
  check('el paciente recibe notificaciones', (notifs.data?.notifications || []).length > 0);
  check(
    'la API separa avisos de chat y de citas',
    typeof notifs.data?.unreadMessages === 'number',
  );

  const settings = await call('/notifications/settings', { token });
  check(
    'preferencias de notificaciones activas por defecto',
    settings.status === 200 &&
      settings.data.settings.messages === true &&
      settings.data.settings.appointments === true,
  );

  const off = await call('/notifications/settings', {
    method: 'PUT',
    token,
    body: { messages: false },
  });
  check(
    'se pueden desactivar los avisos de chat',
    off.status === 200 &&
      off.data.settings.messages === false &&
      off.data.settings.appointments === true,
  );

  const on = await call('/notifications/settings', {
    method: 'PUT',
    token,
    body: { messages: true },
  });
  check('se pueden reactivar los avisos de chat', on.status === 200 && on.data.settings.messages === true);

  console.log('\nCompletar perfil -> plan completo');
  const complete = await call('/auth/complete-profile', {
    method: 'POST',
    token,
    body: {
      dni: '12345678A',
      address: 'Calle Prueba 1, Caracas',
      gender: 'Mujer',
      bloodType: 'O+',
    },
  });
  check('POST /auth/complete-profile actualiza el plan', complete.status === 200 && complete.data.user.plan === 'completo');

  const me2 = await call('/auth/me', { token });
  check(
    'plan completo: 90 dias, videoconsulta, chat y resenas',
    me2.data.plan.limits.bookingWindowDays === 90 &&
      me2.data.plan.limits.videoCall === true &&
      me2.data.plan.limits.chat === true &&
      me2.data.plan.limits.reviews === true,
  );

  const chat2 = await call(`/messages/${apptId}`, {
    method: 'POST',
    token,
    body: { body: 'Hola doctor' },
  });
  check('plan completo ya puede usar el chat', chat2.status === 201);

  const complete2 = await call('/auth/complete-profile', {
    method: 'POST',
    token,
    body: { dni: '12345678A' },
  });
  check('faltan datos obligatorios -> error claro', complete2.status === 400);

  console.log(`\n${passed} correctos, ${failed} fallidos\n`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('\nError inesperado:', err.message, '\n');
  process.exit(1);
});
