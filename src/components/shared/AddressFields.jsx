import PropTypes from "prop-types";
import { ADDRESS_LIMITS } from "../../lib/delivery";

const VARIANTS = {
  // Shop (checkout, profile): same look as the phone field
  shop: {
    label: "block text-white/70 text-sm mb-1",
    input:
      "w-full min-w-0 px-4 py-2.5 bg-gray-800/50 border rounded-xl text-white placeholder-white/30 focus:outline-none focus:bg-gray-800 transition-colors disabled:opacity-50",
    error: "text-red-400 text-xs mt-1",
    help: "text-white/40 text-xs mt-1",
  },
  // Sales mode: large touch targets
  pos: {
    label: "block text-white/70 mb-1",
    input:
      "w-full min-h-14 px-4 text-lg rounded-xl bg-gray-800 border focus-visible:outline-3 focus-visible:outline-blue-400 disabled:opacity-50",
    error: "text-red-400 mt-1",
    help: "text-white/60 text-sm mt-1",
  },
};

const borderFor = (variant, hasError) => {
  if (hasError) return "border-red-500/60";
  return variant === "pos" ? "border-white/30" : "border-white/10 focus:border-yellow-500/50";
};

/**
 * The "Simple" address inputs: street and number, city and optional notes.
 * `autofill` turns on the browser's address autofill (checkout and profile,
 * the customer's own device); the sales mode runs on a shared store device,
 * so it leaves autofill off and never offers one client's address to the next.
 */
export default function AddressFields({
  idPrefix,
  value,
  errors,
  disabled,
  autofill = false,
  variant = "shop",
  onChange,
  onSubmit,
}) {
  const styles = VARIANTS[variant];
  const fields = [
    {
      name: "calle",
      label: "Calle y número",
      required: true,
      placeholder: "Ej: Lamadrid 50",
      autoComplete: autofill ? "street-address" : "off",
    },
    {
      name: "ciudad",
      label: "Ciudad",
      required: true,
      placeholder: "Ej: Yerba Buena",
      autoComplete: autofill ? "address-level2" : "off",
    },
    {
      name: "indicaciones",
      label: "Indicaciones (opcional)",
      required: false,
      placeholder: "Piso, departamento, referencias",
      // Notes are free text: there is no autofill token for them
      autoComplete: "off",
    },
  ];

  return (
    <div className="space-y-3">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.name}`;
        const error = errors?.[field.name];
        return (
          <div key={field.name} className="min-w-0">
            <label htmlFor={id} className={styles.label}>
              {field.label}
              {field.required && " *"}
            </label>
            <input
              id={id}
              name={field.name}
              type="text"
              autoComplete={field.autoComplete}
              maxLength={ADDRESS_LIMITS[field.name]}
              value={value[field.name]}
              onChange={(e) => onChange(field.name, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && onSubmit) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              disabled={disabled}
              placeholder={field.placeholder}
              aria-required={field.required}
              aria-invalid={error ? "true" : "false"}
              aria-describedby={error ? `${id}-error` : undefined}
              className={`${styles.input} ${borderFor(variant, error)}`}
            />
            {error && (
              <p id={`${id}-error`} role="alert" className={styles.error}>
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

AddressFields.propTypes = {
  idPrefix: PropTypes.string.isRequired,
  value: PropTypes.shape({
    calle: PropTypes.string,
    ciudad: PropTypes.string,
    indicaciones: PropTypes.string,
  }).isRequired,
  errors: PropTypes.shape({
    calle: PropTypes.string,
    ciudad: PropTypes.string,
    indicaciones: PropTypes.string,
  }),
  disabled: PropTypes.bool,
  autofill: PropTypes.bool,
  variant: PropTypes.oneOf(["shop", "pos"]),
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func,
};
