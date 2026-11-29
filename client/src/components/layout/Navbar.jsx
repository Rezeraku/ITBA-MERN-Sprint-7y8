import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import MobileMenu from './MobileMenu';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';

export default function Navbar() {
  const { itemCount: cantidadCarrito } = useCart();
  const { usuario, logout } = useAuth();
  const [state, setState] = useState(false);

  function handleNavigate() {
    setState(false);
  }

  return (
    <header className="site-header">
      <div className="header__logo">
        <NavLink to="/" className="header__logo-link">
          <img src="/images/branding/isotipo.png" alt="" width="34" height="41" />
          <span className="header__wordmark">Hermanos Jota</span>
        </NavLink>
      </div>

      <MobileMenu isOpen={state} onClose={handleNavigate} />

      <div className="header__actions">
        <button
          type="button"
          className="nav__toggle"
          aria-expanded={state}
          aria-controls="primary-menu"
          aria-label="Abrir menú de navegación"
          onClick={() => setState((prev) => !prev)}
        >
          <span aria-hidden="true">☰</span>
        </button>

        <div className="header__session">
          {usuario ? (
            <>
              <NavLink to="/perfil" className="header__session-link">
                <img src="/icons/user.svg" alt="" width="24" height="24" />
                <span className="header__session-name">{usuario.nombre}</span>
              </NavLink>
              <button type="button" className="header__session-action" onClick={logout}>
                Salir
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="header__session-link">
                Ingresar
              </NavLink>
              <NavLink to="/registro" className="header__session-link">
                Registrarse
              </NavLink>
            </>
          )}
        </div>

        <NavLink to="/carrito" className="header__icon-link header__cart">
          <img src="/icons/cart.svg" alt="" width="24" height="24" />
          <span className="cart-count" aria-label={`${cantidadCarrito} productos en el carrito`}>
            {cantidadCarrito}
          </span>
        </NavLink>
      </div>
    </header>
  );
}
