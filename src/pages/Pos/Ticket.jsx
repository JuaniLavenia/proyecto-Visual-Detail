import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { formatAddress } from "../../lib/delivery";
import { paymentLabel } from "../../lib/pos-api";

const NOT_AN_INVOICE = "Comprobante no válido como factura";

const formatDate = (date) =>
  new Date(date).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });

/**
 * wa.me link: straight to the client's chat when their phone is known
 * (stored as "+549..."; wa.me wants digits only), otherwise the contact picker.
 */
export function whatsappLink(text, telefono) {
  const digits = typeof telefono === "string" ? telefono.replace(/\D/g, "") : "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Plain-text ticket for WhatsApp */
export function ticketText(venta, sucursal, { numeroPedido } = {}) {
  const lines = venta.lineas.map(
    (linea) =>
      `${linea.cantidad} x ${linea.nombre}${linea.capacity ? ` ${linea.capacity}` : ""} — ${formatPrice(linea.subtotal)}`,
  );
  return [
    `Visual Detail — ${sucursal?.nombre || "Local"}`,
    `Venta #${venta.numeroVenta} — ${formatDate(venta.createdAt)}`,
    ...(numeroPedido ? [`Pedido web #${numeroPedido}`] : []),
    `Atendió: ${venta.vendedorNombre}`,
    `Cliente: ${venta.clienteNombre || "Consumidor final"}`,
    "",
    ...lines,
    ...(venta.entrega
      ? [
          "",
          `Envío a domicilio: ${formatAddress(venta.entrega.direccion)}`,
          venta.costoEnvio > 0 ? `Envío: ${formatPrice(venta.costoEnvio)}` : "Envío: sin cargo",
        ]
      : []),
    "",
    `Total: ${formatPrice(venta.total)}`,
    `Pago: ${paymentLabel(venta.medioPago)}`,
    "",
    NOT_AN_INVOICE,
    "¡Gracias por tu compra!",
  ].join("\n");
}

/**
 * On-screen ticket of a store sale. The `.pos-ticket` block is the only
 * thing printed (80 mm layout, see index.css) for a future ticket printer.
 */
export default function Ticket({ venta, sucursal, telefono, numeroPedido, onNewSale, doneLabel = "Nueva venta" }) {
  const whatsappUrl = whatsappLink(ticketText(venta, sucursal, { numeroPedido }), telefono);

  return (
    <section aria-labelledby="ticket-title" className="max-w-md mx-auto">
      <article className="pos-ticket bg-white text-gray-900 rounded-2xl p-6 font-mono text-sm shadow-xl">
        <header className="text-center border-b border-dashed border-gray-400 pb-3 mb-3">
          <p className="text-lg font-bold">Visual Detail</p>
          <p>{sucursal?.nombre}</p>
          <h1 id="ticket-title" className="font-bold mt-2">
            Venta #{venta.numeroVenta}
          </h1>
          {numeroPedido && <p>Pedido web #{numeroPedido}</p>}
          <p>{formatDate(venta.createdAt)}</p>
          <p>Atendió: {venta.vendedorNombre}</p>
          <p>Cliente: {venta.clienteNombre || "Consumidor final"}</p>
        </header>

        <table className="w-full">
          <caption className="sr-only">Productos vendidos</caption>
          <thead>
            <tr className="text-left">
              <th scope="col">Producto</th>
              <th scope="col" className="text-right">
                Importe
              </th>
            </tr>
          </thead>
          <tbody>
            {venta.lineas.map((linea) => (
              <tr key={String(linea.producto)} className="align-top">
                <td className="py-1 pr-2">
                  {linea.cantidad} x {linea.nombre}
                  {linea.capacity ? ` ${linea.capacity}` : ""}
                  {linea.cantidad > 1 && (
                    <span className="block text-gray-500">{formatPrice(linea.precioUnitario)} c/u</span>
                  )}
                </td>
                <td className="py-1 text-right whitespace-nowrap">{formatPrice(linea.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <footer className="border-t border-dashed border-gray-400 mt-3 pt-3">
          {venta.entrega && (
            <>
              <p className="flex justify-between">
                <span>Envío a domicilio</span>
                <span>{venta.costoEnvio > 0 ? formatPrice(venta.costoEnvio) : "Sin cargo"}</span>
              </p>
              <p className="mb-2 break-words">Entregar en: {formatAddress(venta.entrega.direccion)}</p>
            </>
          )}
          <p className="flex justify-between text-base font-bold">
            <span>Total</span>
            <span>{formatPrice(venta.total)}</span>
          </p>
          <p>Pago: {paymentLabel(venta.medioPago)}</p>
          <p className="text-center mt-3">{NOT_AN_INVOICE}</p>
          <p className="text-center">¡Gracias por tu compra!</p>
        </footer>
      </article>

      <div className="pos-ticket-actions grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-12 px-4 rounded-lg flex items-center justify-center font-semibold bg-green-700 hover:bg-green-600 text-white"
        >
          Enviar por WhatsApp
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-12 px-4 rounded-lg bg-raised hover:bg-line border border-line-strong text-fg"
        >
          Imprimir
        </button>
        <button
          type="button"
          onClick={onNewSale}
          className="min-h-12 px-4 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent"
        >
          {doneLabel}
        </button>
      </div>
    </section>
  );
}

Ticket.propTypes = {
  venta: PropTypes.object.isRequired,
  sucursal: PropTypes.shape({ nombre: PropTypes.string }),
  // The client's phone, to send the ticket straight to their chat
  telefono: PropTypes.string,
  // Set when the sale closed a web order
  numeroPedido: PropTypes.number,
  onNewSale: PropTypes.func.isRequired,
  // Text of the button that leaves the ticket ("Nueva venta" in the sales mode)
  doneLabel: PropTypes.string,
};
