/**
 * Nucleo compartido entre la app del paciente y la app del doctor.
 * Contiene la matriz de beneficios (tier basico vs. completo) que aplica
 * el servidor y que las dos apps usan para explicar que desbloquea cada nivel.
 */

export const SPECIALTIES = [
  'Pediatría general',
  'Neumología pediátrica',
  'Cardiología pediátrica',
  'Dermatología pediátrica',
  'Endocrinología pediátrica',
  'Alergología pediátrica',
  'Gastroenterología pediátrica',
  'Neurología pediátrica',
  'Odontopediatría',
  'Psicología infantil',
  'Oftalmología pediátrica',
  'Traumatología infantil',
];

export const APPOINTMENT_MODES = [
  { id: 'presencial', label: 'Presencial' },
  { id: 'video', label: 'Videoconsulta' },
];

export const APPOINTMENT_STATUS = {
  pendiente: { label: 'Pendiente', color: 'warn' },
  confirmada: { label: 'Confirmada', color: 'info' },
  completada: { label: 'Completada', color: 'ok' },
  cancelada_paciente: { label: 'Cancelada por la familia', color: 'muted' },
  cancelada_doctor: { label: 'Cancelada por el pediatra', color: 'muted' },
  rechazada: { label: 'Rechazada', color: 'danger' },
  no_asistio: { label: 'No asistió', color: 'muted' },
};

export const ACTIVE_APPOINTMENT_STATUSES = ['pendiente', 'confirmada'];

/**
 * Beneficios del PACIENTE.
 * `basico`  -> registro con datos basicos, uso limitado.
 * `completo`-> registro completo (verificado), beneficios extendidos.
 */
export const PATIENT_PLANS = {
  basico: {
    id: 'basico',
    label: 'Básico',
    tagline: 'Registro rapido, uso limitado',
    price: 0,
    color: 'muted',
    benefits: [
      { label: 'Reservar citas con pediatras de la plataforma', included: true },
      { label: 'Ventana de reserva anticipada', included: false, note: 'hasta 7 dias' },
      { label: 'Historial de citas consultable', included: false, note: 'ultimos 3 meses' },
      { label: 'Citas activas simultáneas', included: false, note: 'máximo 2' },
      { label: 'Cancelar o reprogramar', included: false, note: 'con 24 h de antelacion' },
      { label: 'Recordatorios por email', included: true },
      { label: 'Recordatorios por SMS y push', included: false },
      { label: 'Videoconsulta', included: false },
      { label: 'Chat con el pediatra', included: false },
      { label: 'Añadir reseña al pediatra', included: false },
      { label: 'Prioridad en la cola de reservas', included: false, note: 'estandar' },
      { label: 'Historial médico del menor visible para el pediatra', included: false, note: 'oculto en registro básico' },
    ],
    limits: {
      bookingWindowDays: 7,
      historyMonths: 3,
      maxActiveAppointments: 2,
      cancellationHours: 24,
      reminderChannels: ['email'],
      videoCall: false,
      chat: false,
      reviews: false,
      queuePriority: 1,
      showMedicalRecordToDoctor: false,
      supportLevel: 'email',
    },
  },
  completo: {
    id: 'completo',
    label: 'Completo',
    tagline: 'Perfil verificado, máximos beneficios',
    price: 0,
    color: 'ok',
    benefits: [
      { label: 'Reservar citas con pediatras de la plataforma', included: true },
      { label: 'Ventana de reserva anticipada', included: true, note: 'hasta 90 dias' },
      { label: 'Historial de citas consultable', included: true, note: 'ultimos 12 meses' },
      { label: 'Citas activas simultáneas', included: true, note: 'hasta 10' },
      { label: 'Cancelar o reprogramar', included: true, note: 'con 2 h de antelacion' },
      { label: 'Recordatorios por email', included: true },
      { label: 'Recordatorios por SMS y push', included: true },
      { label: 'Videoconsulta', included: true },
      { label: 'Chat con el pediatra', included: true },
      { label: 'Añadir reseña al pediatra', included: true },
      { label: 'Prioridad en la cola de reservas', included: true, note: 'preferente' },
      { label: 'Historial médico del menor visible para el pediatra', included: true },
    ],
    limits: {
      bookingWindowDays: 90,
      historyMonths: 12,
      maxActiveAppointments: 10,
      cancellationHours: 2,
      reminderChannels: ['email', 'sms', 'push'],
      videoCall: true,
      chat: true,
      reviews: true,
      queuePriority: 10,
      showMedicalRecordToDoctor: true,
      supportLevel: 'priority',
    },
  },
};

