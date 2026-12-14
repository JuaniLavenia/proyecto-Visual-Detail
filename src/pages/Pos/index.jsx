import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuthStore from "../../stores/useAuthStore";
import usePosStore from "../../stores/usePosStore";
import { getPosSession, listStoreSellers, storeOrdersApi } from "../../lib/pos-api";
import Deliveries from "./Deliveries";
import PinDialog from "./PinDialog";
import SaleScreen from "./SaleScreen";
import Ticket from "./Ticket";
import WebOrders from "./WebOrders";

/**
 * Sales mode for the store account. First "who is selling?": the seller
 * taps their name and enters their PIN; then the sales screen, where every
 * sale records that seller. The seller can be switched at any time.
 */
export default function PosPage() {
  const navigate = useNavigate();
  const logoutWithApi = useAuthStore((state) => state.logoutWithApi);
  const { sellerToken, vendedor, setSeller, clearSeller } = usePosStore();
  // Web orders and deliveries act as the active seller; a stable object keeps
  // their loaders from re-running on every render
  const ordersApi = useMemo(() => storeOrdersApi(sellerToken), [sellerToken]);

  const [sucursal, setSucursal] = useState(null);
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [choosing, setChoosing] = useState(null);
  // Ticket of a web order just closed: { venta, numeroPedido, telefono }
  const [webTicket, setWebTicket] = useState(null);
  // Bumped when a sale or a closed order may have added a pending delivery
  const [deliveriesKey, setDeliveriesKey] = useState(0);

  // A rejected seller (expired, deactivated) asks for the PIN again
  const handleApiError = useCallback(
    (err, fallback) => {
      if (err?.code === "SELLER_REQUIRED") {
        clearSeller();
        return "";
      }
      return err?.message || fallback;
    },
    [clearSeller],
  );

  const handleOrderClosed = useCallback((venta, pedido) => {
    setWebTicket({ venta, numeroPedido: pedido.numeroPedido, telefono: pedido.telefono });
    if (venta.entrega) setDeliveriesKey((key) => key + 1);
  }, []);

  const handleSaleCreated = useCallback((venta) => {
    if (venta.entrega) setDeliveriesKey((key) => key + 1);
  }, []);

  const loadSellers = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setSellers(await listStoreSellers());
    } catch (err) {
      setLoadError(err?.message || "No se pudieron cargar los vendedores");
    } finally {
      setLoading(false);
    }
  }, []);

  // A saved seller is checked again: deactivated, expired or from another
  // account means the PIN has to be entered again
  useEffect(() => {
    if (!sellerToken) {
      loadSellers();
      return;
    }
    let cancelled = false;
    getPosSession(sellerToken)
      .then((session) => {
        if (cancelled) return;
        setSucursal(session.sucursal);
        setSeller(sellerToken, session.vendedor);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        // Only a rejected seller asks for the PIN again; a network hiccup keeps it
        if (err?.code === "SELLER_REQUIRED") clearSeller();
        else setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sellerToken, loadSellers, setSeller, clearSeller]);

  const handleSelected = ({ token, vendedor: selected }) => {
    setChoosing(null);
    setSeller(token, selected);
  };

  const handleLogout = () => {
    clearSeller();
    logoutWithApi();
    // /venta does not exist outside the store account: go to the shop home
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-gray-900">
        <div>
          <p className="text-sm text-white/60">Modo venta</p>
          <p className="text-lg font-semibold">{sucursal?.nombre || "Visual Detail"}</p>
        </div>
        <div className="flex items-center gap-3">
          {vendedor && sellerToken && (
            <>
              <span className="text-white/80">
                Atiende: <strong className="text-white">{vendedor.nombre}</strong>
              </span>
              <button
                type="button"
                onClick={clearSeller}
                className="min-h-12 px-4 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20"
              >
                Cambiar vendedor
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-12 px-4 rounded-xl text-white/80 hover:text-white hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-8">
        {sellerToken && vendedor ? (
          <>
            <h1 className="sr-only">Nueva venta</h1>
            {webTicket ? (
              <Ticket
                venta={webTicket.venta}
                sucursal={sucursal}
                numeroPedido={webTicket.numeroPedido}
                telefono={webTicket.telefono ?? undefined}
                onNewSale={() => setWebTicket(null)}
              />
            ) : (
              <>
                <WebOrders ordersApi={ordersApi} onApiError={handleApiError} onOrderClosed={handleOrderClosed} />
                <Deliveries ordersApi={ordersApi} refreshKey={deliveriesKey} onApiError={handleApiError} />
              </>
            )}
            {/* Kept mounted under a web order ticket so a sale in progress is not lost */}
            <div hidden={Boolean(webTicket)}>
              <SaleScreen
                sellerToken={sellerToken}
                sucursal={sucursal}
                onSellerRejected={clearSeller}
                onSaleCreated={handleSaleCreated}
              />
            </div>
          </>
        ) : (
          <section aria-labelledby="pos-who" className="max-w-3xl mx-auto">
            <h1 id="pos-who" className="text-3xl font-bold mb-6 text-center">
              ¿Quién atiende?
            </h1>
            {loading && <p className="text-center text-white/70">Cargando vendedores...</p>}
            {!loading && loadError && (
              <div role="alert" className="text-center">
                <p className="text-red-400 mb-4">{loadError}</p>
                <button
                  type="button"
                  onClick={loadSellers}
                  className="min-h-12 px-6 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20"
                >
                  Reintentar
                </button>
              </div>
            )}
            {!loading && !loadError && sellers.length === 0 && (
              <p className="text-center text-white/70">
                Todavía no hay vendedores. Pedile al administrador que los cargue en el panel.
              </p>
            )}
            {!loading && !loadError && sellers.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {sellers.map((seller) => (
                  <li key={seller._id}>
                    <button
                      type="button"
                      onClick={() => setChoosing(seller)}
                      className="w-full min-h-24 px-6 rounded-2xl text-2xl font-semibold bg-gray-900 border border-white/10 hover:bg-gray-800 focus-visible:outline-3 focus-visible:outline-blue-400"
                    >
                      {seller.nombre}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      <PinDialog vendedor={choosing} onSelected={handleSelected} onClose={() => setChoosing(null)} />
    </div>
  );
}
