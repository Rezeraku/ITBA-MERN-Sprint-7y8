import { createContext } from 'react';

// Contexto de autenticación. Se provee en <AuthProvider> y se consume con
// useAuth(): { usuario, token, loading, login, register, logout }.
export const AuthContext = createContext(null);
