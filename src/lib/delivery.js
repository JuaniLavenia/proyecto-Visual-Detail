/**
 * Delivery helpers shared by checkout, the profile and the sales mode:
 * the "Simple" address (street and number, city, optional notes), the
 * delivery types and the manual shipping cost. The limits mirror the
 * backend (validators/entrega.validators.js).
 */

export const DELIVERY_TYPES = {
  retiro: "Retiro en el local",
  envio: "Envío a domicilio",
};

export const deliveryLabel = (tipoEntrega) =>
  DELIVERY_TYPES[tipoEntrega] || DELIVERY_TYPES.retiro;

export const SHIPPING_TO_AGREE = "Costo de envío a coordinar";

export const ADDRESS_LIMITS = { calle: 120, ciudad: 60, indicaciones: 200 };

export const EMPTY_ADDRESS = { calle: "", ciudad: "", indicaciones: "" };

const ADDRESS_ERRORS = {
  calle: "Ingresá la calle y el número",
  ciudad: "Ingresá la ciudad",
};

const tooLong = (label, max) => `${label} no puede superar ${max} caracteres`;

const clean = (text) => (typeof text === "string" ? text.trim().replace(/\s+/g, " ") : "");

/** An address from the API (or null) as the editable form values */
export const addressToForm = (address) => ({
  calle: address?.calle || "",
  ciudad: address?.ciudad || "",
  indicaciones: address?.indicaciones || "",
});

/** True when the three form fields are empty */
export const isAddressFormEmpty = (form) =>
  !clean(form.calle) && !clean(form.ciudad) && !clean(form.indicaciones);

/**
 * Checks the form like the backend does. Returns { errors, address }:
 * `address` is the body to send ({ calle, ciudad, indicaciones? }) when
 * there are no errors.
 */
export function validateAddress(form) {
  const calle = clean(form.calle);
  const ciudad = clean(form.ciudad);
  const indicaciones = clean(form.indicaciones);
  const errors = {};

  if (!calle) errors.calle = ADDRESS_ERRORS.calle;
  else if (calle.length > ADDRESS_LIMITS.calle) {
    errors.calle = tooLong("La calle", ADDRESS_LIMITS.calle);
  }
  if (!ciudad) errors.ciudad = ADDRESS_ERRORS.ciudad;
  else if (ciudad.length > ADDRESS_LIMITS.ciudad) {
    errors.ciudad = tooLong("La ciudad", ADDRESS_LIMITS.ciudad);
  }
  if (indicaciones.length > ADDRESS_LIMITS.indicaciones) {
    errors.indicaciones = tooLong("Las indicaciones", ADDRESS_LIMITS.indicaciones);
  }

  return {
    errors,
    address: { calle, ciudad, ...(indicaciones && { indicaciones }) },
  };
}

/** "Lamadrid 50, Yerba Buena (Piso 2, timbre B)" */
export function formatAddress(address) {
  if (!address?.calle) return "";
  const base = [address.calle, address.ciudad].filter(Boolean).join(", ");
  return address.indicaciones ? `${base} (${address.indicaciones})` : base;
}

/** Same address once cleaned (missing notes count as empty) */
export function isSameAddress(a, b) {
  if (!a || !b) return false;
  return (
    clean(a.calle) === clean(b.calle) &&
    clean(a.ciudad) === clean(b.ciudad) &&
    clean(a.indicaciones) === clean(b.indicaciones)
  );
}

export const MAX_SHIPPING_COST = 9_999_999;

const SHIPPING_FORMAT = /^\d{1,7}([.,]\d{1,2})?$/;

/**
 * The shipping cost typed by the seller. Empty = 0 (no charge). Returns
 * { value, error }: `value` is a number, or null when the text is invalid.
 */
export function parseShippingCost(text) {
  const raw = typeof text === "string" ? text.trim() : "";
  if (!raw) return { value: 0, error: "" };
  if (!SHIPPING_FORMAT.test(raw)) {
    return { value: null, error: "Ingresá solo números (ej: 1500)" };
  }
  const value = Number(raw.replace(",", "."));
  if (value > MAX_SHIPPING_COST) {
    return { value: null, error: "El monto es demasiado grande" };
  }
  return { value, error: "" };
}
