import { useState } from "react";
import Swal from "sweetalert2";
import api from "../../../lib/api";

const CONFIRM_WORD = "REEMPLAZAR";
// A large catalog takes longer than the API default (10 s); the backend
// function itself stops at about 26 s
const UPLOAD_TIMEOUT_MS = 30000;

const MODES = [
  {
    value: "upsert",
    title: "Agregar y actualizar",
    description:
      "Suma los productos nuevos y actualiza los que ya existen (mismo nombre, capacidad y marca).",
  },
  {
    value: "replace",
    title: "Reemplazar catálogo completo",
    description: "Borra TODOS los productos y carga solo los de la planilla.",
  },
];

// Downloads a blob response as a file, the same way the export does
const saveBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(link);
};

const Spinner = () => (
  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

/**
 * Spreadsheet import: pick a file and a mode, upload, and either see the
 * counts or the list of rows to fix. The import is all or nothing, so a
 * rejected file changed nothing.
 */
function ImportProductsModal({ onClose: close, onImported }) {
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState("upsert");
  const [confirmText, setConfirmText] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  // { message, details: [{ row, column, message }] } from a rejected upload
  const [rejection, setRejection] = useState(null);

  // Closing mid-upload would hide the result, so the modal stays until it ends
  const onClose = () => {
    if (!isUploading) close();
  };
  const isReplace = mode === "replace";
  const confirmed = !isReplace || confirmText.trim() === CONFIRM_WORD;

  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
    setRejection(null);
  };

  const handleModeChange = (value) => {
    setMode(value);
    setConfirmText("");
    setRejection(null);
  };

  const handleDownloadTemplate = async () => {
    setIsDownloading(true);
    try {
      const response = await api.get(`/api/productos/template`, { responseType: "blob" });
      saveBlob(response.data, "plantilla-productos.xlsx");
    } catch {
      Swal.fire({ icon: "error", title: "Error", text: "No se pudo descargar la plantilla" });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      Swal.fire({
        icon: "warning",
        title: "Seleccionar archivo",
        text: "Elegí una planilla .xlsx, .xls o .csv",
      });
      return;
    }
    if (!confirmed) return;

    setIsUploading(true);
    setRejection(null);
    const formData = new FormData();
    formData.append("mode", mode);
    formData.append("file", file);

    try {
      const response = await api.post(`/api/productos/bulk-upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: UPLOAD_TIMEOUT_MS,
      });
      const result = response.data?.data || {};
      const text = isReplace
        ? `Se eliminaron ${result.eliminados ?? 0} productos y se cargaron ${result.nuevos ?? 0}.`
        : `${result.nuevos ?? 0} productos nuevos, ${result.actualizados ?? 0} actualizados.`;
      onImported();
      close();
      Swal.fire({
        icon: "success",
        title: isReplace ? "¡Catálogo reemplazado!" : "¡Importación exitosa!",
        text,
      });
    } catch (err) {
      // The api interceptor rejects with a flat error: serverMessage and
      // details carry the backend message and the per-row list
      const message = err?.isTimeout
        ? "La carga tardó demasiado. Revisá la lista de productos antes de volver a intentarlo."
        : err?.serverMessage || "No se pudo subir la planilla. Probá de nuevo en un rato.";
      setRejection({ message, details: Array.isArray(err?.details) ? err.details : [] });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-surface border border-line rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-fg">Importar productos desde una planilla</h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="white">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-raised border border-line p-4">
          <p className="text-muted text-sm">
            Usá la plantilla para no errarle a las columnas. Formatos: .xlsx, .xls o .csv.
          </p>
          <button
            onClick={handleDownloadTemplate}
            disabled={isDownloading}
            className="px-4 py-2 bg-raised text-fg text-sm font-medium rounded-lg hover:bg-line transition-colors disabled:opacity-50"
          >
            {isDownloading ? "Descargando..." : "Descargar plantilla"}
          </button>
        </div>

        <div className="mb-5">
          <label className="block text-muted text-sm mb-2" htmlFor="import-file">
            Planilla
          </label>
          <input
            id="import-file"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="w-full px-4 py-3 bg-raised border border-line rounded-lg text-fg file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-accent file:text-on-accent hover:file:bg-accent-hover"
          />
        </div>

        <fieldset className="mb-5">
          <legend className="block text-muted text-sm mb-2">¿Qué querés hacer?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {MODES.map((option) => {
              const selected = mode === option.value;
              const danger = option.value === "replace";
              return (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                    selected
                      ? danger
                        ? "border-red-500/60 bg-red-500/10"
                        : "border-accent bg-raised"
                      : "border-line bg-raised hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    value={option.value}
                    checked={selected}
                    onChange={() => handleModeChange(option.value)}
                    className="sr-only"
                  />
                  <span className={`block font-medium ${danger ? "text-red-400" : "text-fg"}`}>
                    {option.title}
                  </span>
                  <span className="block text-muted text-sm mt-1">{option.description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {isReplace && (
          <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-red-400 text-sm mb-3">
              Se van a borrar <strong>todos</strong> los productos actuales y quedarán solo los de la
              planilla. Si la planilla tiene algún error, no se borra nada. Los pedidos ya hechos no
              se modifican.
            </p>
            <label className="block text-muted text-sm mb-2" htmlFor="import-confirm">
              Escribí <strong className="text-fg">{CONFIRM_WORD}</strong> para confirmar
            </label>
            <input
              id="import-confirm"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              className="w-full px-4 py-2 bg-raised border border-line rounded-lg text-fg"
            />
          </div>
        )}

        {rejection && (
          <div role="alert" className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-red-400 font-medium">{rejection.message}</p>
            {rejection.details.length > 0 && (
              <>
                <p className="text-muted text-sm mt-1 mb-3">
                  Corregí {rejection.details.length === 1 ? "este problema" : `estos ${rejection.details.length} problemas`} en la planilla y volvé a subirla.
                </p>
                <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
                  <table className="w-full text-sm text-left">
                    <thead className="sticky top-0 bg-raised text-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Fila</th>
                        <th className="px-3 py-2 font-medium">Columna</th>
                        <th className="px-3 py-2 font-medium">Problema</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-fg">
                      {rejection.details.map((detail, index) => (
                        <tr key={`${detail.row}-${detail.column}-${index}`}>
                          <td className="px-3 py-2 whitespace-nowrap">{detail.row ?? "-"}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{detail.column ?? "-"}</td>
                          <td className="px-3 py-2">{detail.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={isUploading}
            className="flex-1 py-3 bg-raised disabled:opacity-50 text-fg font-medium rounded-lg hover:bg-line transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleUpload}
            disabled={isUploading || !confirmed}
            className={`flex-1 py-3 font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
              isReplace
                ? "bg-red-600 text-white hover:bg-red-500"
                : "bg-accent text-on-accent hover:bg-accent-hover"
            }`}
          >
            {isUploading ? (
              <>
                <Spinner />
                Subiendo...
              </>
            ) : isReplace ? (
              "Reemplazar catálogo"
            ) : (
              "Subir planilla"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ImportProductsModal;
