import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { parseShippingCost, formatAddress } from "../../lib/delivery";
import { PAYMENT_METHODS } from "../../lib/pos-api";
import { ordersApiShape } from "./orders-api-shape";

/**
 * Native modal <dialog> that closes a web order at the store: it shows what
 * the client ordered and asks how they paid. Opened with showModal() while
 * `pedido` is set; Esc or "Cancelar" closes it without changes.
 */
export default function CloseOrderDialog({ pedido, ordersApi, onClosed, onApiError, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const errorId = useId();
  const shippingId = useId();
  const [medioPago, setMedioPago] = useState("");
  const [shippingText, setShippingText] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pedido) {
      setMedioPago("");
      setShippingText("");
      setError("");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pedido]);

  const isDelivery = pedido?.tipoEntrega === "envio";
  // The cost is set by hand when the order is closed; empty = no charge
  const shipping = isDelivery ? parseShippingCost(shippingText) : { value: 0, error: "" };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!medioPago) {
      setError("Elegí el medio de pago");
      return;
    }
    if (shipping.error) {
      setError(`Costo de envío: ${shipping.error}`);
      document.getElementById(shippingId)?.focus();
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const venta = await ordersApi.closeWebOrder(pedido._id, medioPago, isDelivery ? shipping.value : undefined);
      onClosed(venta, pedido);
    } catch (err) {
      // Closed or cancelled by someone else: the list is out of date
      setError(onApiError(err, "No se pudo cerrar el pedido"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="pos-dialog [scrollbar-color:var(--color-gray-500)_transparent] m-auto p-0 rounded-2xl border border-white/10 bg-gray-900 text-white max-w-md w-full shadow-2xl backdrop:bg-black/70"
    >
      {pedido && (
        <form onSubmit={handleSubmit} className="p-6" noValidate>
          <h1 id={titleId} className="text-2xl font-bold">
            Cerrar pedido #{pedido.numeroPedido}
          </h1>
          <p className="text-white/70 mb-4">{pedido.clienteNombre || "Cliente sin nombre"}</p>

          <ul className="divide-y divide-white/10 mb-3">
            {pedido.productos.map((producto, index) => (
              <li key={index} className="flex justify-between gap-3 py-2">
                <span>
                  {producto.cantidad} x {producto.nombre}
                </span>
                <span className="whitespace-nowrap">{formatPrice(producto.precio * producto.cantidad)}</span>
              </li>
            ))}
          </ul>
          {isDelivery && (
            <div className="mb-4 rounded-xl bg-white/5 border border-white/10 p-3">
              <p className="font-semibold">Envío a domicilio</p>
              <p className="text-white/80 mb-3">{formatAddress(pedido.direccionEnvio)}</p>
              <label htmlFor={shippingId} className="block text-white/80 mb-1">
                Costo de envío (opcional)
              </label>
              <input
                id={shippingId}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={shippingText}
                onChange={(e) => {
                  setShippingText(e.target.value);
                  setError("");
                }}
                placeholder="Ej: 1500"
                aria-invalid={shipping.error ? "true" : "false"}
                aria-describedby={`${shippingId}-help`}
                className="w-full min-h-14 px-4 text-lg rounded-xl bg-gray-800 border border-white/30 focus-visible:outline-3 focus-visible:outline-blue-400"
              />
              <p id={`${shippingId}-help`} className="text-white/60 text-sm mt-1">
                {shipping.error || "Si lo dejás vacío, no se cobra envío."}
              </p>
            </div>
          )}
          {isDelivery && shipping.value > 0 && (
            <p className="flex justify-between text-white/80 mb-1">
              <span>Envío</span>
              <span>{formatPrice(shipping.value)}</span>
            </p>
          )}
          <p className="flex justify-between text-xl font-bold mb-5">
            <span>Total</span>
            <span>{formatPrice(pedido.total + (shipping.value || 0))}</span>
          </p>

          <fieldset aria-describedby={errorId}>
            <legend className="text-white/80 mb-2">¿Cómo pagó?</legend>
            <div className="pos-payment grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((method, index) => (
                <label
                  key={method.value}
                  className={`min-h-12 px-3 flex items-center gap-2 rounded-xl border cursor-pointer ${
                    medioPago === method.value ? "border-blue-400 bg-blue-500/10" : "border-white/20 bg-white/5"
                  }`}
                >
                  <input
                    type="radio"
                    name="medioPago"
                    value={method.value}
                    checked={medioPago === method.value}
                    // First field of the dialog (the payment is the only choice)
                    autoFocus={index === 0}
                    onChange={() => {
                      setMedioPago(method.value);
                      setError("");
                    }}
                    className="w-5 h-5"
                  />
                  {method.label}
                </label>
              ))}
            </div>
          </fieldset>

          <p id={errorId} role="alert" className="min-h-6 mt-3 text-red-400">
            {error}
          </p>

          <div className="flex gap-3 mt-4">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex-1 min-h-12 px-4 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-12 px-4 rounded-xl font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? "Cerrando..." : isDelivery ? "Cobrado, queda para enviar" : "Cobrado y entregado"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

CloseOrderDialog.propTypes = {
  pedido: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    numeroPedido: PropTypes.number,
    clienteNombre: PropTypes.string,
    tipoEntrega: PropTypes.oneOf(["retiro", "envio"]),
    direccionEnvio: PropTypes.shape({
      calle: PropTypes.string,
      ciudad: PropTypes.string,
      indicaciones: PropTypes.string,
    }),
    productos: PropTypes.arrayOf(
      PropTypes.shape({ nombre: PropTypes.string, cantidad: PropTypes.number, precio: PropTypes.number }),
    ).isRequired,
    total: PropTypes.number,
  }),
  ordersApi: ordersApiShape.isRequired,
  onClosed: PropTypes.func.isRequired,
  onApiError: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
