import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { selectSeller } from "../../lib/pos-api";

const PIN_PATTERN = "\\d{4,6}";

/**
 * Native modal <dialog> that asks the chosen seller for their PIN.
 * Opened with showModal() while `vendedor` is set; Esc or "Cancelar" closes it.
 */
export default function PinDialog({ vendedor, onSelected, onClose }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const titleId = useId();
  const errorId = useId();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (vendedor) {
      setPin("");
      setError("");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [vendedor]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!new RegExp(`^${PIN_PATTERN}$`).test(pin)) {
      setError("El PIN tiene entre 4 y 6 números");
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const session = await selectSeller(vendedor._id, pin);
      onSelected(session);
    } catch (err) {
      // INVALID_PIN says how many attempts are left; PIN_LOCKED for how long
      setError(err?.message || "No se pudo verificar el PIN");
      setPin("");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="pos-dialog [scrollbar-color:var(--color-muted)_transparent] m-auto p-0 rounded-xl border border-line bg-surface text-fg max-w-sm w-full shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="p-6" noValidate>
        <h1 id={titleId} className="text-2xl font-bold mb-1">
          {vendedor?.nombre}
        </h1>
        <label htmlFor={`${titleId}-pin`} className="block text-muted mb-4">
          Ingresá tu PIN (4 a 6 números)
        </label>
        <input
          ref={inputRef}
          id={`${titleId}-pin`}
          name="pin"
          type="password"
          inputMode="numeric"
          pattern={PIN_PATTERN}
          maxLength={6}
          // Shared store device: a password manager must not save sellers' PINs
          autoComplete="off"
          enterKeyHint="done"
          required
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ""));
            if (error) setError("");
          }}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={errorId}
          className="w-full min-h-14 px-4 text-center text-3xl tracking-[0.5em] rounded-lg bg-raised border border-line-strong focus-visible:outline-3 focus-visible:outline-accent"
        />
        <p id={errorId} role="alert" className="min-h-6 mt-3 text-red-400">
          {error}
        </p>
        <div className="flex gap-3 mt-4">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="flex-1 min-h-12 px-4 rounded-lg bg-raised border border-line-strong hover:bg-line"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 min-h-12 px-4 rounded-lg font-semibold bg-accent hover:bg-accent-hover text-on-accent disabled:opacity-50"
          >
            {submitting ? "Verificando..." : "Entrar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

PinDialog.propTypes = {
  vendedor: PropTypes.shape({ _id: PropTypes.string, nombre: PropTypes.string }),
  onSelected: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
