import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function MobileMenu({ isOpen, onClose }) {
  const { usuario, logout } = useAuth();

  function cerrarSesion() {
    logout();
    onClose();
  }

  return (
    <nav className="header__nav">
      <ul id="primary-menu" className={isOpen ? 'nav__list is-open' : 'nav__list'}>
        <li>
          <NavLink onClick={onClose} to="/">
            Inicio
          </NavLink>
        </li>
        <li>
          <NavLink onClick={onClose} to="/productos">
            Productos
          </NavLink>
        </li>
        <li>
          <Link onClick={onClose} to="/#historia">
            Nosotros
          </Link>
        </li>
        <li>
          <NavLink onClick={onClose} to="/contacto">
            Contacto
          </NavLink>
        </li>

        {usuario ? (
          <>
            <li className="nav__session nav__user">Hola, {usuario.nombre}</li>
            {usuario.role === 'admin' && (
              <li className="nav__session">
                <NavLink onClick={onClose} to="/admin/productos">
                  Administrar productos
                </NavLink>
              </li>
            )}
            <li className="nav__session">
              <NavLink onClick={onClose} to="/perfil">
                Mi perfil
              </NavLink>
            </li>
            <li className="nav__session">
              <NavLink onClick={onClose} to="/mis-pedidos">
                Mis pedidos
              </NavLink>
            </li>
            <li className="nav__session">
              <button type="button" className="nav__logout" onClick={cerrarSesion}>
                Salir
              </button>
            </li>
          </>
        ) : (
          <>
            <li className="nav__session">
              <NavLink onClick={onClose} to="/login">
                Ingresar
              </NavLink>
            </li>
            <li className="nav__session">
              <NavLink onClick={onClose} to="/registro">
                Registrarse
              </NavLink>
            </li>
          </>
        )}
      </ul>
    </nav>
  );
}
