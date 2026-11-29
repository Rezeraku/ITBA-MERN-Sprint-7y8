import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FormField from '../components/ui/FormField.jsx';
import { EMAIL_VALIDO, TELEFONO_VALIDO } from '../utils/validators.js';
import { useAuth } from '../hooks/useAuth.js';
import { getErrorMessage } from '../services/api.js';

const FORM_VACIO = {
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  password: '',
  confirmacion: '',
};

function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState(FORM_VACIO);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  function cambiar(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function validar(datos) {
    const nuevosErrores = {};

    if (!datos.nombre.trim()) {
      nuevosErrores.nombre = 'Ingresá tu nombre.';
    }

    if (!datos.apellido.trim()) {
      nuevosErrores.apellido = 'Ingresá tu apellido.';
    }

    if (!datos.email.trim()) {
      nuevosErrores.email = 'Ingresá tu email.';
    } else if (!EMAIL_VALIDO.test(datos.email)) {
      nuevosErrores.email = 'Ese email no parece válido (ej: nombre@mail.com).';
    }

    if (datos.telefono.trim() && !TELEFONO_VALIDO.test(datos.telefono)) {
      nuevosErrores.telefono = 'Ese teléfono no parece válido.';
    }

    if (datos.password.length < 6) {
      nuevosErrores.password = 'La contraseña debe tener al menos 6 caracteres.';
    }

    if (!datos.confirmacion) {
      nuevosErrores.confirmacion = 'Repetí tu contraseña.';
    } else if (datos.confirmacion !== datos.password) {
      nuevosErrores.confirmacion = 'Las contraseñas no coinciden.';
    }

    return nuevosErrores;
  }

  async function enviar(e) {
    e.preventDefault();

    const erroresEncontrados = validar(form);
    setErrores(erroresEncontrados);
    if (Object.keys(erroresEncontrados).length > 0) return;

    const { confirmacion, ...datos } = form;
    setEnviando(true);

    try {
      await register(datos);
      // Conservar el destino original (ej. el carrito) para después del login.
      navigate('/login', { state: { from: location.state?.from } });
    } catch (err) {
      // El backend ya distingue email repetido (409) de otros datos inválidos.
      const mensaje = getErrorMessage(err, 'No pudimos crear tu cuenta. Probá de nuevo.');
      setErrores(err?.status === 409 ? { email: mensaje } : { general: mensaje });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="auth">
      <div className="auth__card">
        <h1 className="auth__title">Crear cuenta</h1>

        <form className="auth__form" onSubmit={enviar} noValidate>
          <div className="cuenta__row">
            <FormField
              id="nombre"
              label="Nombre"
              type="text"
              autoComplete="given-name"
              value={form.nombre}
              onChange={cambiar}
              error={errores.nombre}
            />
            <FormField
              id="apellido"
              label="Apellido"
              type="text"
              autoComplete="family-name"
              value={form.apellido}
              onChange={cambiar}
              error={errores.apellido}
            />
          </div>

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
            id="telefono"
            label="Teléfono (opcional)"
            type="tel"
            autoComplete="tel"
            value={form.telefono}
            onChange={cambiar}
            error={errores.telefono}
          />

          <FormField
            id="password"
            label="Contraseña"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={cambiar}
            error={errores.password}
          />

          <FormField
            id="confirmacion"
            label="Repetir contraseña"
            type="password"
            autoComplete="new-password"
            value={form.confirmacion}
            onChange={cambiar}
            error={errores.confirmacion}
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
            {enviando ? 'Creando cuenta...' : 'Crear cuenta'}
          </button>
        </form>

        <p className="auth__extra">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" state={{ from: location.state?.from }}>
            Iniciá sesión
          </Link>
        </p>
      </div>
    </section>
  );
}

export default Register;
