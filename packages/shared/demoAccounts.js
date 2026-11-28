/**
 * Cuentas de demostracion (coinciden con server/src/seed.js).
 * Se muestran en la pantalla de acceso para poder probar la app sin
 * tener que recordar credenciales.
 *
 * En el prototipo, cada cuenta familiar representa a un niño/a; el email
 * y el telefono pertenecen al tutor/a.
 */

export const DEMO_PASSWORD = 'demo1234';

export const DEMO_PATIENTS = [
  {
    name: 'Lucía López Prieto',
    email: 'ana.lopez@correo.es',
    plan: 'completo',
    detail: 'Familia López · 8 años',
  },
  {
    name: 'Valeria Durán Nieto',
    email: 'marta.duran@correo.es',
    plan: 'completo',
    detail: 'Familia Durán · 12 años',
  },
  {
    name: 'Hugo Méndez Gil',
    email: 'carlos.mendez@correo.es',
    plan: 'basico',
    detail: 'Familia Méndez · 4 años',
  },
];

export const DEMO_DOCTORS = [
  {
    name: 'Dra. Elena Ruiz Alonso',
    email: 'elena.ruiz@clinicademo.es',
    plan: 'completo',
    detail: 'Pediatría general',
  },
  {
    name: 'Dr. Marco Navarro Serra',
    email: 'marco.navarro@clinicademo.es',
    plan: 'completo',
    detail: 'Neumología pediátrica',
  },
  {
    name: 'Dr. Iván Torres Mena',
    email: 'ivan.torres@clinicademo.es',
    plan: 'completo',
    detail: 'Dermatología pediátrica',
  },
  {
    name: 'Dra. Sofía Delgado Lara',
    email: 'sofia.delgado@clinicademo.es',
    plan: 'basico',
    detail: 'Pediatría general',
  },
  {
    name: 'Dra. Lucía Fernández Cano',
    email: 'lucia.fernandez@clinicademo.es',
    plan: 'basico',
    detail: 'Endocrinología pediátrica',
  },
];
