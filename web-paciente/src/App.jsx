import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import CompleteProfile from './pages/CompleteProfile.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Search from './pages/Search.jsx';
import DoctorProfile from './pages/DoctorProfile.jsx';
import Appointments from './pages/Appointments.jsx';
import Messages from './pages/Messages.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import Benefits from './pages/Benefits.jsx';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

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
        <Route path="/buscar" element={<Search />} />
        <Route path="/doctor/:id" element={<DoctorProfile />} />
        <Route path="/citas" element={<Appointments />} />
        <Route path="/mensajes" element={<Messages />} />
        <Route path="/notificaciones" element={<Notifications />} />
        <Route path="/perfil" element={<Profile />} />
        <Route path="/beneficios" element={<Benefits />} />
        <Route path="/completar-perfil" element={<CompleteProfile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
