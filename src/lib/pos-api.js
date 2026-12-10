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

/** Whole catalog with the store stock: [{ _id, name, price, capacity, stock }] */
export async function listPosCatalog(sellerToken) {
  const res = await api.get("/api/pos/productos", withSeller(sellerToken));
  return res.data?.data || [];
}

/**
 * Records a sale: lines are { productId, cantidad }; prices come from the
 * server. Rejects with code OUT_OF_STOCK (409, the message names each
 * product and what is left), WRITE_CONFLICT (409) or SELLER_REQUIRED (403).
 */
export async function createSale(sellerToken, { lineas, medioPago }) {
  const res = rejectValidationError(
    await api.post("/api/pos/ventas", { lineas, medioPago }, {
      ...ACCEPT_VALIDATION_ERRORS,
      ...withSeller(sellerToken),
    }),
  );
  return res.data?.data;
}
