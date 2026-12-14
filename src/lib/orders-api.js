import api from "./api";

/**
 * Orders API helpers (checkout + admin orders screen).
 * Errors are rejected by the api interceptor as handleError() objects:
 * { type, message, status, code, ... }.
 */

export const ORDER_STATUSES = ["Pendiente", "Completado", "Cancelado"];

export const PHONE_MIN_DIGITS = 8;
export const PHONE_MAX_DIGITS = 15;

const PHONE_ALLOWED_CHARS = /^[\d\s+()-]+$/;
const INTERNATIONAL_PHONE = new RegExp(
  `^\\+\\d{${PHONE_MIN_DIGITS},${PHONE_MAX_DIGITS}}$`,
);
const DIGITS_ONLY = /^\d+$/;
// Area codes in Argentina have 2 to 4 digits; the mobile "15" follows them
const AREA_CODE_LENGTHS = [2, 3, 4];

/**
 * National Argentine number (digits only, no "+") to the "+549" mobile
 * international format, or null when it is not one.
 */
function normalizeArgentinePhone(digits) {
  if (digits.startsWith("549") && digits.length === 13) return `+${digits}`;
  if (digits.startsWith("54") && digits.length === 12) {
    return `+549${digits.slice(2)}`;
  }

  // Trunk prefix "0"
  let national = digits.startsWith("0") ? digits.slice(1) : digits;
  if (national.length === 12) {
    const areaLength = AREA_CODE_LENGTHS.find(
      (len) => national.slice(len, len + 2) === "15",
    );
    if (areaLength !== undefined) {
      national = national.slice(0, areaLength) + national.slice(areaLength + 2);
    }
  }
  return national.length === 10 ? `+549${national}` : null;
}

/**
 * Mirrors the backend rule: digits, spaces, "+", "-" and parentheses are
 * accepted as typed. Numbers with a leading "+" are kept as "+" plus 8-15
 * digits; any other number is taken as Argentine and converted to "+549" +
 * area code + number. Returns null when the value is not a valid phone.
 */
export function normalizePhone(value) {
  if (typeof value !== "string" || !PHONE_ALLOWED_CHARS.test(value)) {
    return null;
  }
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (compact.startsWith("+")) {
    return INTERNATIONAL_PHONE.test(compact) ? compact : null;
  }
  return DIGITS_ONLY.test(compact) ? normalizeArgentinePhone(compact) : null;
}

/**
 * Digits only, for wa.me links. Returns "" when there is nothing usable.
 */
export function phoneDigits(phone) {
  return typeof phone === "string" ? phone.replace(/\D/g, "") : "";
}

// Validation errors answer 400 with { error: { message, code, details } }.
// Mutations accept the 400 here and reject with the same fields as
// handleError(), so screens can show the message and per-field details.
const ACCEPT_BAD_REQUEST = {
  validateStatus: (status) => (status >= 200 && status < 300) || status === 400,
};

function rejectBadRequest(res) {
  if (res.status !== 400) return res;
  const body = res.data || {};
  const details = Array.isArray(body.error?.details) ? body.error.details : [];
  const message = body.error?.message || "Datos inválidos";
  // Same fields as handleError() so screens can treat both alike.
  throw Object.assign(new Error(message), {
    type: "VALIDATION_ERROR",
    status: 400,
    code: body.error?.code || "VALIDATION_ERROR",
    details,
  });
}

/**
 * Creates an order for the logged-in user (owner comes from the token).
 * `productos` is [{ productId, cantidad }]: the backend looks each product
 * up, snapshots its name and the unit price for the buyer role, and rejects
 * unknown products with 400 PRODUCT_NOT_FOUND. The client never sends prices.
 * The order reserves its stock: when a line does not fit it rejects with
 * 409 OUT_OF_STOCK (message names each product and what is left) and
 * nothing is created, the cart included.
 * `telefono` is sent only when given; otherwise the backend uses the
 * profile phone and rejects with PHONE_REQUIRED when there is none.
 * `tipoEntrega` is "retiro" (default) or "envio". For "envio" the backend
 * needs an address: `direccion` ({ calle, ciudad, indicaciones? }) is sent
 * only when typed, and it also becomes the profile address; without it the
 * profile one is used and ADDRESS_REQUIRED rejects when there is none. The
 * shipping cost is never sent: it is agreed later and set at the store.
 * Resolves to the created order (lines { producto, nombre, cantidad, precio },
 * `total`, the normalized `telefono`, `tipoEntrega` and `direccionEnvio`).
 */
export async function createOrder({ productos, telefono, tipoEntrega, direccion }) {
  const body = { productos };
  if (telefono) body.telefono = telefono;
  if (tipoEntrega) body.tipoEntrega = tipoEntrega;
  if (direccion) body.direccion = direccion;
  const res = rejectBadRequest(
    await api.post("/api/pedidos", body, ACCEPT_BAD_REQUEST),
  );
  return res.data?.data || null;
}

/**
 * Admin: lists orders with server-side pagination, status filter and search.
 * Empty params are omitted so the backend applies its defaults.
 * Resolves to { pedidos, total, page, limit, totalPages }.
 */
export async function listAdminOrders(
  { page, limit, estado, search } = {},
  { signal } = {},
) {
  const params = {};
  if (page) params.page = page;
  if (limit) params.limit = limit;
  if (estado && estado !== "todos") params.estado = estado;
  if (search?.trim()) params.search = search.trim();

  const res = await api.get("/api/admin/pedidos", { params, signal });
  const data = res.data?.data || {};
  return {
    pedidos: data.pedidos || [],
    total: data.total ?? 0,
    page: data.page ?? page ?? 1,
    limit: data.limit ?? limit,
    totalPages: data.totalPages ?? 1,
  };
}

/**
 * Admin: changes an order status. Resolves to the updated order (its
 * `usuario` is not populated, so merge only the fields you need).
 */
export async function updateOrderStatus(orderId, nuevoEstado) {
  const res = await api.put(
    `/api/admin/pedidos/${encodeURIComponent(orderId)}/status`,
    { nuevoEstado },
  );
  return res.data?.data?.pedido ?? null;
}
