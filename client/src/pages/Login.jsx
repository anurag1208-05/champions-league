import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  if (token) return <Navigate to="/" replace />;
  return (
    <form className="panel narrow" onSubmit={async (e) => {
      e.preventDefault();
      try { await login(password); navigate('/'); } catch (err) { setError(err.message); }
    }}>
      <h1>Admin login</h1>
      <label>Password<input type="password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary">Log in</button>
    </form>
  );
}
