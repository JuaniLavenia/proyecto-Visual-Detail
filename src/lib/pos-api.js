import api from "./api";
import { ACCEPT_VALIDATION_ERRORS, rejectValidationError } from "./users-api";

/**
 * Sales mode ("modo venta") and seller management API helpers.
 *
 * The store account (role "sucursal") picks the active seller with a PIN
 * and gets a seller token that goes in the X-Seller-Token header. Seller
 * problems answer 403 (SELLER_REQUIRED), never 401, so they never end the
 * store session.
 */

export const SELLER_HEADER = "X-Seller-Token";

const withSeller = (sellerToken) => ({ headers: { [SELLER_HEADER]: sellerToken } });

// ---------- store account ----------

/** Active sellers of the account store: [{ _id, nombre }] */
export async function listStoreSellers() {
  const res = await api.get("/api/pos/vendedores");
  return res.data?.data || [];
}

/**
 * Checks the PIN. Resolves to { token, vendedor }. Rejects with code
 * INVALID_PIN (400, the message says the attempts left) or PIN_LOCKED (429).
 */
export async function selectSeller(vendedorId, pin) {
  const res = rejectValidationError(
    await api.post("/api/pos/vendedor-activo", { vendedorId, pin }, ACCEPT_VALIDATION_ERRORS),
  );
  return res.data?.data;
}

/** Resolves to { sucursal, vendedor } while the seller token is valid. */
export async function getPosSession(sellerToken) {
  const res = await api.get("/api/pos/sesion", withSeller(sellerToken));
  return res.data?.data;
}

// ---------- admin ----------

export async function listStores() {
  const res = await api.get("/api/sucursales");
  return res.data?.data || [];
}

/**
 * Daily summary of a store's sales. Without arguments the backend uses the
 * main store and today (Argentina day). `fecha` is YYYY-MM-DD.
 * Returns { sucursal, fecha, cantidadVentas, total, envios, mostrador,
 * pedidosWeb, porMedioPago: [{ medioPago, cantidad, total }],
 * porVendedor: [{ vendedor, nombre, cantidad, total }] }.
 */
export async function getDailySummary({ sucursal, fecha } = {}) {
  const res = await api.get("/api/ventas/resumen", {
    params: { ...(sucursal && { sucursal }), ...(fecha && { fecha }) },
  });
  return res.data?.data;
}

/** [{ _id, nombre, sucursales, activo, bloqueadoHasta }] (never the PIN) */
export async function listSellers() {
  const res = await api.get("/api/vendedores");
  return res.data?.data || [];
}

export async function createSeller({ nombre, pin }) {
  const res = rejectValidationError(
    await api.post("/api/vendedores", { nombre, pin }, ACCEPT_VALIDATION_ERRORS),
  );
  return res.data?.data;
}

/** changes: { nombre?, pin?, activo? }. A new PIN also unlocks the seller. */
export async function updateSeller(id, changes) {
  const res = rejectValidationError(
    await api.patch(`/api/vendedores/${encodeURIComponent(id)}`, changes, ACCEPT_VALIDATION_ERRORS),
  );
  return res.data?.data;
}

/** "Soy yo": links the seller to the admin making the call (one seller per admin) */
export async function linkSellerToMe(id) {
  const res = await api.put(`/api/vendedores/${encodeURIComponent(id)}/soy-yo`);
  return res.data?.data;
}

/** Unlinks the admin's own seller */
export async function unlinkSellerFromMe(id) {
  const res = await api.delete(`/api/vendedores/${encodeURIComponent(id)}/soy-yo`);
  return res.data?.data;
}

// ---------- sales (store account + active seller) ----------

// Payment methods of v1, in the order the screen shows them
export const PAYMENT_METHODS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "debito", label: "Débito" },
  { value: "credito", label: "Crédito" },
  { value: "mercadopago", label: "Mercado Pago" },
];

export const paymentLabel = (value) =>
  PAYMENT_METHODS.find((method) => method.value === value)?.label || value;

/** Whole catalog with the store stock: [{ _id, name, price, precioMayorista, capacity, stock }] */
export async function listPosCatalog(sellerToken) {
  const res = await api.get("/api/pos/productos", withSeller(sellerToken));
  return res.data?.data || [];
}

/**
 * Records a sale: lines are { productId, cantidad }; prices come from the
 * server (wholesale for a mayorista client). Without clienteId the sale is
 * for consumidor final; an unknown client rejects with CLIENT_NOT_FOUND.
 * With `entrega` ({ direccion }) the sale is "para enviar" (delivery
 * pending) and `costoEnvio` (manual, default 0) is added to the total.
 * Rejects with code OUT_OF_STOCK (409, the message names each
 * product and what is left), WRITE_CONFLICT (409) or SELLER_REQUIRED (403).
 */
