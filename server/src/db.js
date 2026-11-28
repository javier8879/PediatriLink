import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.MEDICITAS_DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = process.env.MEDICITAS_DB || path.join(DATA_DIR, 'medicitas.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  role              TEXT    NOT NULL CHECK (role IN ('patient','doctor')),
  email             TEXT    NOT NULL UNIQUE,
  password_hash     TEXT    NOT NULL,
  full_name         TEXT    NOT NULL,
  phone             TEXT,
  plan              TEXT    NOT NULL DEFAULT 'basico' CHECK (plan IN ('basico','completo')),
  profile_complete  INTEGER NOT NULL DEFAULT 0,
  status            TEXT    NOT NULL DEFAULT 'activo',
  created_at        TEXT    NOT NULL,
  updated_at        TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_profiles (
  user_id                 INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  birth_date              TEXT,
  gender                  TEXT,
  dni                     TEXT,
  address                 TEXT,
  blood_type              TEXT,
  allergies               TEXT,
  conditions              TEXT,
  medications             TEXT,
  insurance               TEXT,
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,
  notes                   TEXT,
  completed_at            TEXT,
  verification_status     TEXT NOT NULL DEFAULT 'pendiente'
);

CREATE TABLE IF NOT EXISTS doctor_profiles (
  user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  specialty           TEXT,
  sub_specialties     TEXT,
  license_number      TEXT,
  license_issuer      TEXT,
  years_experience    INTEGER,
  bio                 TEXT,
  clinic_name         TEXT,
  clinic_address      TEXT,
  second_clinic_address TEXT,
  languages           TEXT,
  consultation_price  REAL DEFAULT 0,
  rating              REAL DEFAULT 0,
  review_count        INTEGER DEFAULT 0,
  photo_url           TEXT,
  completed_at        TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pendiente',
  verified_at         TEXT
);

CREATE TABLE IF NOT EXISTS doctor_availability (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weekday      INTEGER NOT NULL,
  start_time   TEXT    NOT NULL,
  end_time     TEXT    NOT NULL,
  slot_minutes INTEGER NOT NULL DEFAULT 60,
  active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS doctor_time_off (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       TEXT    NOT NULL,
  start_time TEXT,
  end_time   TEXT,
  reason     TEXT
);

CREATE TABLE IF NOT EXISTS appointments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date          TEXT    NOT NULL,
  start_time    TEXT    NOT NULL,
  end_time      TEXT    NOT NULL,
  mode          TEXT    NOT NULL DEFAULT 'presencial',
  status        TEXT    NOT NULL DEFAULT 'pendiente',
  reason        TEXT,
  price         REAL    NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL,
  cancelled_by  TEXT,
  cancel_reason TEXT
);

CREATE TABLE IF NOT EXISTS appointment_notes (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  doctor_id      INTEGER NOT NULL,
  diagnosis      TEXT,
  prescription   TEXT,
  private_note   TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  site       TEXT    NOT NULL,
  floor      TEXT,
  specialty  TEXT,
  capacity   INTEGER NOT NULL DEFAULT 1,
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS health_centers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  type       TEXT    NOT NULL CHECK (type IN ('hospital', 'clinica')),
  services   TEXT,
  address    TEXT,
  city       TEXT,
  latitude   REAL    NOT NULL,
  longitude  REAL    NOT NULL,
  phone      TEXT,
  website    TEXT,
  created_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id     INTEGER NOT NULL,
  doctor_id      INTEGER NOT NULL,
  rating         INTEGER NOT NULL,
  comment        TEXT,
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT    NOT NULL,
  body       TEXT,
  type       TEXT,
  link       TEXT,
  read       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  sender_id      INTEGER NOT NULL,
  receiver_id    INTEGER NOT NULL,
  body           TEXT    NOT NULL,
  created_at     TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notify_messages     INTEGER NOT NULL DEFAULT 1,
  notify_appointments INTEGER NOT NULL DEFAULT 1,
  updated_at          TEXT
);

CREATE TABLE IF NOT EXISTS waiting_requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       TEXT    NOT NULL,
  window     TEXT    NOT NULL DEFAULT 'cualquiera',
  priority   INTEGER NOT NULL DEFAULT 1,
  status     TEXT    NOT NULL DEFAULT 'en_espera',
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments(patient_id, date);
CREATE INDEX IF NOT EXISTS idx_appt_doctor  ON appointments(doctor_id, date);
CREATE INDEX IF NOT EXISTS idx_avail_doctor ON doctor_availability(doctor_id, weekday);
CREATE INDEX IF NOT EXISTS idx_notif_user   ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_msg_appt     ON messages(appointment_id, created_at);
`);

/* Migracion aditiva: las citas pueden tener un consultorio asignado. */
const appointmentColumns = db.prepare('PRAGMA table_info(appointments)').all();
if (!appointmentColumns.some((column) => column.name === 'room_id')) {
  db.exec('ALTER TABLE appointments ADD COLUMN room_id INTEGER');
}

/* Migracion aditiva: ubicacion del consultorio para busquedas por cercania. */
const doctorColumns = db.prepare('PRAGMA table_info(doctor_profiles)').all();
for (const [column, definition] of [
  ['city', 'TEXT'],
  ['latitude', 'REAL'],
  ['longitude', 'REAL'],
]) {
  if (!doctorColumns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE doctor_profiles ADD COLUMN ${column} ${definition}`);
  }
}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_doctor_location
  ON doctor_profiles (city, latitude, longitude);

  CREATE INDEX IF NOT EXISTS idx_center_location
  ON health_centers (city, latitude, longitude);
`);

export const DB_FILE = DB_PATH;
export { DATA_DIR };
