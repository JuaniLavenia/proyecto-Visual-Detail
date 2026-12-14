import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./index.css";
import { useProductActions } from "../../../hooks/useProductActions";
import useAuthStore from "../../../stores/useAuthStore";
import { canSeeWholesalePrice } from "../../../lib/pricing";
import { productImageUrl } from "../../../lib/product-image";
import { toast } from "../../common/SimpleDialog";
import { CART_STOCK_LIMIT_MESSAGE } from "../../../lib/cart-favorites-api";
import { Heart, ShoppingCart, Eye, Package } from "../../common/Icons";

function CardProductos({
  image,
  name,
  description,
  capacity,
  category,
  _id,
  price,
  stock,
  brand,
  precioMayorista,
}) {
  const role = useAuthStore((state) => state.role);
  const navigate = useNavigate();
  const location = useLocation();
  const [imageError, setImageError] = useState(false);

  // Usar el hook personalizado
  const {
    isAddingToCart,
    isTogglingFavorite,
    addToCart,
    toggleFavorite,
    isFavoriteById,
  } = useProductActions(true);

  const isFavorite = isFavoriteById(_id);

  const handleAddToCart = async () => {
    // Check auth primero
    if (!useAuthStore.getState().token) {
      navigate("/login");
      return;
    }

    const result = await addToCart({
      _id,
      name,
      price,
      brand,
      image,
      category,
      stock,
    });

    if (result.success) {
      toast("Producto agregado al carrito", "success");
    } else if (result.needsAuth) {
      navigate("/login");
    } else if (result.stockLimit) {
      toast(CART_STOCK_LIMIT_MESSAGE, "warning");
    } else if (result.error) {
      toast("Error al agregar al carrito", "danger");
    }
  };

  const handleToggleFavorite = async () => {
    if (!useAuthStore.getState().token) {
      navigate("/login");
      return;
    }

    const product = {
      _id,
      name,
      price,
      brand,
      image,
      category,
      stock,
      precioMayorista,
    };
    const result = await toggleFavorite(product);

    if (result.success) {
      toast(
        result.wasAdded ? "Agregado a favoritos" : "Quitado de favoritos",
        "success",
      );
    } else if (result.needsAuth) {
      navigate("/login");
    }
  };

  const handleViewProduct = () => {
    // Open the detail as a modal over the current page (see App.jsx)
    navigate(`/productos/${_id}`, { state: { backgroundLocation: location } });
  };

  const imageUrl = imageError ? null : productImageUrl(image);

  return (
    <div className="product-card group">
      {/* Image Container */}
      <div
        className="product-card-image"
        onClick={handleViewProduct}
        style={{ cursor: "pointer" }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            onError={() => setImageError(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-12 h-12 text-line-strong" />
          </div>
        )}

        {/* Stock Badge */}
        <div
          className={`product-card-badge ${stock > 0 ? "in-stock" : "out-of-stock"}`}
        >
          {stock > 0 ? "En Stock" : "Sin Stock"}
        </div>

        {/* Favorite Button */}
        <button
          className={`product-card-favorite ${isFavorite ? "active" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            handleToggleFavorite();
          }}
          disabled={isTogglingFavorite}
          title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
          aria-label={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
          aria-pressed={isFavorite}
        >
          <Heart className="w-5 h-5" filled={isFavorite} />
        </button>
      </div>

      {/* Body */}
      <div className="product-card-body">
        {/* Brand */}
        <div className="product-card-brand">{brand}</div>

        {/* Title */}
        <h3 className="product-card-title">
          <button
            type="button"
            className="product-card-title-button"
            onClick={handleViewProduct}
          >
            {name}
          </button>
        </h3>

        {/* Category & Capacity */}
        <div className="product-card-category">{category}</div>
        {capacity && <div className="product-card-capacity">{capacity}</div>}

        {/* Price - Mostrar según role del usuario */}
        <div className="product-card-price">
          {canSeeWholesalePrice(role) && precioMayorista ? (
            <div className="flex items-baseline gap-4">
              <div>
                <p className="font-sans font-normal text-muted text-xs mb-1">Por Menor</p>
                <div className="text-2xl">
                  ${price?.toLocaleString("es-AR")}
                </div>
              </div>
              <div>
                <p className="font-sans font-normal text-green-400 text-xs mb-1">Mayorista</p>
                <div className="text-xl text-green-400">
                  ${precioMayorista?.toLocaleString("es-AR")}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-2xl">
              ${price?.toLocaleString("es-AR")}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="product-card-actions">
          {stock > 0 ? (
            <button
              className="product-card-btn product-card-btn-primary"
              onClick={handleAddToCart}
              disabled={isAddingToCart}
            >
              {isAddingToCart ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-on-accent/30 border-t-on-accent rounded-full animate-spin" />
                  Agregando...
                </span>
              ) : (
                <>
                  <ShoppingCart className="w-5 h-5" />
                  Comprar
                </>
              )}
            </button>
          ) : (
            <button
              className="product-card-btn product-card-btn-primary"
              disabled
            >
              Sin Stock
            </button>
          )}

          <button
            className="product-card-btn product-card-btn-secondary"
            onClick={handleViewProduct}
            title="Ver detalles"
            aria-label={`Ver detalles de ${name}`}
          >
            <Eye className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default CardProductos;

// Skeleton Loader Component
export function ProductCardSkeleton() {
  return (
    <div className="product-card">
      <div className="skeleton skeleton-image" />
      <div className="product-card-body">
        <div className="skeleton skeleton-text short" />
        <div className="skeleton skeleton-text medium" />
        <div className="skeleton skeleton-text" />
        <div className="skeleton skeleton-price" />
      </div>
    </div>
  );
}

// Empty State Component
export function ProductCardEmpty({
  title = "No se encontraron productos",
  message = "Intenta con otros filtros o ingresa otro término de búsqueda.",
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        <Package className="w-16 h-16" />
      </div>
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-text">{message}</p>
    </div>
  );
}
