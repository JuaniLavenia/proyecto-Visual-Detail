import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import { clientRoleLabel as roleLabel, createClient } from "../../lib/pos-api";

const EMPTY = { name: "", phone: "", email: "" };
const FIELD =
  "w-full min-h-12 px-4 rounded-lg bg-raised border border-line-strong focus-visible:outline-3 focus-visible:outline-accent";

/**
 * Native modal <dialog> to register a new client at the store. The client
 * gets a web account (always minorista) and an e-mail to set a password.
 * An e-mail that already belongs to a client offers that client instead.
 *
 * The fields describe the customer, not the person typing, so browser
 * autofill is off (it would fill the store's own data).
 *
 * Rendered in a portal: the sales screen is itself a <form>, and forms
 * cannot be nested.
 */
export default function NewClientDialog({ open, sellerToken, onClose, onSelected, onSellerRejected }) {
  const dialogRef = useRef(null);
  const firstFieldRef = useRef(null);
  const titleId = useId();
  const fieldId = useId();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [existing, setExisting] = useState(null);
  const [created, setCreated] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setForm(EMPTY);
      setErrors({});
      setMessage("");
      setExisting(null);
      setCreated(null);
      if (!dialog.open) dialog.showModal();
      firstFieldRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    // React bubbles events through portals: never let it reach the sale form
    event.stopPropagation();
    if (submitting) return;
    setSubmitting(true);
    setMessage("");
    setExisting(null);
    try {
      const result = await createClient(sellerToken, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
      });
      setCreated(result);
    } catch (err) {
      if (err?.code === "SELLER_REQUIRED") {
        onSellerRejected();
        return;
      }
      if (err?.code === "CLIENT_EXISTS" && err.cliente) {
        setExisting(err.cliente);
        return;
      }
      // Per-field messages from the server validation
      const fieldErrors = {};
      for (const detail of err?.details || []) {
        if (detail?.field) fieldErrors[detail.field] = detail.message;
      }
      setErrors(fieldErrors);
      setMessage(Object.keys(fieldErrors).length ? "Revisá los datos marcados" : err?.message || "No se pudo registrar");
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, props) => (
    <div>
      <label htmlFor={`${fieldId}-${name}`} className="block text-fg mb-1">
        {label}
      </label>
      <input
        id={`${fieldId}-${name}`}
        name={name}
        value={form[name]}
        onChange={update(name)}
        required
        autoComplete="off"
        aria-invalid={errors[name] ? "true" : undefined}
        aria-describedby={errors[name] ? `${fieldId}-${name}-error` : undefined}
        className={FIELD}
        {...props}
      />
      {errors[name] && (
        <p id={`${fieldId}-${name}-error`} className="mt-1 text-sm text-red-400">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto p-0 rounded-xl border border-line bg-surface text-fg max-w-md w-full shadow-2xl backdrop:bg-black/70"
    >
      <div className="p-6">
        <h2 id={titleId} className="text-xl font-bold mb-4">
          Cliente nuevo
        </h2>

        {created ? (
          <div>
            <p role="status" className="mb-4">
              {created.inviteSent
                ? `Listo: ${created.cliente.name} quedó registrado. Le mandamos un mail para que defina su contraseña.`
                : `${created.cliente.name} quedó registrado, pero no se pudo enviar el mail. Un administrador puede reenviarlo.`}
            </p>
            <button
              type="button"
              onClick={() => onSelected(created.cliente)}
              className="w-full min-h-12 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent"
            >
              Usar en esta venta
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {field("name", "Nombre y apellido", { ref: firstFieldRef, type: "text", maxLength: 80, autoCapitalize: "words" })}
            {field("phone", "Teléfono", { type: "tel", inputMode: "tel" })}
            {field("email", "Email", { type: "email", autoCapitalize: "none", spellCheck: "false" })}
            <p className="text-sm text-muted">
              Se registra como minorista. Solo un administrador puede pasarlo a mayorista.
            </p>

            {existing && (
              <div role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3">
                <p>
                  Ese email ya es de <strong>{existing.name || "un cliente"}</strong> ({roleLabel(existing.role)}).
                </p>
                <button
                  type="button"
                  onClick={() => onSelected(existing)}
                  className="mt-2 min-h-12 px-4 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent"
                >
                  Usar ese cliente
                </button>
              </div>
            )}
            <p role="alert" className="min-h-6 text-red-400">
              {message}
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="flex-1 min-h-12 rounded-lg bg-raised border border-line-strong hover:bg-line"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-12 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent disabled:opacity-50"
              >
                {submitting ? "Registrando..." : "Registrar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

NewClientDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  sellerToken: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSelected: PropTypes.func.isRequired,
  onSellerRejected: PropTypes.func.isRequired,
};
