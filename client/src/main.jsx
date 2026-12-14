import { createRoot } from 'react-dom/client';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import '@fontsource/zilla-slab/600';
import '@fontsource/zilla-slab/700';
import '@fontsource-variable/figtree';
import './styles.css';
import { AuthProvider, useAuth } from './auth.jsx';
import Schedule from './pages/Schedule.jsx';
import Games from './pages/Games.jsx';
import Tournament from './pages/Tournament.jsx';
import Create from './pages/Create.jsx';
import Login from './pages/Login.jsx';

// Certificate wala code sirf organizer ke kholne pe load hota hai
const Certificates = lazy(() => import('./pages/Certificates.jsx'));

function Header() {
  const { token, logout } = useAuth();
  const admin = useLocation().pathname.startsWith('/admin');
  return (
    <header className="top">
      <Link to="/" className="brand">The Champions League <span>5.0</span></Link>
      <nav>
        {admin ? (
          <>
            <NavLink to="/" className="btn ghost">Public site</NavLink>
            {token && <><NavLink to="/admin" end className="btn ghost">Organizer panel</NavLink><NavLink to="/admin/certificates" className="btn amber">Certificates</NavLink><button className="btn ghost" onClick={logout}>Log out</button></>}
          </>
        ) : (
          <>
            <NavLink to="/" end className="btn ghost">Live and schedule</NavLink>
            <NavLink to="/games" className="btn ghost">Games</NavLink>
            <NavLink to="/admin" className="btn amber">Organizer login</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}

// Login ke bina admin page nahi khulega
function Admin({ children }) {
  return useAuth().token ? children : <Login />;
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Schedule />} />
          <Route path="/games" element={<Games />} />
          <Route path="/t/:id" element={<Tournament />} />
          <Route path="/admin" element={<Admin><Games admin /></Admin>} />
          <Route path="/admin/new" element={<Admin><Create /></Admin>} />
          <Route path="/admin/certificates" element={<Admin><Suspense fallback={<p className="empty">Load ho raha hai…</p>}><Certificates /></Suspense></Admin>} />
          <Route path="/admin/t/:id" element={<Admin><Tournament admin /></Admin>} />
          <Route path="/login" element={<Navigate to="/admin" replace />} />
          <Route path="*" element={<p className="empty">Yeh page nahi mila. <Link to="/">Home pe jao</Link></p>} />
        </Routes>
      </main>
    </AuthProvider>
  </BrowserRouter>
);
