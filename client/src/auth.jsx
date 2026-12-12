import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Auth = createContext(null);
export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('token'));
  const logout = () => { sessionStorage.removeItem('token'); setToken(null); };
  const login = async (password) => {
    const { token } = await api('/login', { method: 'POST', body: { password } });
    sessionStorage.setItem('token', token);
    setToken(token);
  };
  useEffect(() => {
    window.addEventListener('logout', logout);
    return () => window.removeEventListener('logout', logout);
  }, []);
  return <Auth.Provider value={{ token, login, logout }}>{children}</Auth.Provider>;
}
