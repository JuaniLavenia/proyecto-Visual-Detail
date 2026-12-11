import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { closeWebOrder, PAYMENT_METHODS } from "../../lib/pos-api";

/**
 * Native modal <dialog> that closes a web order at the store: it shows what
 * the client ordered and asks how they paid. Opened with showModal() while
 * `pedido` is set; Esc or "Cancelar" closes it without changes.
 */
export default function CloseOrderDialog({ pedido, sellerToken, onClosed, onApiError, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const errorId = useId();
  const [medioPago, setMedioPago] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pedido) {
      setMedioPago("");
      setError("");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pedido]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!medioPago) {
      setError("Elegí el medio de pago");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const venta = await closeWebOrder(sellerToken, pedido._id, medioPago);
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
      className="pos-dialog m-auto p-0 rounded-2xl border border-white/10 bg-gray-900 text-white max-w-md w-full shadow-2xl backdrop:bg-black/70"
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
          <p className="flex justify-between text-xl font-bold mb-5">
            <span>Total</span>
            <span>{formatPrice(pedido.total)}</span>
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
              {submitting ? "Cerrando..." : "Cobrado y entregado"}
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
    productos: PropTypes.arrayOf(
      PropTypes.shape({ nombre: PropTypes.string, cantidad: PropTypes.number, precio: PropTypes.number }),
    ).isRequired,
    total: PropTypes.number,
  }),
  sellerToken: PropTypes.string.isRequired,
  onClosed: PropTypes.func.isRequired,
  onApiError: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
