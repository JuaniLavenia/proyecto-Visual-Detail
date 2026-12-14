import { useCallback, useEffect, useId, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowLeft } from "../../../components/common/Icons";
import { getDailySummary, listStores, paymentLabel } from "../../../lib/pos-api";
import { formatPrice } from "../../../lib/pricing";

const FIELD_CLASS =
  "min-h-12 px-4 rounded-lg bg-raised border border-line-strong text-fg scheme-dark focus-visible:outline-3 focus-visible:outline-accent";
const BUTTON_CLASS = "min-h-12 px-4 rounded-lg font-medium bg-raised border border-line-strong hover:bg-line";

// Today (YYYY-MM-DD) in Argentina, the day the backend uses for the summary
const todayInArgentina = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

// "domingo 14 de diciembre de 2026" for a YYYY-MM-DD date (a calendar date: no time zone shift)
const formatDay = (fecha) =>
  new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-AR", { dateStyle: "full", timeZone: "UTC" });

const salesCount = (cantidad) => `${cantidad} ${cantidad === 1 ? "venta" : "ventas"}`;

function Figure({ label, value, detail }) {
  return (
    <div className="p-4 rounded-xl bg-surface border border-line">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold mt-1">{value}</dd>
      {detail && <dd className="text-sm text-muted mt-1">{detail}</dd>}
    </div>
  );
}

Figure.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  detail: PropTypes.string,
};

/** A small table of rows { key, name, cantidad, total } with its caption */
function BreakdownTable({ caption, firstColumn, rows, empty }) {
  const captionId = useId();
  if (rows.length === 0) {
    return (
      <section aria-labelledby={captionId}>
        <h2 id={captionId} className="text-lg font-semibold mb-3">
          {caption}
          <span className="block mt-2 w-10 h-0.5 bg-accent rounded-full" aria-hidden="true" />
        </h2>
        <p className="text-muted">{empty}</p>
      </section>
    );
  }
  return (
    <div role="region" aria-labelledby={captionId} tabIndex={0} className="overflow-x-auto">
      <table className="w-full text-left border-separate border-spacing-0">
        <caption id={captionId} className="text-left text-lg font-semibold mb-3">
          {caption}
          <span className="block mt-2 w-10 h-0.5 bg-accent rounded-full" aria-hidden="true" />
        </caption>
        <thead>
          <tr className="text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium border-b border-line">
              {firstColumn}
            </th>
            <th scope="col" className="py-2 pr-4 font-medium border-b border-line text-right">
              Ventas
            </th>
            <th scope="col" className="py-2 font-medium border-b border-line text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={row.cantidad === 0 ? "text-muted" : ""}>
              <th scope="row" className="py-2 pr-4 font-normal border-b border-line">
                {row.name}
              </th>
              <td className="py-2 pr-4 border-b border-line text-right tabular-nums">{row.cantidad}</td>
              <td className="py-2 border-b border-line text-right tabular-nums">{formatPrice(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

BreakdownTable.propTypes = {
  caption: PropTypes.string.isRequired,
  firstColumn: PropTypes.string.isRequired,
  rows: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      cantidad: PropTypes.number.isRequired,
      total: PropTypes.number.isRequired,
    }),
  ).isRequired,
  empty: PropTypes.string.isRequired,
};

/**
 * Admin "Resumen del día": what a store sold on one day (Argentina day),
 * by payment method and by seller, and how many web orders were closed
 * at the store. Only the admin sees it.
 */
export default function AdminSalesSummary() {
  const storeFieldId = useId();
  const dateFieldId = useId();
  const today = todayInArgentina();
  const [stores, setStores] = useState([]);
  const [sucursal, setSucursal] = useState("");
  const [fecha, setFecha] = useState(today);
  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    listStores()
      .then(setStores)
      .catch(() => setStores([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setResumen(await getDailySummary({ sucursal, fecha }));
    } catch (err) {
      setResumen(null);
      setLoadError(err?.message || "No se pudo cargar el resumen");
    } finally {
      setLoading(false);
    }
  }, [sucursal, fecha]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDateChange = (event) => {
    // A cleared or out-of-range date falls back to today
    const value = event.target.value;
    setFecha(value && value <= today ? value : today);
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12 text-fg">
      {/* Same title band as the other admin screens (clears the fixed header) */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex items-center gap-4">
          <Link
            to="/adm/dashboard"
            aria-label="Volver al panel"
            className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Resumen del día</h1>
            <p className="text-muted mt-1">Lo que se vendió en el local, por medio de pago y por vendedor.</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-end gap-4">
          {stores.length > 1 && (
            <div className="flex flex-col gap-1">
              <label htmlFor={storeFieldId} className="text-sm text-muted">
                Sucursal
              </label>
              <select
                id={storeFieldId}
                value={sucursal}
                onChange={(event) => setSucursal(event.target.value)}
                className={FIELD_CLASS}
              >
                {stores.map((store) => (
                  <option key={store._id} value={store.principal ? "" : store._id}>
                    {store.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor={dateFieldId} className="text-sm text-muted">
              Día
            </label>
            <input
              id={dateFieldId}
              type="date"
              value={fecha}
              max={today}
              onChange={handleDateChange}
              className={FIELD_CLASS}
            />
          </div>
          {fecha !== today && (
            <button type="button" onClick={() => setFecha(today)} className={BUTTON_CLASS}>
              Hoy
            </button>
          )}
        </div>

        <div aria-live="polite" aria-busy={loading}>
          {loading && <p className="text-muted">Cargando...</p>}
          {!loading && loadError && (
            <div role="alert">
              <p className="text-red-400 mb-3">{loadError}</p>
              <button type="button" onClick={load} className={BUTTON_CLASS}>
                Reintentar
              </button>
            </div>
          )}
          {!loading && !loadError && resumen && (
            <div className="space-y-8">
              <p className="text-muted first-letter:uppercase">
                {formatDay(resumen.fecha)} · {resumen.sucursal.nombre}
              </p>

              <dl className="grid gap-3 sm:grid-cols-3">
                <Figure
                  label="Total vendido"
                  value={formatPrice(resumen.total)}
                  detail={`${salesCount(resumen.cantidadVentas)}${
                    resumen.envios > 0 ? ` · incluye ${formatPrice(resumen.envios)} de envíos` : ""
                  }`}
                />
                <Figure
                  label="Ventas en el local"
                  value={formatPrice(resumen.mostrador.total)}
                  detail={salesCount(resumen.mostrador.cantidad)}
                />
                <Figure
                  label="Pedidos web cerrados"
                  value={formatPrice(resumen.pedidosWeb.total)}
                  detail={`${resumen.pedidosWeb.cantidad} ${resumen.pedidosWeb.cantidad === 1 ? "pedido" : "pedidos"}`}
                />
              </dl>

              <div className="grid gap-8 md:grid-cols-2">
                <BreakdownTable
                  caption="Por medio de pago"
                  firstColumn="Medio de pago"
                  rows={resumen.porMedioPago.map((row) => ({
                    key: row.medioPago,
                    name: paymentLabel(row.medioPago),
                    cantidad: row.cantidad,
                    total: row.total,
                  }))}
                  empty="Sin ventas."
                />
                <BreakdownTable
                  caption="Por vendedor"
                  firstColumn="Vendedor"
                  rows={resumen.porVendedor.map((row) => ({
                    key: String(row.vendedor),
                    name: row.nombre,
                    cantidad: row.cantidad,
                    total: row.total,
                  }))}
                  empty="Nadie vendió este día."
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
