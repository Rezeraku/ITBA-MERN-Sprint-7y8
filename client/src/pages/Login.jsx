import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FormField from '../components/ui/FormField.jsx';
import { EMAIL_VALIDO } from '../utils/validators.js';
import { useAuth } from '../hooks/useAuth.js';
import { getErrorMessage } from '../services/api.js';
import { destinoInterno } from '../utils/redirects.js';

const FORM_VACIO = { email: '', password: '' };

function Login() {
  const { login, sessionError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState(FORM_VACIO);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  // Destino guardado por ProtectedRoute (o por el checkout): solo rutas internas.
  const destino = destinoInterno(location.state?.from);

  function cambiar(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function validar(datos) {
    const nuevosErrores = {};

    if (!datos.email.trim()) {
      nuevosErrores.email = 'Ingresá tu email.';
    } else if (!EMAIL_VALIDO.test(datos.email)) {
      nuevosErrores.email = 'Ese email no parece válido (ej: nombre@mail.com).';
    }

    if (!datos.password) {
      nuevosErrores.password = 'Ingresá tu contraseña.';
    }

    return nuevosErrores;
  }

  async function enviar(e) {
    e.preventDefault();

    const erroresEncontrados = validar(form);
    setErrores(erroresEncontrados);
    if (Object.keys(erroresEncontrados).length > 0) return;

    setEnviando(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      // Volver al destino original (ej. /carrito desde el checkout) o al perfil.
      navigate(destino, { replace: true });
    } catch (err) {
      setErrores({
        general: getErrorMessage(err, 'No pudimos iniciar sesión. Probá de nuevo.'),
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="auth">
      <div className="auth__card">
        <h1 className="auth__title">Iniciar sesión</h1>

        {sessionError && (
          <p className="state-message state-message--error" role="alert">
            {sessionError}
          </p>
        )}

        <form className="auth__form" onSubmit={enviar} noValidate>
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={cambiar}
            error={errores.email}
          />

          <FormField
            id="password"
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={cambiar}
            error={errores.password}
          />

          {errores.general && (
            <p className="form-field__error" role="alert">
              {errores.general}
            </p>
          )}

          <button
            type="submit"
            className="btn btn--primary auth__submit"
            disabled={enviando}
            aria-busy={enviando}
          >
            {enviando ? 'Ingresando...' : 'Entrar'}
          </button>
        </form>

        <p className="auth__extra">
          ¿No tenés cuenta aún?{' '}
          <Link to="/registro" state={{ from: location.state?.from }}>
            Creá una
          </Link>
        </p>
      </div>
    </section>
  );
}

export default Login;
