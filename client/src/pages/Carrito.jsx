import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CartList from '../components/cart/CartList';
import CartSummary from '../components/cart/CartSummary';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { getErrorMessage } from '../services/api';
import { crearPedido } from '../services/orderService';

export default function Carrito() {
  const { items, itemCount, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { usuario, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function finalizarCompra() {
    // Evita un doble envío y no decide nada mientras se valida la sesión.
    if (enviando || authLoading) return;

    // Sin sesión -> se lleva a la persona a iniciar sesión. El carrito queda guardado.
    if (!usuario) {
      navigate('/login', { state: { from: '/carrito' } });
      return;
    }

    setError(null);
    setEnviando(true);
    try {
      // El backend toma nombre y precio del catálogo y calcula el total.
      await crearPedido(items.map(({ id, cantidad }) => ({ producto: id, cantidad })));

      // 201: el pedido quedó guardado, se vacía el carrito y se muestra el listado.
      clearCart();
      navigate('/mis-pedidos');
    } catch (err) {
      if (err?.status === 401) {
        // La sesión venció justo ahora
        navigate('/login', { state: { from: '/carrito' } });
        return;
      }
      setError(getErrorMessage(err, 'No pudimos crear tu pedido. Probá de nuevo.'));
      setEnviando(false);
    }
  }

  return (
    <main className="cart-page">
      <header className="cart-page__header">
        <p className="cart-page__eyebrow">Hermanos Jota</p>
        <h1>Tu carrito</h1>
        {items.length > 0 && (
          <p className="cart-page__count">
            {itemCount} {itemCount === 1 ? 'producto' : 'productos'}
          </p>
        )}
      </header>

      {items.length === 0 ? (
        <section className="cart-empty" aria-labelledby="cart-empty-title">
          <h2 id="cart-empty-title">Tu carrito está vacío</h2>
          <p>Descubrí muebles hechos para acompañarte durante muchos años.</p>
          <Link className="btn btn--primary" to="/productos">
            Explorar productos
          </Link>
        </section>
      ) : (
        <div className="cart-layout">
          <CartList items={items} onQuantityChange={updateQuantity} onRemove={removeItem} />
          <CartSummary
            itemCount={itemCount}
            subtotal={subtotal}
            onClear={clearCart}
            onCheckout={finalizarCompra}
            checkingOut={enviando}
            disabled={authLoading}
            isGuest={!authLoading && !usuario}
            error={error}
          />
        </div>
      )}
    </main>
  );
}
