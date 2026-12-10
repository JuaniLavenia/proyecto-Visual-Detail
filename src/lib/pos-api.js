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
