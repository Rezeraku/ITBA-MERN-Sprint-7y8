import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Loading from '../components/ui/Loading.jsx';
import { getErrorMessage } from '../services/api.js';
import { getMisPedidos } from '../services/orderService.js';
import { formatCurrency } from '../utils/formatCurrency.js';

const formatoFecha = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatearFecha(valor) {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? 'fecha desconocida' : formatoFecha.format(fecha);
}

export default function MisPedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    setCargando(true);
    setError(null);

    getMisPedidos({ signal: controller.signal })
      .then((datos) => {
        if (!controller.signal.aborted) setPedidos(Array.isArray(datos) ? datos : []);
      })
      .catch((err) => {
        // Si la sesión venció, api.js ya dispara el logout y ProtectedRoute
        // redirige: no hace falta mostrar un error que va a desaparecer.
        if (controller.signal.aborted || err?.status === 401) return;
        setError(getErrorMessage(err, 'No pudimos cargar tus pedidos. Probá de nuevo.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });

    return () => controller.abort();
  }, [intento]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  return (
    <main className="pedidos">
      <header className="pedidos__header">
        <p className="pedidos__eyebrow">Hermanos Jota</p>
        <h1>Mis pedidos</h1>
        {!cargando && !error && pedidos.length > 0 && (
          <p className="pedidos__count">
            {pedidos.length} {pedidos.length === 1 ? 'pedido' : 'pedidos'}
          </p>
        )}
      </header>

      {cargando ? (
        <Loading>Cargando pedidos...</Loading>
      ) : error ? (
        <div className="state-message state-message--error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn--secondary" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      ) : pedidos.length === 0 ? (
        <section className="pedidos__vacio" aria-labelledby="pedidos-vacio-title">
          <h2 id="pedidos-vacio-title">Todavía no tenés pedidos</h2>
          <p>Cuando finalices una compra, la vas a ver acá.</p>
          <Link className="btn btn--primary" to="/productos">
            Explorar productos
          </Link>
        </section>
      ) : (
        <ul className="pedidos__lista">
          {pedidos.map((pedido) => (
            <li key={pedido.id} className="pedido">
              <div className="pedido__cabecera">
                <p className="pedido__fecha">Pedido del {formatearFecha(pedido.createdAt)}</p>
                <p className="pedido__total">{formatCurrency(pedido.total)}</p>
              </div>

              <ul className="pedido__items">
                {pedido.items.map((item, indice) => (
                  <li key={`${pedido.id}-${item.producto}-${indice}`} className="pedido__item">
                    <span>
                      <span className="pedido__item-cantidad">{item.cantidad} ×</span> {item.nombre}
                    </span>
                    <span className="pedido__item-subtotal">
                      {formatCurrency(item.precio * item.cantidad)}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
