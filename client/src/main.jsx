import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import '@fontsource/zilla-slab/600';
import '@fontsource/zilla-slab/700';
import '@fontsource-variable/figtree';
import './styles.css';
import { AuthProvider, useAuth } from './auth.jsx';
import Home from './pages/Home.jsx';
import Create from './pages/Create.jsx';
import Tournament from './pages/Tournament.jsx';
import Login from './pages/Login.jsx';

function Header() {
  const { token, logout } = useAuth();
  return (
    <header className="top">
      <Link to="/" className="brand">The Champions League <span>5.0</span></Link>
      <nav>
        {token
          ? <><Link to="/new" className="btn amber">New tournament</Link><button className="btn ghost" onClick={logout}>Log out</button></>
          : <Link to="/login" className="btn ghost">Admin login</Link>}
      </nav>
    </header>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<Create />} />
          <Route path="/t/:id" element={<Tournament />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<p className="empty">Yeh page nahi mila. <Link to="/">Home pe jao</Link></p>} />
        </Routes>
      </main>
    </AuthProvider>
  </BrowserRouter>
);
