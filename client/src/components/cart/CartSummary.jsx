import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency';

export default function CartSummary({
  itemCount,
  subtotal,
  onClear,
  onCheckout,
  checkingOut = false,
  disabled = false,
  isGuest = false,
  error = null,
}) {
  return (
    <aside className="cart-summary" aria-labelledby="cart-summary-title">
      <h2 id="cart-summary-title">Resumen</h2>
      <p className="cart-summary__line">
        <span>Productos ({itemCount})</span>
        <span>{formatCurrency(subtotal)}</span>
      </p>
      <p className="cart-summary__total">
        <span>Subtotal</span>
        <strong>{formatCurrency(subtotal)}</strong>
      </p>
      <p className="cart-summary__note">
        El envío y los medios de pago se coordinan al confirmar el pedido.
      </p>

      {error && (
        <p className="state-message state-message--error" role="alert">
          {error}
        </p>
      )}

      <button
        className="btn btn--primary cart-summary__checkout"
        type="button"
        onClick={onCheckout}
        disabled={checkingOut || disabled}
        aria-busy={checkingOut}
      >
        {checkingOut ? 'Procesando pedido...' : 'Finalizar compra'}
      </button>
      {isGuest && (
        <p className="cart-summary__note cart-summary__login-hint">
          Vas a tener que iniciar sesión para finalizar tu compra. Tu carrito se conserva.
        </p>
      )}

      <Link className="btn btn--secondary cart-summary__continue" to="/productos">
        Seguir comprando
      </Link>
      <button
        className="cart-summary__clear"
        type="button"
        onClick={onClear}
        disabled={checkingOut}
      >
        Vaciar carrito
      </button>
    </aside>
  );
}
