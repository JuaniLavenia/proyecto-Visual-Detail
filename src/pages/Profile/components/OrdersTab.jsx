import { useState } from "react";
import useSWR from "swr";
import Swal from "sweetalert2";
import api from "../../../lib/api";
import { formatPrice } from "../../../lib/pricing";
import { SHIPPING_TO_AGREE, deliveryLabel, formatAddress } from "../../../lib/delivery";
import useAuthStore from "../../../stores/useAuthStore";
import { Check, Close, Clock, Exclamation, Package } from "../../../components/common/Icons";
import "./OrdersTab.css";

// The api interceptor does not unwrap: the body is { success, data: { pedidos } }.
const ordersFetcher = (url) =>
  api.get(url).then((res) => res.data?.data?.pedidos || []);

// Legacy lines have no `precio`, and the oldest ones no `cantidad` either:
// their subtotal is unknown too ("—" instead of $0 or NaN).
const hasQuantity = (producto) => Number.isFinite(producto.cantidad);

const lineSubtotal = (producto) =>
  Number.isFinite(producto.precio) && hasQuantity(producto)
    ? producto.precio * producto.cantidad
    : undefined;

const OrdersTab = () => {
  const userId = useAuthStore((state) => state.userId);
  // Keyed by userId so another user's cached orders can never be shown; SWR
  // revalidates on every mount, so new orders appear without a reload.
  const {
    data: ordersInfo,
    error: fetchError,
    isLoading: isFetching,
    isValidating,
    mutate,
  } = useSWR(userId ? `/api/pedidos/${userId}` : null, ordersFetcher);

  // A retry hides the previous error while the new request is in flight.
  const isLoading = isFetching || (Boolean(fetchError) && isValidating);
  const error = !userId
    ? "Debes iniciar sesión nuevamente"
    : fetchError
      ? "No se pudieron cargar los pedidos"
      : "";
  const fetchOrders = () => mutate();
  const [cancellingId, setCancellingId] = useState(null);

  const handleCancel = async (orderId) => {
    if (cancellingId) return;
    setCancellingId(orderId);
    try {
      await api.put(`/api/pedido/cancelar/${encodeURIComponent(orderId)}`);
      await mutate();
    } catch (err) {
      console.error("Error cancelling order:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err?.message || "No se pudo cancelar el pedido",
      });
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusStyle = (estado) => {
    switch (estado) {
      case "Completado":
        return {
          bg: "bg-green-500/10",
          text: "text-green-400",
          border: "border-green-500/20",
        };
      case "Cancelado":
        return {
          bg: "bg-red-500/10",
          text: "text-red-400",
          border: "border-red-500/20",
        };
      case "Pendiente":
        return {
          bg: "bg-amber-400/10",
          text: "text-amber-400",
          border: "border-amber-400/20",
        };
      default:
        return {
          bg: "bg-raised",
          text: "text-muted",
          border: "border-line",
        };
    }
  };

  const getStatusIcon = (estado) => {
    switch (estado) {
      case "Completado":
        return <Check className="w-5 h-5" />;
      case "Cancelado":
        return <Close className="w-5 h-5" />;
      case "Pendiente":
        return <Clock className="w-5 h-5" />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-32 bg-raised rounded-xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="flex justify-center mb-4 text-muted"><Exclamation width="48px" height="48px" strokeWidth="1.5" /></div>
        <h3 className="text-lg font-semibold text-fg mb-2">{error}</h3>
        <button
          onClick={fetchOrders}
          className="mt-4 px-6 py-2 min-h-11 bg-accent text-on-accent font-semibold rounded-lg hover:bg-accent-hover"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!ordersInfo || ordersInfo.length === 0) {
    return (
      <div className="text-center py-12">
        <div
          className="w-16 h-16 mx-auto mb-4 bg-accent/10 rounded-2xl flex items-center justify-center text-accent"
          aria-hidden="true"
        >
          <Package className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-semibold text-fg mb-2">
          No tienes pedidos
        </h3>
        <p className="text-muted">
          Cuando realices un pedido, aparecerá aquí
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-fg mb-6">
        Mis Pedidos
        <span className="block mt-2 w-10 h-0.5 bg-accent rounded-full" aria-hidden="true" />
      </h2>

      {ordersInfo.map((order) => {
        const statusStyle = getStatusStyle(order.estado);

        return (
          <div
            key={order._id}
            className={`bg-surface border ${statusStyle.border} rounded-xl p-5 hover:bg-raised transition-colors`}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg text-fg font-semibold">
                  Pedido #{order.numeroPedido}
                </h3>
                <p className="text-muted text-sm">ID: {order._id}</p>
              </div>
              <div
                className={`flex items-center gap-2 px-3 py-1.5 ${statusStyle.bg} ${statusStyle.text} rounded-full text-sm font-medium`}
              >
                {getStatusIcon(order.estado)}
                {order.estado}
              </div>
            </div>

            {/* Products */}
            <div className="space-y-2 mb-4">
              <p className="text-muted text-sm font-medium">Productos:</p>
              {order.productos?.map((producto, index) => (
                <div
                  key={producto._id ?? index}
                  className="flex items-center justify-between gap-3 py-2 px-3 bg-raised rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-fg break-words">{producto.nombre}</p>
                    <p className="text-muted text-sm">
                      {hasQuantity(producto) ? `x${producto.cantidad}` : "x —"}{" "}
                      · {formatPrice(producto.precio)} c/u
                    </p>
                  </div>
                  <span className="text-muted text-sm font-medium flex-shrink-0">
                    {formatPrice(lineSubtotal(producto))}
                  </span>
                </div>
              ))}
            </div>

            {/* How it is received (orders from before deliveries are pickups) */}
            <p className="text-muted text-sm mb-4">
              <span className="text-muted">Entrega: </span>
              {deliveryLabel(order.tipoEntrega)}
              {order.tipoEntrega === "envio" && (
                <>
                  {order.direccionEnvio && (
                    <span className="block break-words">
                      {formatAddress(order.direccionEnvio)}
                    </span>
                  )}
                  <span className="block text-muted">
                    {order.costoEnvio > 0
                      ? `Envío: ${formatPrice(order.costoEnvio)}`
                      : SHIPPING_TO_AGREE}
                  </span>
                </>
              )}
            </p>

            {/* Total & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
              <div className="text-fg font-semibold">
                Total: {formatPrice(order.total)}
              </div>

              {order.estado === "Pendiente" && (
                <button
                  onClick={() => handleCancel(order._id)}
                  disabled={Boolean(cancellingId)}
                  className="px-4 py-2 min-h-11 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {cancellingId === order._id
                    ? "Cancelando..."
                    : "Cancelar Pedido"}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default OrdersTab;
