import PropTypes from "prop-types";
import AddressFields from "../../components/shared/AddressFields";
import {
  DELIVERY_TYPES,
  SHIPPING_TO_AGREE,
  formatAddress,
} from "../../lib/delivery";

const OPTIONS = ["retiro", "envio"];

/**
 * Delivery block of the checkout modal: pickup or home delivery.
 * - Envio with a profile address and not editing: shows it with "Cambiar".
 * - Envio otherwise: the address inputs (street and number, city, notes),
 *   asked only when the profile has none. A typed address is saved to the
 *   profile by the backend, like the phone.
 * The shipping cost is never asked here: "Costo de envío a coordinar".
 */
function CheckoutDeliveryField({
  tipoEntrega,
  storedAddress,
  editing,
  form,
  errors,
  serverError,
  disabled,
  checking,
  onTipoChange,
  onFormChange,
  onEdit,
  onCancelEdit,
  onSubmit,
}) {
  const showForm = !storedAddress || editing;

  return (
    <fieldset className="mt-3 min-w-0" disabled={disabled}>
      <legend className="text-muted text-sm mb-2">¿Cómo lo recibís?</legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {OPTIONS.map((option) => (
          <label
            key={option}
            className={`min-h-11 px-3 py-2 flex items-center gap-2 rounded-lg border cursor-pointer text-sm ${
              tipoEntrega === option
                ? "border-fg bg-raised text-fg"
                : "border-line bg-surface text-muted hover:bg-raised"
            }`}
          >
            <input
              type="radio"
              name="checkout-tipo-entrega"
              value={option}
              checked={tipoEntrega === option}
              onChange={() => onTipoChange(option)}
              className="w-4 h-4 accent-accent"
            />
            {DELIVERY_TYPES[option]}
          </label>
        ))}
      </div>

      {tipoEntrega === "envio" && (
        <div className="mt-3">
          <p className="text-muted text-xs mb-3">{SHIPPING_TO_AGREE}</p>

          {checking ? (
            <div className="p-3 bg-raised rounded-lg">
              <p className="text-muted text-sm">Verificando tu dirección...</p>
            </div>
          ) : showForm ? (
            <div>
              {storedAddress && (
                <div className="flex justify-end mb-2">
                  <button
                    type="button"
                    onClick={onCancelEdit}
                    className="text-muted hover:text-fg text-xs"
                  >
                    Usar {formatAddress(storedAddress)}
                  </button>
                </div>
              )}
              <AddressFields
                idPrefix="checkout-address"
                value={form}
                errors={errors}
                autofill
                onChange={onFormChange}
                onSubmit={onSubmit}
              />
              {serverError ? (
                <p role="alert" className="text-red-400 text-xs mt-2">
                  {serverError}
                </p>
              ) : (
                <p className="text-muted text-xs mt-2">
                  Queda guardada en tu perfil para tus próximos pedidos.
                </p>
              )}
            </div>
          ) : (
            <div className="p-3 bg-raised rounded-lg flex items-center justify-between gap-3">
              <p className="text-muted text-sm min-w-0">
                Lo enviamos a{" "}
                <span className="text-fg font-medium break-words">
                  {formatAddress(storedAddress)}
                </span>
              </p>
              <button
                type="button"
                onClick={onEdit}
                className="text-muted hover:text-fg underline text-sm font-medium shrink-0"
              >
                Cambiar
              </button>
            </div>
          )}
        </div>
      )}
    </fieldset>
  );
}

CheckoutDeliveryField.propTypes = {
  tipoEntrega: PropTypes.oneOf(OPTIONS).isRequired,
  storedAddress: PropTypes.shape({
    calle: PropTypes.string,
    ciudad: PropTypes.string,
    indicaciones: PropTypes.string,
  }),
  editing: PropTypes.bool,
  form: PropTypes.shape({
    calle: PropTypes.string,
    ciudad: PropTypes.string,
    indicaciones: PropTypes.string,
  }).isRequired,
  errors: PropTypes.object,
  serverError: PropTypes.string,
  disabled: PropTypes.bool,
  checking: PropTypes.bool,
  onTipoChange: PropTypes.func.isRequired,
  onFormChange: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default CheckoutDeliveryField;
