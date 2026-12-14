import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../../lib/api";
import { optimizeImage } from "../../../lib/product-image";
import Swal from "sweetalert2";
import useTaxonomyOptions from "../../../hooks/useTaxonomyOptions";
import {
  ArrowLeft,
  Settings,
  Check,
  Image,
  Spinner,
} from "../../../components/common/Icons";

function ProductoCreate() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const {
    brands: brandOptions,
    categories: categoryOptions,
    loading: loadingTaxonomy,
    error: taxonomyError,
  } = useTaxonomyOptions();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    precioMayorista: "",
    stock: "",
    category: "",
    brand: "",
    capacity: "",
    imageUrl: "",
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = "El nombre es requerido";
    if (!formData.description.trim())
      newErrors.description = "La descripción es requerida";
    if (!formData.price || formData.price < 0)
      newErrors.price = "El precio es requerido";
    if (!formData.stock || formData.stock < 0)
      newErrors.stock = "El stock es requerido";
    if (!formData.category) newErrors.category = "Selecciona una categoría";
    if (!formData.brand) newErrors.brand = "Selecciona una marca";
    if (!formData.capacity.trim())
      newErrors.capacity = "La capacidad es requerida";
    if (
      formData.price &&
      formData.precioMayorista &&
      parseFloat(formData.precioMayorista) >= parseFloat(formData.price)
    )
      newErrors.precioMayorista =
        "El precio mayorista debe ser menor al precio regular";
    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (errors[name]) {
      setErrors({ ...errors, [name]: null });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsLoading(true);

    const payload = {
      name: formData.name,
      description: formData.description,
      price: formData.price,
      stock: formData.stock,
      category: formData.category,
      brand: formData.brand,
      capacity: formData.capacity,
    };
    if (formData.precioMayorista) {
      payload.precioMayorista = formData.precioMayorista;
    }
    if (formData.imageUrl) {
      payload.imageUrl = formData.imageUrl;
    }

    try {
      await api.post("/api/productos", payload);

      Swal.fire({
        icon: "success",
        title: "¡Producto creado!",
        text: "El producto se ha agregado correctamente",
        showConfirmButton: false,
        timer: 1500,
      });

      navigate("/adm/productos");
    } catch (err) {
      console.error("Error creating product:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo crear el producto. Verificá los datos e intentá de nuevo.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center gap-4 mb-2">
            <Link
              to="/adm/productos"
              aria-label="Volver a productos"
              className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-2xl lg:text-3xl font-bold text-fg">
              Crear nuevo producto
            </h1>
          </div>
          <p className="text-muted ml-11">Completá los datos del producto</p>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info Card */}
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-5 flex items-center gap-2">
              <Settings className="w-5 h-5 text-accent" />
              Información básica
            </h2>

            {/* Nombre */}
            <div className="mb-5">
              <label className="block text-muted text-sm mb-2">
                Nombre del producto *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Ej: Polish Metal Premium"
                maxLength={40}
                className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                  errors.name ? "border-red-500" : "border-line"
                }`}
              />
              {errors.name && (
                <p className="text-red-400 text-xs mt-1">{errors.name}</p>
              )}
            </div>

            {/* Descripción */}
            <div>
              <label className="block text-muted text-sm mb-2">
                Descripción *
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={4}
                placeholder="Describe las características del producto..."
                maxLength={1000}
                className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors resize-none ${
                  errors.description ? "border-red-500" : "border-line"
                }`}
              />
              <p className="text-muted text-xs mt-1">
                {formData.description.length}/1000 caracteres
              </p>
              {errors.description && (
                <p className="text-red-400 text-xs mt-1">
                  {errors.description}
                </p>
              )}
            </div>
          </div>

          {/* Category & Brand Card */}
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-5 flex items-center gap-2">
              <Settings className="w-5 h-5 text-accent" />
              Categorización
            </h2>

            {taxonomyError && (
              <p className="text-red-400 text-xs mb-4">
                No se pudieron cargar las marcas y categorías. Recargá la página para intentar de nuevo.
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Marca */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Marca *
                </label>
                <select
                  name="brand"
                  value={formData.brand}
                  onChange={handleChange}
                  disabled={loadingTaxonomy || !!taxonomyError}
                  className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg focus:outline-none focus:border-accent transition-colors disabled:opacity-50 ${
                    errors.brand ? "border-red-500" : "border-line"
                  }`}
                >
                  <option value="" className="bg-surface">
                    {loadingTaxonomy ? "Cargando marcas..." : "Seleccionar marca"}
                  </option>
                  {brandOptions.map((brand) => (
                    <option
                      key={brand.name}
                      value={brand.name}
                      className="bg-surface"
                    >
                      {brand.name}
                    </option>
                  ))}
                </select>
                {errors.brand && (
                  <p className="text-red-400 text-xs mt-1">{errors.brand}</p>
                )}
              </div>

              {/* Categoría */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Categoría *
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  disabled={loadingTaxonomy || !!taxonomyError}
                  className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg focus:outline-none focus:border-accent transition-colors disabled:opacity-50 ${
                    errors.category ? "border-red-500" : "border-line"
                  }`}
                >
                  <option value="" className="bg-surface">
                    {loadingTaxonomy ? "Cargando categorías..." : "Seleccionar categoría"}
                  </option>
                  {categoryOptions.map((cat) => (
                    <option
                      key={cat.name}
                      value={cat.name}
                      className="bg-surface"
                    >
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.category && (
                  <p className="text-red-400 text-xs mt-1">{errors.category}</p>
                )}
              </div>
            </div>
          </div>

          {/* Price & Stock Card */}
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-5 flex items-center gap-2">
              <Settings className="w-5 h-5 text-accent" />
              Precio y Stock
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Precio por Menor */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Precio por Menor (ARS) *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                    $
                  </span>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    min="0"
                    max="99999999"
                    step="0.01"
                    placeholder="0"
                    className={`w-full pl-8 pr-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                      errors.price ? "border-red-500" : "border-line"
                    }`}
                  />
                </div>
                {errors.price && (
                  <p className="text-red-400 text-xs mt-1">{errors.price}</p>
                )}
              </div>

              {/* Precio Mayorista */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Precio Mayorista (ARS)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                    $
                  </span>
                  <input
                    type="number"
                    name="precioMayorista"
                    value={formData.precioMayorista}
                    onChange={handleChange}
                    min="0"
                    max="99999999"
                    step="0.01"
                    placeholder="0"
                    className={`w-full pl-8 pr-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                      errors.precioMayorista
                        ? "border-red-500"
                        : "border-line"
                    }`}
                  />
                </div>
                {errors.precioMayorista && (
                  <p className="text-red-400 text-xs mt-1">
                    {errors.precioMayorista}
                  </p>
                )}
              </div>
            </div>

            {/* Stock */}
            <div className="mt-5">
              <label className="block text-muted text-sm mb-2">
                Stock *
              </label>
              <input
                type="number"
                name="stock"
                value={formData.stock}
                onChange={handleChange}
                min="0"
                max="99999"
                placeholder="0"
                className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                  errors.stock ? "border-red-500" : "border-line"
                }`}
              />
              {errors.stock && (
                <p className="text-red-400 text-xs mt-1">{errors.stock}</p>
              )}
            </div>

            {/* Capacidad */}
            <div className="mt-5">
              <label className="block text-muted text-sm mb-2">
                Capacidad/Tamaño *
              </label>
              <input
                type="text"
                name="capacity"
                value={formData.capacity}
                onChange={handleChange}
                placeholder="Ej: 500ml, 1L, 100g"
                maxLength={20}
                className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                  errors.capacity ? "border-red-500" : "border-line"
                }`}
              />
              {errors.capacity && (
                <p className="text-red-400 text-xs mt-1">{errors.capacity}</p>
              )}
            </div>
          </div>

          {/* Image Card */}
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-5 flex items-center gap-2">
              <Image className="w-5 h-5 text-accent" />
              Imagen del producto
            </h2>

            {/* Image Preview */}
            {formData.imageUrl && (
              <div className="mb-5">
                <p className="text-muted text-sm mb-2">Vista previa:</p>
                <div className="w-40 h-40 rounded-lg overflow-hidden bg-raised border border-line">
                  <img
                    src={optimizeImage(formData.imageUrl)}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-muted text-sm mb-2">
                URL de la imagen
              </label>
              <input
                type="url"
                name="imageUrl"
                value={formData.imageUrl}
                onChange={handleChange}
                placeholder="https://ejemplo.com/imagen.jpg"
                className="w-full px-4 py-3 bg-raised border border-line rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-4 justify-end">
            <Link
              to="/adm/productos"
              className="px-6 py-3 bg-raised text-fg font-medium rounded-lg border border-line-strong hover:bg-line transition-colors text-center"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={isLoading}
              className="px-8 py-3 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Spinner className="w-5 h-5" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  Crear producto
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductoCreate;
