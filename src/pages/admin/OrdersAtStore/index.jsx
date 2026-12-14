import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "../../../components/common/Icons";
import useAuthStore from "../../../stores/useAuthStore";
import { adminOrdersApi, listSellers, listStores } from "../../../lib/pos-api";
import WebOrders from "../../Pos/WebOrders";
import Deliveries from "../../Pos/Deliveries";
import Ticket from "../../Pos/Ticket";

const BUTTON_CLASS = "min-h-12 px-4 rounded-lg font-medium bg-raised border border-line-strong hover:bg-line";

/**
 * Admin "Pedidos y envíos": the owner closes web orders and marks deliveries
 * from the admin (on the phone too), as the seller linked to their user
 * ("Soy yo" in Vendedores), with the same screens as the sales mode.
 */
export default function AdminOrdersAtStore() {
  const userId = useAuthStore((state) => state.userId);
  const [vendedor, setVendedor] = useState(null);
  const [sucursal, setSucursal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Ticket of a web order just closed: { venta, numeroPedido, telefono }
  const [ticket, setTicket] = useState(null);
  const [deliveriesKey, setDeliveriesKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [sellers, stores] = await Promise.all([listSellers(), listStores()]);
      setVendedor(sellers.find((seller) => seller.activo && String(seller.usuario) === String(userId)) || null);
      setSucursal(stores.find((store) => store.principal) || null);
    } catch (err) {
      setLoadError(err?.message || "No se pudo cargar");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  // The linked seller was unlinked or deactivated meanwhile: ask to link one
  const handleApiError = useCallback((err, fallback) => {
    if (err?.code === "ADMIN_SELLER_REQUIRED") {
      setVendedor(null);
      return "";
    }
    return err?.message || fallback;
  }, []);

  const handleOrderClosed = useCallback((venta, pedido) => {
    setTicket({ venta, numeroPedido: pedido.numeroPedido, telefono: pedido.telefono });
    if (venta.entrega) setDeliveriesKey((key) => key + 1);
  }, []);

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12 text-fg">
      {/* Same title band as the other admin screens (clears the fixed header) */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex items-center gap-4">
          <Link
            to="/adm/dashboard"
            aria-label="Volver al panel"
            className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Pedidos y envíos</h1>
            <p className="text-muted mt-1">
              {vendedor ? (
                <>
                  Cerrás pedidos y marcás entregas como <strong className="text-fg">{vendedor.nombre}</strong>.
                </>
              ) : (
                "Cerrá pedidos web y marcá entregas desde el admin."
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading && <p className="text-muted">Cargando...</p>}
        {!loading && loadError && (
          <div role="alert">
            <p className="text-red-400 mb-3">{loadError}</p>
            <button type="button" onClick={load} className={BUTTON_CLASS}>
              Reintentar
            </button>
          </div>
        )}
        {!loading && !loadError && !vendedor && (
          <div className="max-w-xl rounded-xl bg-surface border border-line p-6">
            <h2 className="text-lg font-semibold mb-3">
              Primero elegí qué vendedor sos
              <span className="block mt-2 w-10 h-0.5 bg-accent rounded-full" aria-hidden="true" />
            </h2>
            <p className="text-muted mb-4">
              Las ventas y las entregas quedan a nombre de un vendedor. En Vendedores, tocá &quot;Soy yo&quot; en el tuyo
              y volvé acá.
            </p>
            <Link
              to="/adm/vendedores"
              className="inline-flex items-center min-h-12 px-5 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent"
            >
              Ir a Vendedores
            </Link>
          </div>
        )}
        {!loading && !loadError && vendedor && (
          <>
            {ticket ? (
              <Ticket
                venta={ticket.venta}
                sucursal={sucursal}
                numeroPedido={ticket.numeroPedido}
                telefono={ticket.telefono ?? undefined}
                onNewSale={() => setTicket(null)}
                doneLabel="Volver"
              />
            ) : (
              <>
                <WebOrders ordersApi={adminOrdersApi} onApiError={handleApiError} onOrderClosed={handleOrderClosed} />
                <Deliveries ordersApi={adminOrdersApi} refreshKey={deliveriesKey} onApiError={handleApiError} />
                <p className="text-muted">
                  Acá aparecen los pedidos web pendientes y los envíos por entregar. Se actualiza solo cada minuto.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
