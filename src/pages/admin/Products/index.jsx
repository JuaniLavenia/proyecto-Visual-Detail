import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import useSWR, { mutate } from "swr";
import api, { fetcher, API_BASE } from "../../../lib/api";
import Swal from "sweetalert2";
import useAuthStore from "../../../stores/useAuthStore";
import AdminActionsMenu from "../../../components/common/AdminActionsMenu";
import {
  Edit,
  Delete,
  Package,
  Dollar,
  Cube,
  Exclamation,
  Search,
  ArrowLeft,
} from "../../../components/common/Icons";
import { productImageUrl } from "../../../lib/product-image";
import ImportProductsModal from "./ImportProductsModal";

// Thumbnail that shows the placeholder icon when the product has no image or
// the URL fails to load. Callers key it by src so a new URL retries.
function ProductThumb({ src, alt, className }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`${className} bg-raised flex items-center justify-center`}>
        <Package className="w-1/2 h-1/2 text-muted" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${className} object-cover`}
    />
  );
}

function AdminProducto() {
  const token = useAuthStore((state) => state.token);
  const isAdmin = useAuthStore((state) => state.isAdmin);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentSize, setCurrentSize] = useState(12);
  const [search, setSearch] = useState("");
  // Stock filter driven by the KPI cards: "" (all), "in" or "out"
  const [stockFilter, setStockFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Build key de request: la búsqueda va como query param y pagina igual
  const getKey = () => {
    const query = new URLSearchParams();
    const term = search.trim();
    if (term) query.set("search", term);
    if (stockFilter) query.set("stock", stockFilter);
    query.set("page", String(currentPage));
    query.set("limit", String(currentSize));
    return `${API_BASE}/api/productos?${query.toString()}`;
  };

  // useSWR para productos
  const { data, error, isLoading, isValidating } = useSWR(getKey(), fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
    errorRetryCount: 3,
    errorRetryInterval: 2000,
  });

  const products = data?.data || [];
  const totalRows = data?.pagination?.totalProducts || 0;
  const totalPages = data?.pagination?.totalPages || 0;

  // Stats separate fetch
  const [stats, setStats] = useState(null);
  const loadStats = useCallback(() => {
    if (token && isAdmin) {
      api
        .get(`/api/productos/stats`)
        .then((res) => setStats(res.data.data))
        .catch(() => {});
    }
  }, [token, isAdmin]);
  useEffect(loadStats, [loadStats]);

  // Recargar datos después de eliminar
  const refreshData = () => {
    mutate(getKey());
  };

  const destroy = (id) => {
    Swal.fire({
      title: "¿Eliminar producto?",
      text: "Esta acción no se puede deshacer",
      icon: "warning",
      showCancelButton: true,
      customClass: { confirmButton: "swal-danger" },
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    }).then((result) => {
      if (result.isConfirmed) {
        api
          .delete(`/api/productos/${id}`)
          .then(() => {
            Swal.fire({
              icon: "success",
              title: "Producto eliminado",
              showConfirmButton: false,
              timer: 1500,
            });
            refreshData();
          })
          .catch(() => {
            Swal.fire({
              icon: "error",
              title: "Error",
              text: "No se pudo eliminar el producto",
            });
          });
      }
    });
  };

  const handleSearch = (e) => {
    e?.preventDefault();
    setCurrentPage(1); // Reset a página 1 al buscar
  };

  // Clicking the active card again clears the filter
  const handleStockFilter = (value) => {
    setStockFilter((current) => (current === value ? "" : value));    setCurrentPage(1);
  };

  const kpiCardClass = (active) =>
    `min-w-0 w-full text-left rounded-xl p-4 border transition-colors cursor-pointer ${
      active
        ? "bg-surface border-accent"
        : "bg-surface border-line hover:border-line-strong"
    }`;

  const handlePageChange = (newPage) => {
    if (newPage !== currentPage) {
      setCurrentPage(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Modal handlers
  const handleOpenModal = () => setShowModal(true);
  const handleCloseModal = () => setShowModal(false);

  // An import can add, update or replace products: refresh list and KPIs
  const handleImported = () => {
    refreshData();
    loadStats();
  };

  // Exportar productos a XLSX
  const handleExportXLSX = async () => {
    setIsExporting(true);
    try {
      const response = await api.get(`/api/productos/export`, {
        responseType: "blob",
      });

      const blob = response.data;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "productos.xlsx";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      Swal.fire({
        icon: "success",
        title: "¡Exportación exitosa!",
        text: "El archivo se ha descargado",
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo exportar los productos",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <Link
              to="/adm/dashboard"
              aria-label="Volver al panel"
              className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-fg">
                Administración de Productos
              </h1>
              <p className="text-muted mt-1">
                {totalRows} producto{totalRows !== 1 ? "s" : ""}{" "}
                {stockFilter === "out"
                  ? "sin stock"
                  : stockFilter === "in"
                    ? "en stock"
                    : "en total"}
              </p>
            </div>
            <AdminActionsMenu
              onExport={() => handleExportXLSX()}
              onImport={handleOpenModal}
            />
          </div>

          {/* KPI Cards */}
          <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => handleStockFilter("")}
              aria-pressed={stockFilter === ""}
              className={kpiCardClass(stockFilter === "")}
            >
              <div className="flex flex-col items-start sm:flex-row sm:items-center gap-3">
                <div className="p-2 bg-accent/10 rounded-lg text-accent">
                  <Package className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-muted text-xs">Total Productos</p>
                  <p className="text-lg sm:text-xl font-bold text-fg">
                    {stats?.totalProducts ?? totalRows}
                  </p>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleStockFilter("in")}
              aria-pressed={stockFilter === "in"}
              className={kpiCardClass(stockFilter === "in")}
            >
              <div className="flex flex-col items-start sm:flex-row sm:items-center gap-3">
                <div className="p-2 bg-accent/10 rounded-lg text-accent">
                  <Cube className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-muted text-xs">En Stock</p>
                  <p className="text-lg sm:text-xl font-bold text-fg">
                    {stats?.inStock ?? 0}
                  </p>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleStockFilter("out")}
              aria-pressed={stockFilter === "out"}
              className={kpiCardClass(stockFilter === "out")}
            >
              <div className="flex flex-col items-start sm:flex-row sm:items-center gap-3">
                <div className="p-2 bg-accent/10 rounded-lg text-accent">
                  <Exclamation className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-muted text-xs">Sin Stock</p>
                  <p className="text-lg sm:text-xl font-bold text-fg">
                    {stats?.outOfStock ?? 0}
                  </p>
                </div>
              </div>
            </button>
            <div className="min-w-0 bg-surface border border-line rounded-xl p-4">
              <div className="flex flex-col items-start sm:flex-row sm:items-center gap-3">
                <div className="p-2 bg-accent/10 rounded-lg text-accent">
                  <Dollar className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-muted text-xs">Valor Stock</p>
                  <p className="text-lg sm:text-xl font-bold text-fg">
                    $
                    {(stats?.totalStockValue ?? 0).toLocaleString("es-AR", {
                      maximumFractionDigits: 0,
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="mt-6">
            <div className="flex gap-3 max-w-xl">
              <div className="flex-1 min-w-0 relative">
                <input
                  type="text"
                  placeholder="Buscar productos..."
                  value={search}
                  maxLength={100}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1); // Cada búsqueda nueva arranca en la página 1
                  }}
                  className="w-full px-4 py-3 pl-12 bg-raised border border-line rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent"
                />
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              </div>
              <button
                type="submit"
                className="px-6 py-3 bg-raised text-fg font-medium rounded-lg border border-line-strong hover:bg-line transition-colors"
              >
                Buscar
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Table Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading && !data ? (
          // Loading skeleton
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="h-20 bg-surface rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <Exclamation className="w-16 h-16 text-muted mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-fg mb-2">
              Error de conexión
            </h3>
            <button
              onClick={() => refreshData()}
              className="mt-4 px-6 py-2 bg-accent text-on-accent font-semibold rounded-lg hover:bg-accent-hover"
            >
              Reintentar
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold text-fg mb-2">
              No se encontraron productos
            </h3>
            {stockFilter ? (
              <button
                type="button"
                onClick={() => handleStockFilter("")}
                className="mt-4 inline-flex items-center gap-2 px-6 py-2 bg-raised text-fg font-semibold rounded-lg hover:bg-line"
              >
                Quitar filtro de stock
              </button>
            ) : (
              <Link
                to="/adm/productos/create"
                className="mt-4 inline-flex items-center gap-2 px-6 py-2 bg-accent text-on-accent font-semibold rounded-lg hover:bg-accent-hover"
              >
                Crear primer producto
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block bg-surface border border-line rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-raised border-b border-line">
                    <tr>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Imagen
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Producto
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Marca
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Categoría
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Precio Minorista
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Precio Mayorista
                      </th>
                      <th className="px-4 py-3.5 text-center text-xs font-semibold text-muted uppercase tracking-wider">
                        Stock
                      </th>
                      <th className="px-4 py-3.5 text-right text-xs font-semibold text-muted uppercase tracking-wider">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {products.map((product, index) => (
                      <tr
                        key={product._id}
                        className="hover:bg-raised transition-all duration-200 group"
                        style={{ animationDelay: `${index * 0.03}s` }}
                      >
                        <td className="px-4 py-3.5">
                          <ProductThumb
                            key={product.image || "none"}
                            src={productImageUrl(product.image)}
                            alt={product.name}
                            className="w-12 h-12 rounded-lg ring-1 ring-line group-hover:ring-line-strong transition-all"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="max-w-xs">
                            <span className="text-fg font-medium block truncate">
                              {product.name}
                            </span>
                            {product.capacity && (
                              <span className="text-muted text-xs">
                                {product.capacity}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-raised text-muted text-xs font-medium">
                            {product.brand}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-muted text-sm">
                            {product.category}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-fg font-semibold">
                            ${product.price?.toLocaleString("es-AR")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {product.precioMayorista ? (
                            <span className="text-green-400 font-semibold">
                              $
                              {product.precioMayorista?.toLocaleString("es-AR")}
                            </span>
                          ) : (
                            <span className="text-muted text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${product.stock > 0 ? "bg-green-500/15 text-green-400 border border-green-500/20" : "bg-raised text-muted border border-line"}`}
                            >
                              {product.stock > 0 ? (
                                <>
                                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full mr-1.5"></span>
                                  {product.stock}
                                </>
                              ) : (
                                <>
                                  <span className="w-1.5 h-1.5 bg-muted rounded-full mr-1.5"></span>
                                  Sin stock
                                </>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/adm/productos/edit/${product._id}`}
                              className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-all"
                              title="Editar"
                              aria-label={`Editar ${product.name}`}
                            >
                              <Edit className="w-4.5 h-4.5" />
                            </Link>
                            <button
                              onClick={() => destroy(product._id)}
                              className="p-2 text-red-400/70 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                              title="Eliminar"
                              aria-label={`Eliminar ${product.name}`}
                            >
                              <Delete className="w-4.5 h-4.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden grid gap-4">
              {products.map((product) => (
                <div
                  key={product._id}
                  className="min-w-0 bg-surface border border-line rounded-xl p-4"
                >
                  <div className="flex gap-4">
                    <ProductThumb
                      key={product.image || "none"}
                      src={productImageUrl(product.image)}
                      alt={product.name}
                      className="w-20 h-20 flex-shrink-0 rounded-lg"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-fg font-medium truncate">
                        {product.name}
                      </h3>
                      <p className="text-muted text-sm truncate">
                        {product.brand}
                      </p>
                      <p className="text-muted text-sm truncate">
                        {product.category}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
                        <span className="text-fg font-semibold">
                          ${product.price?.toLocaleString("es-AR")}
                        </span>
                        {product.precioMayorista ? (
                          <span className="text-green-400 font-semibold text-sm">
                            Mayorista: $
                            {product.precioMayorista?.toLocaleString("es-AR")}
                          </span>
                        ) : null}
                        <span
                          className={`text-xs ${product.stock > 0 ? "text-green-400" : "text-muted"}`}
                        >
                          {product.stock > 0
                            ? `${product.stock} en stock`
                            : "Sin stock"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Link
                      to={`/adm/productos/edit/${product._id}`}
                      className="flex-1 text-center py-2 bg-raised text-fg rounded-lg hover:bg-line transition-colors text-sm font-medium"
                    >
                      Editar
                    </Link>
                    <button
                      onClick={() => destroy(product._id)}
                      className="flex-1 py-2 bg-red-500/15 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors text-sm font-medium"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex justify-center">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Página anterior"
                    className="p-2 rounded-lg bg-raised text-muted hover:bg-raised disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="white"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>
                  {[...Array(Math.min(5, totalPages))].map((_, i) => {
                    let pageNum;
                    if (totalPages <= 5) pageNum = i + 1;
                    else if (currentPage <= 3) pageNum = i + 1;
                    else if (currentPage >= totalPages - 2)
                      pageNum = totalPages - 4 + i;
                    else pageNum = currentPage - 2 + i;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`w-10 h-10 rounded-lg font-medium ${currentPage === pageNum ? "bg-accent text-on-accent" : "bg-raised text-muted hover:bg-line"}`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Página siguiente"
                    className="p-2 rounded-lg bg-raised text-muted hover:bg-raised disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="white"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Import Modal */}
      {showModal && (
        <ImportProductsModal onClose={handleCloseModal} onImported={handleImported} />
      )}
    </div>
  );
}

export default AdminProducto;
