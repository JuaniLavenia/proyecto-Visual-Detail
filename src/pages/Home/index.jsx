import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation, Pagination } from "swiper/modules";
import api from "../../lib/api";
import { slugify } from "../../lib/slugify";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

// Images
import Ternnova from "../../assets/img/ternnova-carr.png";
import Fullcar from "../../assets/img/fullcar-carr.png";
import Toxic from "../../assets/img/toxic-carr.png";
import Drop from "../../assets/img/drop-carr.png";
import Dream from "../../assets/img/dream-carr.png";
import Megui from "../../assets/img/meguiars-carr.png";
import Menzerna from "../../assets/img/menzerna-carr.png";
import Vonixx from "../../assets/img/vonixx-carr.png";

// Fallback logos for brands that do not have an image URL in the DB yet,
// matched by normalized name. The DB image always wins; this map never adds
// brands that the API did not return.
const BRAND_IMAGE_MAP = [
  { name: "TOXIC SHINE", image: Toxic },
  { name: "FULLCAR", image: Fullcar },
  { name: "TERNNOVA", image: Ternnova },
  { name: "MENZERNA", image: Menzerna },
  { name: "MEGUIARS", image: Megui },
  { name: "VONIXX", image: Vonixx },
  { name: "DROP", image: Drop },
  { name: "DREAM", image: Dream },
];

function BrandCard({ brand }) {
  return (
    <Link
      to={`/productos?brand=${encodeURIComponent(brand.slug)}`}
      aria-label={`Ver productos de ${brand.name}`}
      className="group relative flex flex-col items-center justify-center p-6 bg-surface rounded-2xl border border-line hover:border-line-strong transition-colors duration-300"
    >
      <div className="relative w-32 h-20 mb-3 flex items-center justify-center">
        {brand.image ? (
          <img
            src={brand.image}
            alt={brand.name}
            className="max-w-full max-h-full object-contain grayscale group-hover:grayscale-0 transition-all duration-300 group-hover:scale-110"
          />
        ) : (
          <span className="text-muted text-xs font-semibold uppercase text-center px-2">
            {brand.name}
          </span>
        )}
      </div>
      <span className="text-sm font-semibold text-muted group-hover:text-fg transition-colors">
        {brand.name}
      </span>
    </Link>
  );
}

function CategoryCard({ category }) {
  return (
    <Link
      to={`/productos?category=${encodeURIComponent(category.slug)}`}
      className="group relative overflow-hidden rounded-2xl aspect-[4/3] bg-surface"
    >
      {category.image ? (
        <img
          src={category.image}
          alt={category.name}
          className="absolute inset-0 w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-500"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-raised">
          <span className="text-muted text-4xl font-bold uppercase">
            {category.name?.[0]}
          </span>
        </div>
      )}
      <div className="absolute inset-0 bg-canvas/60" />
      <div className="absolute inset-0 flex items-end justify-center pb-6 px-4">
        <div className="text-center">
          <h3 className="text-xl font-bold text-fg mb-1">
            {category.name}
          </h3>
          <span className="inline-block text-sm text-fg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            Ver productos →
          </span>
        </div>
      </div>
    </Link>
  );
}

function HomePage() {
  const brandsSwiperRef = useRef(null);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    const normalizeKey = (value) =>
      String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")
        .toLowerCase();

    // Only what the API returns (active + showOnHome) is shown. Image
    // priority: DB image, then the optional fallback map by name, then none
    // (the cards render their placeholder).
    const toHomeItems = (res, fallbackImages = []) =>
      (Array.isArray(res?.data?.data) ? res.data.data : [])
        .map((item) => {
          const name = String(item?.name ?? "").trim();
          if (!name) return null;
          const key = normalizeKey(name);
          const dbImage = String(item?.image ?? "").trim();
          return {
            _id: item?._id || key,
            name,
            slug: item?.slug || slugify(name),
            image:
              dbImage ||
              fallbackImages.find((known) => normalizeKey(known.name) === key)
                ?.image ||
              null,
          };
        })
        .filter(Boolean);

    const fetchTaxonomy = async () => {
      try {
        const [brandsRes, categoriesRes] = await Promise.all([
          api.get("/api/brands", { params: { home: true } }),
          api.get("/api/categories", { params: { home: true } }),
        ]);

        setBrands(toHomeItems(brandsRes, BRAND_IMAGE_MAP));
        setCategories(toHomeItems(categoriesRes));
      } catch {
        setBrands([]);
        setCategories([]);
      }
    };

    fetchTaxonomy();
  }, []);

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24">
      {/* Hero Section - Brands Carousel */}
      {brands.length > 0 && (
        <section className="py-12 lg:py-16 bg-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Header */}
            <div className="text-center mb-10">
              <h2 className="text-2xl lg:text-3xl font-bold text-fg mb-2">
                Marcas con las que trabajamos
              </h2>
              <div className="w-24 h-1 bg-line-strong mx-auto rounded-full" />
            </div>

            {/* Brands Swiper */}
            <Swiper
              ref={brandsSwiperRef}
              modules={[Autoplay, Navigation, Pagination]}
              slidesPerView={2}
              spaceBetween={16}
              autoplay={{
                delay: 3000,
                disableOnInteraction: false,
              }}
              navigation
              pagination={{ clickable: true }}
              breakpoints={{
                480: {
                  slidesPerView: 3,
                  spaceBetween: 20,
                },
                768: {
                  slidesPerView: 4,
                  spaceBetween: 24,
                },
                1024: {
                  slidesPerView: 5,
                  spaceBetween: 28,
                },
                1280: {
                  slidesPerView: 6,
                  spaceBetween: 32,
                },
              }}
              className="brands-swiper"
            >
              {brands.map((brand) => (
                <SwiperSlide key={brand._id}>
                  <BrandCard brand={brand} />
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </section>
      )}

      {/* Categories Section */}
      {categories.length > 0 && (
        <section className="py-12 lg:py-16 bg-canvas">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Header */}
            <div className="text-center mb-10">
              <h2 className="text-2xl lg:text-3xl font-bold text-fg mb-2">
                Categorías
              </h2>
              <div className="w-24 h-1 bg-line-strong mx-auto rounded-full" />
              <p className="mt-3 text-muted max-w-2xl mx-auto">
                Explora nuestra amplia variedad de productos para el cuidado de tu
                vehículo
              </p>
            </div>

            {/* Categories Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 lg:gap-6">
              {categories.map((category) => (
                <CategoryCard key={category._id} category={category} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="py-16 bg-surface border-t border-line">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl lg:text-3xl font-bold text-fg mb-4">
            ¿No encontrás lo que buscás?
          </h2>
          <p className="text-muted mb-8 max-w-xl mx-auto">
            Contamos con más productos disponibles. No dudes en contactarnos
            para consultas específicas.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/productos"
              className="inline-flex items-center justify-center px-8 py-3 min-h-11 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200"
            >
              Ver todos los productos
            </Link>
            <Link
              to="/contactanos"
              className="inline-flex items-center justify-center px-8 py-3 min-h-11 bg-raised hover:bg-line border border-line-strong text-fg font-semibold rounded-lg transition-colors duration-200"
            >
              Contactános
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