export async function createSale(sellerToken, { lineas, medioPago, clienteId, entrega, costoEnvio }) {
  const body = {
    lineas,
    medioPago,
    ...(clienteId && { clienteId }),
    ...(entrega && { entrega, costoEnvio: costoEnvio ?? 0 }),
  };
  const res = rejectValidationError(
    await api.post("/api/pos/ventas", body, {
      ...ACCEPT_VALIDATION_ERRORS,
      ...withSeller(sellerToken),
    }),
  );
  return res.data?.data;
}

// ---------- web orders and deliveries ----------

/**
 * The web order and delivery calls, bound to who acts: the store account with
 * its active seller (sales mode) or the admin with their linked seller. Both
 * get the same answers; only the base path and the headers change.
 *
 * - listWebOrders(): pending web orders to hand over, oldest first:
 *   [{ _id, numeroPedido, fecha, clienteNombre, telefono, productos: [{ nombre, cantidad, precio }],
 *      total, tipoEntrega: "retiro" | "envio", direccionEnvio }]. Only the main store gets them.
 * - closeWebOrder(pedidoId, medioPago, costoEnvio): the order becomes Completado and a sale with
 *   its prices records the payment (no stock moves: the order reserved it). For an "envio" order
 *   the sale is a pending delivery and `costoEnvio` (manual, default 0) is added to its total.
 *   Rejects with ORDER_NOT_PENDING, ORDER_CHANGED or ORDER_NOT_CLOSABLE (409).
 * - listDeliveries(): pending deliveries, oldest first: [{ _id, numeroVenta, fecha,
 *   origen: "local" | "web", numeroPedido, clienteNombre, telefono, direccion,
 *   productos: [{ nombre, cantidad }], costoEnvio, total, medioPago }].
 * - markDelivered(ventaId): marks a delivery as delivered, once. Rejects with
 *   DELIVERY_ALREADY_DONE (409) or DELIVERY_NOT_FOUND (404).
 *
 * Who-acts problems reject with SELLER_REQUIRED (sales mode) or
 * ADMIN_SELLER_REQUIRED (admin), both 403.
 */
const ordersApiFor = (base, options) => ({
  async listWebOrders() {
    const res = await api.get(`${base}/pedidos`, options);
    return res.data?.data || [];
  },
  async closeWebOrder(pedidoId, medioPago, costoEnvio) {
    const body = { medioPago, ...(typeof costoEnvio === "number" && { costoEnvio }) };
    const res = rejectValidationError(
      await api.post(`${base}/pedidos/${encodeURIComponent(pedidoId)}/cerrar`, body, {
        ...ACCEPT_VALIDATION_ERRORS,
        ...options,
      }),
    );
    return res.data?.data;
  },
  async listDeliveries() {
    const res = await api.get(`${base}/envios`, options);
    return res.data?.data || [];
  },
  async markDelivered(ventaId) {
    const res = await api.post(`${base}/envios/${encodeURIComponent(ventaId)}/entregado`, {}, options);
    return res.data?.data;
  },
});

/** Sales mode: the store account acting as its active seller */
export const storeOrdersApi = (sellerToken) => ordersApiFor("/api/pos", withSeller(sellerToken));

/** Admin: the admin acting as the seller linked to their user ("Soy yo") */
export const adminOrdersApi = ordersApiFor("/api/pos-admin", {});

// ---------- clients ----------

/**
 * Price that applies to a product for a client: wholesale for a mayorista
 * when the product has one, retail otherwise (the server applies the same
 * rule; this is only the preview).
 */
export const unitPriceFor = (product, cliente) =>
  cliente?.role === "mayorista" && typeof product.precioMayorista === "number"
    ? product.precioMayorista
    : product.price;

export const clientRoleLabel = (role) => (role === "mayorista" ? "Mayorista" : "Minorista");

/**
 * Active clients matching name, email or phone:
 * [{ _id, name, phone, role, direccion? }] (the address prefills a delivery)
 */
export async function searchClients(sellerToken, q, { signal } = {}) {
  const res = await api.get("/api/pos/clientes", { ...withSeller(sellerToken), params: { q }, signal });
  return res.data?.data || [];
}

/**
 * Registers a new client (always minorista) and mails them an invite.
 * Resolves to { cliente, inviteSent }. When the email already belongs to a
 * client it rejects with code CLIENT_EXISTS and `cliente` (to offer it).
 */
export async function createClient(sellerToken, { name, phone, email }) {
  const res = rejectValidationError(
    await api.post("/api/pos/clientes", { name, phone, email }, {
      ...withSeller(sellerToken),
      validateStatus: (status) => (status >= 200 && status < 300) || status === 400 || status === 409,
    }),
  );
  if (res.status === 409) {
    const error = res.data?.error || {};
    throw Object.assign(new Error(error.message || "Ese email ya está registrado"), {
      status: 409,
      code: error.code,
      cliente: error.details?.cliente || null,
    });
  }
  return res.data?.data;
}
