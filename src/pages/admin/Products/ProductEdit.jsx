import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import api from "../../../lib/api";
import { optimizeImage, productImageLink, productImageUrl } from "../../../lib/product-image";
import Swal from "sweetalert2";
import useTaxonomyOptions from "../../../hooks/useTaxonomyOptions";
import {
  ArrowLeft,
  Settings,
  Check,
  Image,
  Spinner,
} from "../../../components/common/Icons";

function ProductoEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const {
    brands: activeBrands,
    categories: activeCategories,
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

  const [existingImage, setExistingImage] = useState(null);
  const [errors, setErrors] = useState({});

  // El producto puede tener guardada una marca/categoria que ya no esta
  // activa (desactivada o renombrada despues de creado el producto). Si no
  // la agregamos a las opciones, el select la muestra en blanco y guardar
  // sin tocarla mandaria un valor distinto al que el producto tiene hoy.
  // Las opciones son { name, slug }; el producto guarda el name canonico.
  const brandOptions = useMemo(() => {
    if (
      formData.brand &&
      !activeBrands.some((option) => option.name === formData.brand)
    ) {
      return [...activeBrands, { name: formData.brand, slug: "" }];
    }
    return activeBrands;
  }, [activeBrands, formData.brand]);

  const categoryOptions = useMemo(() => {
    if (
      formData.category &&
      !activeCategories.some((option) => option.name === formData.category)
    ) {
      return [...activeCategories, { name: formData.category, slug: "" }];
    }
    return activeCategories;
  }, [activeCategories, formData.category]);

  // Fetch producto
  useEffect(() => {
    api
      .get(`/api/productos/${id}`)
      .then((res) => {
        // Nueva estructura: response.data.data = producto
        const p = res.data.data;
        setFormData({
          name: p?.name || "",
          description: p?.description || "",
          price: p?.price || "",
          precioMayorista: p?.precioMayorista || "",
          stock: p?.stock || "",
          category: p?.category || "",
          brand: p?.brand || "",
          capacity: p?.capacity || "",
          // El modelo guarda la imagen en "image", no en "imageUrl". Un nombre
          // de archivo viejo (sin link) se descarta: el admin pega el link nuevo.
          imageUrl: productImageLink(p?.image) || "",
        });
        setExistingImage(productImageUrl(p?.image));
      })
      .catch(() => {
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "No se pudo cargar el producto",
        });
        navigate("/adm/productos");
      })
      .finally(() => {
        setIsFetching(false);
      });
  }, [id, navigate]);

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
      await api.put(`/api/productos/${id}`, payload);

      Swal.fire({
        icon: "success",
        title: "¡Producto actualizado!",
        text: "Los cambios se han guardado correctamente",
        showConfirmButton: false,
        timer: 1500,
      });

      navigate("/adm/productos");
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo actualizar el producto",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div className="min-h-screen bg-canvas pt-20 lg:pt-24 flex items-center justify-center">
        <div className="text-center">
          <Spinner className="w-10 h-10 text-muted mx-auto mb-4" />
          <p className="text-muted">Cargando producto...</p>
        </div>
      </div>
    );
  }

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
              Editar producto
            </h1>
          </div>
          <p className="text-muted ml-11">Modificá los datos del producto</p>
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
            {(formData.imageUrl || existingImage) && (
              <div className="mb-5">
                <p className="text-muted text-sm mb-2">
                  {formData.imageUrl ? "Vista previa:" : "Imagen actual:"}
                </p>
                <div className="w-40 h-40 rounded-lg overflow-hidden bg-raised border border-line">
                  <img
                    src={formData.imageUrl ? optimizeImage(formData.imageUrl) : existingImage}
                    alt="Producto"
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
                  Guardar cambios
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductoEdit;
