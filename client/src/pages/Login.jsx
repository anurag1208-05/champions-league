import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { login } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  return (
    <form className="panel narrow" onSubmit={async (e) => {
      e.preventDefault();
      try { await login(password); } catch (err) { setError(err.message); }
    }}>
      <h1>Organizer login</h1>
      <p className="small">Sirf organizers ke liye. Score dekhne ke liye login ki zaroorat nahi.</p>
      <label>Password<input type="password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary">Log in</button>
    </form>
  );
}
