import { useCallback, useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowLeft } from "../../../components/common/Icons";
import { createSeller, linkSellerToMe, listSellers, unlinkSellerFromMe, updateSeller } from "../../../lib/pos-api";
import useAuthStore from "../../../stores/useAuthStore";
import { toast } from "../../../components/common/SimpleDialog";

const PIN_PATTERN = /^\d{4,6}$/;
const INPUT_CLASS =
  "w-full min-h-12 px-4 rounded-xl bg-gray-800 border border-white/30 text-white focus-visible:outline-3 focus-visible:outline-blue-400";
const BUTTON_CLASS = "min-h-12 px-4 rounded-xl font-medium disabled:opacity-50";

const isLocked = (seller) => seller.bloqueadoHasta && new Date(seller.bloqueadoHasta) > new Date();

const formatTime = (date) =>
  new Date(date).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });

/** Field error from a 400 validation answer, by field name */
const fieldError = (err, field) =>
  err?.details?.find?.((detail) => detail.field === field || detail.path === field)?.message;

/**
 * Create or edit a seller in a native modal <dialog>. Creating requires a
 * PIN; editing leaves it unchanged unless a new one is typed (which also
 * unlocks the seller).
 */
function SellerDialog({ seller, open, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const isEdit = Boolean(seller);
  const [nombre, setNombre] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setNombre(seller?.nombre || "");
      setPin("");
      setErrors({});
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, seller]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const next = {};
    if (!nombre.trim()) next.nombre = "Ingresá el nombre";
    if ((!isEdit || pin) && !PIN_PATTERN.test(pin)) next.pin = "El PIN tiene entre 4 y 6 números";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const saved = isEdit
        ? await updateSeller(seller._id, { nombre: nombre.trim(), ...(pin && { pin }) })
        : await createSeller({ nombre: nombre.trim(), pin });
      onSaved(saved, isEdit ? "Vendedor actualizado" : "Vendedor creado");
      dialogRef.current?.close();
    } catch (err) {
      setErrors({
        nombre: fieldError(err, "nombre"),
        pin: fieldError(err, "pin"),
        form: fieldError(err, "nombre") || fieldError(err, "pin") ? "" : err?.message || "No se pudo guardar",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto p-0 rounded-2xl border border-white/10 bg-gray-900 text-white max-w-md w-full shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
        <h1 id={titleId} className="text-xl font-bold">
          {isEdit ? `Editar a ${seller.nombre}` : "Nuevo vendedor"}
        </h1>

        <div className="space-y-1">
          <label htmlFor={`${titleId}-nombre`} className="block text-white/80">
            Nombre <span aria-hidden="true">*</span>
          </label>
          <input
            id={`${titleId}-nombre`}
            name="nombre"
            type="text"
            required
            maxLength={60}
            autoComplete="off"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={errors.nombre ? "true" : undefined}
            aria-describedby={`${titleId}-nombre-error`}
            className={INPUT_CLASS}
          />
          <p id={`${titleId}-nombre-error`} className="min-h-5 text-sm text-red-400">
            {errors.nombre}
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor={`${titleId}-pin`} className="block text-white/80">
            {isEdit ? "PIN nuevo (opcional, 4 a 6 números)" : "PIN (4 a 6 números)"}
            {!isEdit && <span aria-hidden="true"> *</span>}
          </label>
          <input
            id={`${titleId}-pin`}
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4,6}"
            maxLength={6}
            required={!isEdit}
            // The admin sets someone else's PIN: never offer to save it
            autoComplete="new-password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            aria-invalid={errors.pin ? "true" : undefined}
            aria-describedby={`${titleId}-pin-help ${titleId}-pin-error`}
            className={INPUT_CLASS}
          />
          <p id={`${titleId}-pin-help`} className="text-sm text-white/60">
            {isEdit
              ? "Dejalo vacío para no cambiarlo. Un PIN nuevo también lo desbloquea."
              : "El vendedor lo usa para entrar al modo venta."}
          </p>
          <p id={`${titleId}-pin-error`} className="min-h-5 text-sm text-red-400">
            {errors.pin}
          </p>
        </div>

        <p role="alert" className="min-h-5 text-red-400">
          {errors.form}
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={`${BUTTON_CLASS} flex-1 bg-white/10 border border-white/20 hover:bg-white/20`}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`${BUTTON_CLASS} flex-1 font-semibold bg-blue-600 hover:bg-blue-500`}
          >
            {saving ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear vendedor"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

SellerDialog.propTypes = {
  seller: PropTypes.shape({ _id: PropTypes.string, nombre: PropTypes.string }),
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

/**
 * Admin screen for the sellers of the sales mode. Sellers are never
 * deleted (their sales keep them): they are deactivated.
 */
export default function AdminSellers() {
  const userId = useAuthStore((state) => state.userId);
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [dialog, setDialog] = useState({ open: false, seller: null });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setSellers(await listSellers());
    } catch (err) {
      setLoadError(err?.message || "No se pudieron cargar los vendedores");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = (_saved, message) => {
    toast(message, "success");
    load();
  };

  // "Soy yo": the admin acts as this seller in "Pedidos y envíos"
  const toggleMine = async (seller, isMine) => {
    setBusyId(seller._id);
    try {
      if (isMine) {
        await unlinkSellerFromMe(seller._id);
        toast(`Ya no sos ${seller.nombre} en el admin`, "success");
      } else {
        await linkSellerToMe(seller._id);
        toast(`Ahora sos ${seller.nombre} en el admin`, "success");
      }
      await load();
    } catch (err) {
      toast(err?.message || "No se pudo actualizar", "danger");
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (seller) => {
    setBusyId(seller._id);
    try {
      await updateSeller(seller._id, { activo: !seller.activo });
      toast(seller.activo ? `${seller.nombre} quedó desactivado` : `${seller.nombre} quedó activo`, "success");
      await load();
    } catch (err) {
      toast(err?.message || "No se pudo actualizar", "danger");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pt-20 lg:pt-24 pb-12 text-white">
      {/* Same title band as the other admin screens (clears the fixed header) */}
      <div className="bg-gradient-to-b from-gray-900 to-gray-950 border-b border-white/5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              to="/adm/dashboard"
              aria-label="Volver al panel"
              className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">Vendedores</h1>
              <p className="text-white/50 mt-1">
                Quienes atienden en el local. Eligen su nombre y su PIN al entrar al modo venta.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDialog({ open: true, seller: null })}
            className={`${BUTTON_CLASS} bg-blue-600 hover:bg-blue-500 font-semibold`}
          >
            Nuevo vendedor
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {loading && <p className="text-white/70">Cargando...</p>}
        {!loading && loadError && (
          <div role="alert">
            <p className="text-red-400 mb-3">{loadError}</p>
            <button type="button" onClick={load} className={`${BUTTON_CLASS} bg-white/10 border border-white/20`}>
              Reintentar
            </button>
          </div>
        )}
        {!loading && !loadError && sellers.length === 0 && (
          <p className="text-white/70">Todavía no hay vendedores.</p>
        )}
        {!loading && !loadError && sellers.length > 0 && (
          <ul className="space-y-3">
            {sellers.map((seller) => {
              const isMine = Boolean(seller.usuario) && String(seller.usuario) === String(userId);
              const isOthers = Boolean(seller.usuario) && !isMine;
              return (
                <li
                  key={seller._id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gray-900/50 border border-white/5"
                >
                  <div>
                    <p className={`text-lg font-semibold ${seller.activo ? "" : "text-white/50"}`}>
                      {seller.nombre}
                      {isMine && (
                        <span className="ml-2 align-middle text-sm font-medium px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200">
                          Sos vos
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-white/60">
                      {seller.activo ? "Activo" : "Desactivado"}
                      {isLocked(seller) && ` · PIN bloqueado hasta las ${formatTime(seller.bloqueadoHasta)}`}
                      {isOthers && " · Vinculado a otro usuario del admin"}
                      {isMine && !seller.activo && " · Activalo para usarlo en Pedidos y envíos"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(isMine || (seller.activo && !isOthers)) && (
                      <button
                        type="button"
                        onClick={() => toggleMine(seller, isMine)}
                        disabled={busyId === seller._id}
                        className={`${BUTTON_CLASS} bg-white/10 border border-white/20 hover:bg-white/20`}
                      >
                        {isMine ? "No soy yo" : "Soy yo"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDialog({ open: true, seller })}
                      className={`${BUTTON_CLASS} bg-white/10 border border-white/20 hover:bg-white/20`}
                    >
                      {isLocked(seller) ? "Editar / desbloquear" : "Editar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(seller)}
                      disabled={busyId === seller._id}
                      className={`${BUTTON_CLASS} bg-white/10 border border-white/20 hover:bg-white/20`}
                    >
                      {seller.activo ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <SellerDialog
        seller={dialog.seller}
        open={dialog.open}
        onClose={() => setDialog({ open: false, seller: null })}
        onSaved={handleSaved}
      />
    </div>
  );
}
