import PropTypes from "prop-types";

/**
 * Contact phone block of the checkout modal.
 * - With a stored phone and not editing: shows it with a "cambiar" link.
 * - Otherwise: a required phone input with helper/error text.
 */
function CheckoutPhoneField({
  storedPhone,
  editing,
  value,
  error,
  disabled,
  checking,
  onChange,
  onEdit,
  onCancelEdit,
  onSubmit,
}) {
  if (checking) {
    return (
      <div className="mb-3 p-3 bg-raised rounded-lg">
        <p className="text-muted text-sm">Verificando tus datos de contacto...</p>
      </div>
    );
  }

  if (storedPhone && !editing) {
    return (
      <div className="mb-3 p-3 bg-raised rounded-lg flex items-center justify-between gap-3">
        <p className="text-muted text-sm">
          Te contactamos al{" "}
          <span className="text-fg font-medium">{storedPhone}</span>
        </p>
        <button
          type="button"
          onClick={onEdit}
          disabled={disabled}
          className="text-muted hover:text-fg underline text-sm font-medium disabled:opacity-50"
        >
          Cambiar
        </button>
      </div>
    );
  }

  const describedBy = error ? "checkout-phone-error" : "checkout-phone-help";

  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-2">
        <label htmlFor="checkout-phone" className="block text-muted text-sm">
          Teléfono de contacto *
        </label>
        {storedPhone && (
          <button
            type="button"
            onClick={onCancelEdit}
            disabled={disabled}
            className="text-muted hover:text-fg text-xs disabled:opacity-50"
          >
            Usar {storedPhone}
          </button>
        )}
      </div>
      <input
        id="checkout-phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
        disabled={disabled}
        placeholder="Ej: 381 4159688"
        aria-invalid={error ? "true" : "false"}
        aria-describedby={describedBy}
        className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:bg-raised transition-colors ${
          error
            ? "border-red-500/60 focus:border-red-500"
            : "border-line focus:border-accent"
        }`}
      />
      {error ? (
        <p id="checkout-phone-error" className="text-red-400 text-xs mt-2">
          {error}
        </p>
      ) : (
        <p id="checkout-phone-help" className="text-muted text-xs mt-2">
          Lo usamos solo para coordinar tu pedido y queda guardado en tu
          perfil.
        </p>
      )}
    </div>
  );
}

CheckoutPhoneField.propTypes = {
  storedPhone: PropTypes.string,
  editing: PropTypes.bool,
  value: PropTypes.string.isRequired,
  error: PropTypes.string,
  disabled: PropTypes.bool,
  checking: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default CheckoutPhoneField;
