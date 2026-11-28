import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import CompleteProfile from './pages/CompleteProfile.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Agenda from './pages/Agenda.jsx';
import Schedule from './pages/Schedule.jsx';
import Patients from './pages/Patients.jsx';
import Stats from './pages/Stats.jsx';
import Messages from './pages/Messages.jsx';
import Profile from './pages/Profile.jsx';
import Benefits from './pages/Benefits.jsx';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading">Cargando MediCitas...</div>;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/horario" element={<Schedule />} />
        <Route path="/pacientes" element={<Patients />} />
        <Route path="/metricas" element={<Stats />} />
        <Route path="/mensajes" element={<Messages />} />
        <Route path="/perfil" element={<Profile />} />
        <Route path="/beneficios" element={<Benefits />} />
        <Route path="/completar-perfil" element={<CompleteProfile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
