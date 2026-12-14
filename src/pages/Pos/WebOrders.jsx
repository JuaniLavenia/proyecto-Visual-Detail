import { useCallback, useEffect, useId, useState } from "react";
import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { deliveryLabel, formatAddress } from "../../lib/delivery";
import CloseOrderDialog from "./CloseOrderDialog";
import { ordersApiShape } from "./orders-api-shape";

// New web orders arrive while the store is open
const REFRESH_MS = 60_000;
// From this age an order is flagged as overdue
const OVERDUE_DAYS = 2;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const relative = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

/**
 * "hace 5 minutos", "hace 3 horas", "anteayer", "hace 4 días". An elapsed
 * label between two instants: no time zone or calendar math is involved, so
 * Intl.RelativeTimeFormat over the millisecond difference is enough.
 */
export const orderAge = (fecha, now = Date.now()) => {
  const elapsed = Math.max(0, now - new Date(fecha).getTime());
  if (elapsed < HOUR) return relative.format(-Math.max(1, Math.floor(elapsed / MINUTE)), "minute");
  if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), "hour");
  return relative.format(-Math.floor(elapsed / DAY), "day");
};

const isOverdue = (fecha, now) => now - new Date(fecha).getTime() >= OVERDUE_DAYS * DAY;

/**
 * Pending web orders at the store, oldest first, so nobody forgets to hand
 * them over. "Cerrar" asks how the client paid and shows the ticket. Only
 * the main store gets orders; elsewhere the section stays hidden.
 * `ordersApi` says who acts: the sales mode seller or the admin's own seller.
 */
export default function WebOrders({ ordersApi, onApiError, onOrderClosed }) {
  const titleId = useId();
  const [orders, setOrders] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [closing, setClosing] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setOrders(await ordersApi.listWebOrders());
      setLoadError("");
    } catch (err) {
      setLoadError(onApiError(err, "No se pudieron cargar los pedidos web"));
    } finally {
      setLoaded(true);
      setNow(Date.now());
    }
  }, [ordersApi, onApiError]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const handleClosed = (venta, pedido) => {
    setClosing(null);
    setOrders((current) => current.filter((order) => order._id !== pedido._id));
    onOrderClosed(venta, pedido);
  };

  const handleApiError = (err, fallback) => {
    // Someone else closed or cancelled it: refresh so it disappears
    if (["ORDER_NOT_PENDING", "ORDER_CHANGED"].includes(err?.code)) load();
    return onApiError(err, fallback);
  };

  if (!loaded || (orders.length === 0 && !loadError)) return null;

  return (
    <section aria-labelledby={titleId} className="mb-8 rounded-2xl bg-gray-900 border border-amber-400/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 id={titleId} className="text-xl font-semibold">
          Pedidos web para entregar ({orders.length})
        </h2>
        <button
          type="button"
          onClick={load}
          className="min-h-12 px-4 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20"
        >
          Actualizar
        </button>
      </div>

      {loadError && (
        <p role="alert" className="text-red-400 mb-3">
          {loadError}
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {orders.map((order) => {
          const overdue = isOverdue(order.fecha, now);
          return (
            <li key={order._id} className="rounded-xl bg-gray-800 border border-white/10 p-4 flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-lg font-semibold">
                  Pedido #{order.numeroPedido} · {order.clienteNombre || "Sin nombre"}
                </p>
                <p className={overdue ? "font-semibold text-amber-300" : "text-white/70"}>
                  {overdue && <span aria-hidden="true">⚠ </span>}
                  Hecho <time dateTime={new Date(order.fecha).toISOString()}>{orderAge(order.fecha, now)}</time>
                  {overdue && <span className="sr-only"> (demorado)</span>}
                </p>
              </div>
              <p>
                <strong className="font-semibold">{deliveryLabel(order.tipoEntrega)}</strong>
                {order.tipoEntrega === "envio" && order.direccionEnvio && (
                  <span className="block text-white/80">{formatAddress(order.direccionEnvio)}</span>
                )}
              </p>
              {order.telefono && (
                <a href={`tel:${order.telefono}`} className="text-blue-300 underline w-fit">
                  {order.telefono}
                </a>
              )}
              <ul className="text-white/80">
                {order.productos.map((producto, index) => (
                  <li key={index}>
                    {producto.cantidad} x {producto.nombre}
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 mt-auto pt-2">
                <span className="text-lg font-bold">{formatPrice(order.total)}</span>
                <button
                  type="button"
                  onClick={() => setClosing(order)}
                  className="min-h-12 px-5 rounded-xl font-semibold bg-blue-600 hover:bg-blue-500"
                >
                  Cerrar pedido
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <CloseOrderDialog
        pedido={closing}
        ordersApi={ordersApi}
        onClosed={handleClosed}
        onApiError={handleApiError}
        onClose={() => setClosing(null)}
      />
    </section>
  );
}

WebOrders.propTypes = {
  ordersApi: ordersApiShape.isRequired,
  onApiError: PropTypes.func.isRequired,
  onOrderClosed: PropTypes.func.isRequired,
};