/**
 * Beneficios del DOCTOR.
 * `basico`  -> alta rapida con datos basicos, Agenda limitada.
 * `completo`-> perfil profesional verificado, herramientas plenas.
 */
export const DOCTOR_PLANS = {
  basico: {
    id: 'basico',
    label: 'Básico',
    tagline: 'Alta rapida, agenda limitada',
    price: 0,
    color: 'muted',
    benefits: [
      { label: 'Publicar agenda y recibir solicitudes', included: true },
      { label: 'Citas por dia', included: false, note: 'máximo 3' },
      { label: 'Duración de hueco', included: false, note: '60 min' },
      { label: 'Publicar disponibilidad', included: false, note: '30 dias vista' },
      { label: 'Videoconsulta', included: false },
      { label: 'Chat con familias', included: false },
      { label: 'Panel de metricas', included: false },
      { label: 'Panel de ingresos', included: false },
      { label: 'Multiples clinicas', included: false },
      { label: 'Verificacion de colegiacion', included: false },
      { label: 'Posicion en el buscador', included: false, note: 'estandar' },
      { label: 'Historial médico del menor', included: false, note: 'solo familias con perfil Completo' },
    ],
    limits: {
      maxAppointmentsPerDay: 3,
      slotMinutes: 60,
      publishAheadDays: 30,
      videoCall: false,
      chat: false,
      analytics: false,
      earnings: false,
      multipleLocations: false,
      requireVerification: false,
      searchPriority: 1,
    },
  },
  completo: {
    id: 'completo',
    label: 'Completo',
    tagline: 'Perfil verificado, herramientas plenas',
    price: 0,
    color: 'ok',
    benefits: [
      { label: 'Publicar agenda y recibir solicitudes', included: true },
      { label: 'Citas por dia', included: true, note: 'hasta 20' },
      { label: 'Duración de hueco', included: true, note: '15 min' },
      { label: 'Publicar disponibilidad', included: true, note: '90 dias vista' },
      { label: 'Videoconsulta', included: true },
      { label: 'Chat con familias', included: true },
      { label: 'Panel de metricas', included: true },
      { label: 'Panel de ingresos', included: true },
      { label: 'Multiples clinicas', included: true },
      { label: 'Verificacion de colegiacion', included: true },
      { label: 'Posicion en el buscador', included: true, note: 'preferente' },
      { label: 'Historial médico del menor', included: true, note: 'según el nivel de la familia' },
    ],
    limits: {
      maxAppointmentsPerDay: 20,
      slotMinutes: 15,
      publishAheadDays: 90,
      videoCall: true,
      chat: true,
      analytics: true,
      earnings: true,
      multipleLocations: true,
      requireVerification: true,
      searchPriority: 10,
    },
  },
};

export function getPatientPlan(tier) {
  return PATIENT_PLANS[tier] || PATIENT_PLANS.basico;
}

export function getDoctorPlan(tier) {
  return DOCTOR_PLANS[tier] || DOCTOR_PLANS.basico;
}

export function getPlan(role, tier) {
  return role === 'doctor' ? getDoctorPlan(tier) : getPatientPlan(tier);
}

/** Datos minimos para poder registrarse (paso 1). */
export const BASIC_SIGNUP = {
  patient: {
    required: ['email', 'password', 'fullName', 'phone', 'birthDate'],
    optional: [],
  },
  doctor: {
    required: ['email', 'password', 'fullName', 'specialty', 'phone'],
    optional: [],
  },
};

/** Datos que completan el perfil (paso 2) y desbloquean los beneficios. */
export const COMPLETE_PROFILE_FIELDS = {
  patient: {
    required: ['dni', 'address', 'gender', 'bloodType'],
    optional: [
      'allergies',
      'conditions',
      'medications',
      'insurance',
      'emergencyContactName',
      'emergencyContactPhone',
      'notes',
    ],
  },
  doctor: {
    required: ['licenseNumber', 'licenseIssuer', 'yearsExperience', 'clinicName', 'clinicAddress'],
    optional: ['bio', 'languages', 'consultationPrice', 'secondClinicAddress', 'city', 'latitude', 'longitude'],
  },
};
