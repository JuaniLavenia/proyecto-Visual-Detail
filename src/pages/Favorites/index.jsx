import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { productImageUrl } from "../../lib/product-image";
import {
  fetchFavoriteProducts,
  removeFavoriteProduct,
  setCartProductQuantity,
  nextCartQuantity,
  CART_STOCK_LIMIT_MESSAGE,
} from "../../lib/cart-favorites-api";
import Swal from "sweetalert2";
import useAuthStore from "../../stores/useAuthStore";
import { canSeeWholesalePrice } from "../../lib/pricing";
import {
  Heart,
  Trash,
  ShoppingCart,
  ArrowLeft,
  Package,
  Image,
  Eye,
  Spinner,
  Search,
  ChevronRight,
} from "../../components/common/Icons";
import "./index.css";

function Favoritos() {
  const userId = useAuthStore((state) => state.userId);
  const isLoggedIn = useAuthStore((state) => Boolean(state.token));
  const role = useAuthStore((state) => state.role);
  const [favorites, setFavorites] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState({});
  const [search, setSearch] = useState("");

  const fetchFavorites = async () => {
    try {
      // Also syncs the Zustand store
      setFavorites(await fetchFavoriteProducts(userId));
    } catch (error) {
      console.error("Error fetching favorites:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // AuthRoute only renders this page with a session
  useEffect(() => {
    fetchFavorites();
  }, []);

  const getImageUrl = (product) => {
    if (imageErrors[product._id]) return null;
    return productImageUrl(product.image);
  };

  const handleImageError = (productId) => {
    setImageErrors((prev) => ({ ...prev, [productId]: true }));
  };

  const removeFavorite = (product) => {
    Swal.fire({
      title: "¿Eliminar de favoritos?",
      text: `¿Querés sacar ${product.name} de tus favoritos?`,
      icon: "warning",
      showCancelButton: true,
      customClass: { confirmButton: "swal-danger" },
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          // The response is the updated list; it also syncs the Zustand store
          setFavorites(await removeFavoriteProduct(userId, product._id));

          Swal.fire({
            icon: "success",
            title: "Eliminado de favoritos",
            showConfirmButton: false,
            timer: 1500,
          });
        } catch (error) {
          console.error("Error removing favorite:", error);
          Swal.fire({
            icon: "error",
            title: "Error",
            text: "No se pudo eliminar",
          });
        }
      }
    });
  };

  const handleAddToCart = async (product) => {
    if (!isLoggedIn) {
      Swal.fire({
        position: "center",
        icon: "info",
        title: "Debe iniciar sesión para comprar",
        showConfirmButton: false,
        timer: 2500,
      });
      return;
    }

    // One more than the cart already holds, capped at the stock
    const quantity = nextCartQuantity(product._id, product.stock);
    if (quantity === null) {
      Swal.fire({
        position: "center",
        icon: "info",
        title: CART_STOCK_LIMIT_MESSAGE,
        showConfirmButton: false,
        timer: 2500,
      });
      return;
    }

    try {
      // Also syncs the Zustand cart store
      await setCartProductQuantity(product._id, quantity);

      Swal.fire({
        position: "center",
        icon: "success",
        title: "Producto agregado al carrito",
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (error) {
      console.error("Error adding to cart:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo agregar al carrito",
      });
    }
  };

  const filteredFavorites = favorites.filter(
    (item) =>
      item.product?.name?.toLowerCase().includes(search.toLowerCase()) ||
      item.product?.brand?.toLowerCase().includes(search.toLowerCase()) ||
      item.product?.category?.toLowerCase().includes(search.toLowerCase()),
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas pt-20 lg:pt-24 flex items-center justify-center">
        <div className="text-center">
          <Spinner className="w-10 h-10 text-muted mx-auto mb-4" />
          <p className="text-muted">Cargando favoritos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center gap-4 mb-2">
            <Link
              to="/productos"
              aria-label="Volver a productos"
              className="p-2 min-h-11 min-w-11 flex items-center justify-center text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-fg flex items-center gap-3">
                <Heart className="w-7 h-7 text-accent" />
                Mis Favoritos
              </h1>
              <p className="text-muted mt-1">
                {favorites.length} producto{favorites.length !== 1 ? "s" : ""}{" "}
                en favoritos
              </p>
            </div>
          </div>

          {/* Search */}
          <form className="mt-6" onSubmit={(e) => e.preventDefault()}>
            <div className="flex gap-3 max-w-md">
              <div className="flex-1 relative">
                <input
                  type="text"
                  placeholder="Buscar en favoritos..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full px-4 py-3 pl-12 bg-raised border border-line rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent"
                />
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredFavorites.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-accent/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Heart className="w-10 h-10 text-accent" />
            </div>
            <h2 className="text-xl font-semibold text-fg mb-2">
              {search
                ? "No se encontraron favoritos"
                : "No tenés favoritos guardados"}
            </h2>
            <p className="text-muted mb-8">
              {search
                ? "Probá con otros términos de búsqueda"
                : "Explorá el catálogo y guardá los productos que te gusten"}
            </p>
            <Link
              to="/productos"
              className="inline-flex items-center gap-2 px-6 py-3 min-h-11 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors"
            >
              <Package className="w-5 h-5" />
              Ver productos
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFavorites.map((item) => {
              const product = item.product;
              return (
                <div
                  key={product._id}
                  className="bg-surface border border-line rounded-xl overflow-hidden hover:border-line-strong transition-colors"
                >
                  <div className="p-5 flex gap-4">
                    {/* Image */}
                    <Link
                      to={`/productos/${product._id}`}
                      className="flex-shrink-0"
                    >
                      {getImageUrl(product) ? (
                        <img
                          src={getImageUrl(product)}
                          alt={product.name}
                          className="w-20 h-20 object-cover rounded-lg hover:opacity-80 transition-opacity"
                          onError={() => handleImageError(product._id)}
                        />
                      ) : (
                        <div className="w-20 h-20 bg-raised rounded-lg flex items-center justify-center">
                          <Image className="w-8 h-8 text-muted" />
                        </div>
                      )}
                    </Link>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/productos/${product._id}`}
                            className="text-fg font-semibold hover:underline transition-colors truncate block"
                          >
                            {product.name}
                          </Link>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-muted text-sm font-medium">
                              {product.brand}
                            </span>
                            {product.category && (
                              <span className="text-muted text-xs">
                                · {product.category}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-4 mt-2">
                            <span className="text-fg font-bold text-lg">
                              ${product.price?.toLocaleString("es-AR")}
                            </span>
                            {canSeeWholesalePrice(role) && product.precioMayorista && (
                              <span className="text-muted text-xs">
                                Mayorista: $
                                {product.precioMayorista?.toLocaleString(
                                  "es-AR",
                                )}
                              </span>
                            )}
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

                      {/* Actions */}
                      <div className="flex items-center gap-3 mt-4">
                        <button
                          onClick={() => handleAddToCart(product)}
                          disabled={!product.stock}
                          className="flex items-center gap-2 px-4 py-2 min-h-11 bg-accent hover:bg-accent-hover text-on-accent font-semibold text-sm rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <ShoppingCart className="w-4 h-4" />
                          Agregar al carrito
                        </button>
                        <Link
                          to={`/productos/${product._id}`}
                          className="flex items-center gap-2 px-4 py-2 min-h-11 bg-raised hover:bg-line border border-line-strong text-fg font-medium text-sm rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          Ver producto
                        </Link>
                        <button
                          onClick={() => removeFavorite(product)}
                          className="ml-auto p-2 min-h-11 min-w-11 flex items-center justify-center text-red-400/70 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Eliminar de favoritos"
                          aria-label={`Eliminar ${product.name} de favoritos`}
                        >
                          <Trash className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Favoritos;
