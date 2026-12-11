import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { formatPrice } from "../../lib/pricing";
import { createSale, listPosCatalog, PAYMENT_METHODS, unitPriceFor } from "../../lib/pos-api";
import { searchProducts } from "../../lib/pos-search";
import ClientPicker from "./ClientPicker";
import Ticket from "./Ticket";

const QTY_BUTTON =
  "min-w-12 min-h-12 rounded-xl text-xl font-bold bg-white/10 border border-white/20 hover:bg-white/20 disabled:opacity-40";

/**
 * Sales screen: search the catalog, build the ticket, choose the payment
 * method and charge. Prices shown here are only a preview: the server
 * prices the sale and checks the stock again.
 */
export default function SaleScreen({ sellerToken, sucursal, onSellerRejected }) {
  const searchId = useId();
  const searchRef = useRef(null);

  const [catalog, setCatalog] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState([]);
  const [medioPago, setMedioPago] = useState("");
  // null = consumidor final (retail prices)
  const [cliente, setCliente] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [venta, setVenta] = useState(null);

  // A rejected seller (expired, deactivated) asks for the PIN again
  const handleApiError = useCallback(
    (err, fallback) => {
      if (err?.code === "SELLER_REQUIRED") {
        onSellerRejected();
        return "";
      }
      return err?.message || fallback;
    },
    [onSellerRejected],
  );

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setCatalogError("");
    try {
      const fresh = await listPosCatalog(sellerToken);
      setCatalog(fresh);
      // Keep the current sale within the stock just read (lines left
      // without stock are dropped; the error message already named them)
      const stock = new Map(fresh.map((p) => [p._id, p.stock]));
      setLines((current) =>
        current
          .map((line) => ({ ...line, cantidad: Math.min(line.cantidad, stock.get(line._id) ?? 0) }))
          .filter((line) => line.cantidad > 0),
      );
    } catch (err) {
      setCatalogError(handleApiError(err, "No se pudieron cargar los productos"));
    } finally {
      setLoading(false);
    }
  }, [sellerToken, handleApiError]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const results = useMemo(() => searchProducts(catalog, query), [catalog, query]);
  const stockById = useMemo(() => new Map(catalog.map((p) => [p._id, p.stock])), [catalog]);
  const priceOf = (product) => unitPriceFor(product, cliente);
  const total = lines.reduce((sum, line) => sum + priceOf(line) * line.cantidad, 0);

  const addProduct = (product) => {
    setError("");
    setLines((current) => {
      const existing = current.find((line) => line._id === product._id);
      if (existing) {
        return current.map((line) =>
          line._id === product._id ? { ...line, cantidad: Math.min(line.cantidad + 1, product.stock) } : line,
        );
      }
      return [...current, { ...product, cantidad: 1 }];
    });
    setQuery("");
    searchRef.current?.focus();
  };

  const changeQuantity = (id, delta) =>
    setLines((current) =>
      current
        .map((line) =>
          line._id === id
            ? { ...line, cantidad: Math.min(line.cantidad + delta, stockById.get(id) ?? line.cantidad) }
            : line,
        )
        .filter((line) => line.cantidad > 0),
    );

  const removeLine = (id) => setLines((current) => current.filter((line) => line._id !== id));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (lines.length === 0) {
      setError("Agregá al menos un producto");
      searchRef.current?.focus();
      return;
    }
    if (!medioPago) {
      setError("Elegí el medio de pago");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const sale = await createSale(sellerToken, {
        lineas: lines.map((line) => ({ productId: line._id, cantidad: line.cantidad })),
        medioPago,
        clienteId: cliente?._id,
      });
      setVenta(sale);
    } catch (err) {
      const message = handleApiError(err, "No se pudo registrar la venta");
      setError(message);
      // Someone else took stock: show the current numbers
      if (err?.code === "OUT_OF_STOCK") loadCatalog();
    } finally {
      setSubmitting(false);
    }
  };

  const startNewSale = () => {
    setVenta(null);
    setLines([]);
    setMedioPago("");
    setCliente(null);
    setQuery("");
    setError("");
    loadCatalog();
  };

  if (venta) {
    return <Ticket venta={venta} sucursal={sucursal} telefono={cliente?.phone} onNewSale={startNewSale} />;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-2">
      {/* Product search */}
      <section aria-labelledby={`${searchId}-title`}>
        <h2 id={`${searchId}-title`} className="text-xl font-semibold mb-3">
          Productos
        </h2>
        <search>
          <label htmlFor={searchId} className="block text-white/70 mb-1">
            Buscar por nombre
          </label>
          <input
            ref={searchRef}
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
              // Enter adds the first result instead of charging the sale
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                const first = results.find((p) => p.stock > 0);
                if (first) addProduct(first);
              }
            }}
            aria-describedby={`${searchId}-status`}
            className="w-full min-h-14 px-4 text-lg rounded-xl bg-gray-800 border border-white/30 focus-visible:outline-3 focus-visible:outline-blue-400"
          />
        </search>
        <p id={`${searchId}-status`} role="status" className="min-h-6 mt-2 text-sm text-white/60">
          {loading
            ? "Cargando productos..."
            : query.trim()
              ? `${results.length} resultado(s)`
              : "Escribí parte del nombre; se toleran errores de tipeo."}
        </p>
        {catalogError && (
          <div role="alert" className="mt-2">
            <p className="text-red-400">{catalogError}</p>
            <button type="button" onClick={loadCatalog} className="mt-2 min-h-12 px-4 rounded-xl bg-white/10 border border-white/20">
              Reintentar
            </button>
          </div>
        )}
        <ul className="mt-2 space-y-2">
          {results.map((product) => (
            <li key={product._id}>
              <button
                type="button"
                onClick={() => addProduct(product)}
                disabled={product.stock <= 0}
                className="w-full min-h-14 px-4 py-2 flex items-center justify-between gap-3 text-left rounded-xl bg-gray-900 border border-white/10 hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>
                  <span className="block font-medium">{product.name}</span>
                  <span className="block text-sm text-white/60">
                    {product.capacity ? `${product.capacity} · ` : ""}
                    {product.stock > 0 ? `Stock: ${product.stock}` : "Sin stock"}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap">{formatPrice(priceOf(product))}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Current sale */}
      <section aria-labelledby={`${searchId}-sale`} className="lg:sticky lg:top-4 self-start rounded-2xl bg-gray-900 border border-white/10 p-4">
        <h2 id={`${searchId}-sale`} className="text-xl font-semibold mb-3">
          Venta actual
        </h2>
        <ClientPicker
          sellerToken={sellerToken}
          cliente={cliente}
          onChange={(selected) => {
            setCliente(selected);
            setError("");
          }}
          onSellerRejected={onSellerRejected}
        />
        {lines.length === 0 ? (
          <p className="text-white/60">Todavía no agregaste productos.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((line) => {
              const max = stockById.get(line._id) ?? line.cantidad;
              return (
                <li key={line._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="min-w-0">
                    <p className="font-medium">{line.name}</p>
                    <p className="text-sm text-white/60">
                      {formatPrice(priceOf(line))} c/u · {formatPrice(priceOf(line) * line.cantidad)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeQuantity(line._id, -1)}
                      aria-label={`Quitar uno de ${line.name}`}
                      className={QTY_BUTTON}
                    >
                      −
                    </button>
                    <output aria-live="polite" aria-label={`Cantidad de ${line.name}`} className="min-w-8 text-center text-lg">
                      {line.cantidad}
                    </output>
                    <button
                      type="button"
                      onClick={() => changeQuantity(line._id, 1)}
                      disabled={line.cantidad >= max}
                      aria-label={`Agregar uno de ${line.name}`}
                      className={QTY_BUTTON}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLine(line._id)}
                      className="min-h-12 px-3 rounded-xl text-red-300 hover:bg-red-500/10"
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <fieldset className="mt-5">
          <legend className="text-white/80 mb-2">Medio de pago</legend>
          <div className="pos-payment grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((method) => (
              <label
                key={method.value}
                className={`min-h-12 px-3 flex items-center gap-2 rounded-xl border cursor-pointer ${
                  medioPago === method.value ? "border-blue-400 bg-blue-500/10" : "border-white/20 bg-white/5"
                }`}
              >
                <input
                  type="radio"
                  name="medioPago"
                  value={method.value}
                  checked={medioPago === method.value}
                  onChange={() => {
                    setMedioPago(method.value);
                    setError("");
                  }}
                  className="w-5 h-5"
                />
                {method.label}
              </label>
            ))}
          </div>
        </fieldset>

        <p role="alert" className="min-h-6 mt-4 text-red-400">
          {error}
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-14 mt-2 rounded-xl text-xl font-bold bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
        >
          {submitting ? "Registrando..." : `Cobrar ${formatPrice(total)}`}
        </button>
      </section>
    </form>
  );
}

SaleScreen.propTypes = {
  sellerToken: PropTypes.string.isRequired,
  sucursal: PropTypes.shape({ nombre: PropTypes.string }),
  onSellerRejected: PropTypes.func.isRequired,
};
