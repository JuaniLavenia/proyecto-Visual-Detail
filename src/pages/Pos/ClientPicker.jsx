import { useEffect, useId, useState } from "react";
import PropTypes from "prop-types";
import { clientRoleLabel as roleLabel, searchClients } from "../../lib/pos-api";
import NewClientDialog from "./NewClientDialog";

const SEARCH_DELAY_MS = 300;
const MIN_SEARCH_LENGTH = 2;

const BUTTON =
  "min-h-12 px-4 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20";

/**
 * Who the sale is for: consumidor final by default, a registered client
 * found by name, email or phone, or a new client registered on the spot.
 */
export default function ClientPicker({ sellerToken, cliente, onChange, onSellerRejected }) {
  const searchId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);

  // Debounced search; a newer query aborts the previous request
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < MIN_SEARCH_LENGTH) {
      setResults([]);
      setStatus("");
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("Buscando...");
      try {
        const found = await searchClients(sellerToken, q, { signal: controller.signal });
        setResults(found);
        setStatus(found.length ? `${found.length} cliente(s)` : "No hay clientes con ese dato");
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err?.code === "SELLER_REQUIRED") {
          onSellerRejected();
          return;
        }
        setStatus(err?.message || "No se pudo buscar");
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, sellerToken, onSellerRejected]);

  const choose = (selected) => {
    onChange(selected);
    setOpen(false);
    setQuery("");
  };

  return (
    <section aria-labelledby={`${searchId}-title`} className="mb-5">
      <h3 id={`${searchId}-title`} className="text-white/80 mb-2">
        Cliente
      </h3>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
        <p>
          {cliente ? (
            <>
              <span className="font-medium">{cliente.name || "Sin nombre"}</span>{" "}
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-xs ${
                  cliente.role === "mayorista" ? "bg-amber-500/20 text-amber-300" : "bg-white/10 text-white/70"
                }`}
              >
                {roleLabel(cliente.role)}
              </span>
            </>
          ) : (
            <span className="text-white/70">Consumidor final</span>
          )}
        </p>
        <div className="flex gap-2">
          {cliente && (
            <button type="button" onClick={() => onChange(null)} className={BUTTON}>
              Quitar
            </button>
          )}
          <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className={BUTTON}>
            {open ? "Cerrar" : cliente ? "Cambiar" : "Elegir cliente"}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-3">
          <search>
            <label htmlFor={searchId} className="block text-white/70 mb-1">
              Buscar por nombre, email o teléfono
            </label>
            <input
              id={searchId}
              type="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck="false"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter must not charge the sale from here
                if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
              }}
              aria-describedby={`${searchId}-status`}
              className="w-full min-h-12 px-4 rounded-xl bg-gray-800 border border-white/30 focus-visible:outline-3 focus-visible:outline-blue-400"
            />
          </search>
          <p id={`${searchId}-status`} role="status" className="min-h-6 mt-1 text-sm text-white/60">
            {status}
          </p>
          <ul className="space-y-2">
            {results.map((result) => (
              <li key={result._id}>
                <button
                  type="button"
                  onClick={() => choose(result)}
                  className="w-full min-h-12 px-4 py-2 flex items-center justify-between gap-3 text-left rounded-xl bg-gray-800 border border-white/10 hover:bg-gray-700"
                >
                  <span>
                    <span className="block font-medium">{result.name || "Sin nombre"}</span>
                    {result.phone && <span className="block text-sm text-white/60">{result.phone}</span>}
                  </span>
                  <span className="text-sm">{roleLabel(result.role)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setCreating(true)} className={`${BUTTON} mt-3 w-full`}>
            Registrar cliente nuevo
          </button>
        </div>
      )}

      <NewClientDialog
        open={creating}
        sellerToken={sellerToken}
        onClose={() => setCreating(false)}
        onSelected={(selected) => {
          setCreating(false);
          choose(selected);
        }}
        onSellerRejected={onSellerRejected}
      />
    </section>
  );
}

ClientPicker.propTypes = {
  sellerToken: PropTypes.string.isRequired,
  cliente: PropTypes.shape({ _id: PropTypes.string, name: PropTypes.string, role: PropTypes.string }),
  onChange: PropTypes.func.isRequired,
  onSellerRejected: PropTypes.func.isRequired,
};
