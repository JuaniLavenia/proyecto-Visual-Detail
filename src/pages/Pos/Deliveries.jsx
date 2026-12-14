import { useCallback, useEffect, useId, useState } from "react";
import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { formatAddress } from "../../lib/delivery";
import { paymentLabel } from "../../lib/pos-api";
import { orderAge } from "./WebOrders";
import { ordersApiShape } from "./orders-api-shape";

// Deliveries are added while the store is open (web orders closed, sales)
const REFRESH_MS = 60_000;

/**
 * "Envíos pendientes": the sales to deliver, from web orders closed at the
 * store and from counter sales "para enviar", oldest first. "Marcar
 * entregado" asks to confirm first (it cannot be undone) and the server marks
 * it once, so two devices tapping at the same time never double count.
 * `refreshKey` changes when a sale or a closed order may have added one.
 * `ordersApi` says who acts: the sales mode seller or the admin's own seller.
 */
export default function Deliveries({ ordersApi, refreshKey, onApiError }) {
  const titleId = useId();
  const [deliveries, setDeliveries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  // The delivery waiting for the "sí, entregado" tap, and the one being saved
  const [confirming, setConfirming] = useState(null);
  const [saving, setSaving] = useState(null);
  const [actionError, setActionError] = useState({ id: null, message: "" });

  const load = useCallback(async () => {
    try {
      setDeliveries(await ordersApi.listDeliveries());
      setLoadError("");
    } catch (err) {
      setLoadError(onApiError(err, "No se pudieron cargar los envíos"));
    } finally {
      setLoaded(true);
      setNow(Date.now());
    }
  }, [ordersApi, onApiError]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, refreshKey]);

  const handleDelivered = async (delivery) => {
    if (saving) return;
    setSaving(delivery._id);
    setActionError({ id: null, message: "" });
    try {
      await ordersApi.markDelivered(delivery._id);
      setDeliveries((current) => current.filter((item) => item._id !== delivery._id));
      setConfirming(null);
    } catch (err) {
      // Someone else marked it first: refresh so it disappears
      if (["DELIVERY_ALREADY_DONE", "DELIVERY_NOT_FOUND"].includes(err?.code)) load();
      const message = onApiError(err, "No se pudo marcar el envío como entregado");
      setActionError({ id: delivery._id, message });
      setConfirming(null);
    } finally {
      setSaving(null);
    }
  };

  if (!loaded || (deliveries.length === 0 && !loadError)) return null;

  return (
    <section aria-labelledby={titleId} className="mb-8 rounded-2xl bg-gray-900 border border-sky-400/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 id={titleId} className="text-xl font-semibold">
          Envíos pendientes ({deliveries.length})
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
        {deliveries.map((delivery) => (
          <li key={delivery._id} className="rounded-xl bg-gray-800 border border-white/10 p-4 flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-lg font-semibold">
                {delivery.origen === "web" ? `Pedido web #${delivery.numeroPedido}` : `Venta #${delivery.numeroVenta}`}
                {" · "}
                {delivery.clienteNombre || "Consumidor final"}
              </p>
              <p className="text-white/70">
                Hecho <time dateTime={new Date(delivery.fecha).toISOString()}>{orderAge(delivery.fecha, now)}</time>
              </p>
            </div>
            <p>
              <span className="text-white/60">Entregar en: </span>
              <strong className="font-semibold">{formatAddress(delivery.direccion)}</strong>
            </p>
            {delivery.telefono && (
              <a href={`tel:${delivery.telefono}`} className="text-blue-300 underline w-fit">
                {delivery.telefono}
              </a>
            )}
            <ul className="text-white/80">
              {delivery.productos.map((producto, index) => (
                <li key={index}>
                  {producto.cantidad} x {producto.nombre}
                </li>
              ))}
            </ul>
            <p className="text-white/70">
              {delivery.costoEnvio > 0 ? `Envío: ${formatPrice(delivery.costoEnvio)} · ` : "Sin cargo de envío · "}
              Pago: {paymentLabel(delivery.medioPago)}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
              <span className="text-lg font-bold">{formatPrice(delivery.total)}</span>
              {confirming === delivery._id ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    disabled={saving === delivery._id}
                    className="min-h-12 px-4 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 disabled:opacity-50"
                  >
                    Todavía no
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelivered(delivery)}
                    disabled={saving === delivery._id}
                    className="min-h-12 px-5 rounded-xl font-semibold bg-green-600 hover:bg-green-500 disabled:opacity-50"
                  >
                    {saving === delivery._id ? "Guardando..." : "Sí, se entregó"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(delivery._id);
                    setActionError({ id: null, message: "" });
                  }}
                  className="min-h-12 px-5 rounded-xl font-semibold bg-blue-600 hover:bg-blue-500"
                >
                  Marcar entregado
                </button>
              )}
            </div>
            {actionError.id === delivery._id && (
              <p role="alert" className="text-red-400">
                {actionError.message}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

Deliveries.propTypes = {
  ordersApi: ordersApiShape.isRequired,
  refreshKey: PropTypes.number,
  onApiError: PropTypes.func.isRequired,
};
