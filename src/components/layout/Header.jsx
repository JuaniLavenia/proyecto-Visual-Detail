import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import useAuthStore from "../../stores/useAuthStore";
import useCartStore from "../../stores/useCartStore";
import useFavoritesStore from "../../stores/useFavoritesStore";
import {
  fetchCartProducts,
  fetchFavoriteProducts,
} from "../../lib/cart-favorites-api";
import Swal from "sweetalert2";
import visual from "../../assets/img/visual.png";
import {
  Home,
  Grid,
  Location,
  Contact,
  User,
  Logout,
  Settings,
  ShoppingCart,
  Heart,
  Search,
  Menu,
  CreditCard,
  Close,
  ChevronDown,
  Package,
  Users,
  Dollar,
  Tag,
} from "../common/Icons";

const NAV_ITEM_BASE =
  "flex items-center px-3 py-2.5 no-underline hover:text-fg hover:bg-raised rounded-lg transition-colors duration-200 cursor-pointer";
const NAV_ITEM_CLASS = `${NAV_ITEM_BASE} text-muted`;
// Current page: brighter label on a raised chip, icon in the accent.
const NAV_ITEM_ACTIVE_CLASS = `${NAV_ITEM_BASE} text-fg bg-raised`;

// compact: desktop bar between lg and xl shows icons only; the label stays
// for screen readers and comes back at xl, where the full bar fits.
function NavItemContent({ icon, children, compact = false, active = false }) {
  return (
    <>
      <span className={`flex-shrink-0 ${active ? "text-accent" : ""}`}>
        {icon}
      </span>
      {compact ? (
        <>
          <span className="sr-only xl:hidden">{children}</span>
          <span className="hidden xl:inline ml-2 font-medium whitespace-nowrap">
            {children}
          </span>
        </>
      ) : (
        <span className="ml-2 font-medium whitespace-nowrap">{children}</span>
      )}
    </>
  );
}

// Navigation entry: a real link, so it can be opened in a new tab.
function NavItem({ to, icon, children, onClick, compact = false }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        isActive ? NAV_ITEM_ACTIVE_CLASS : NAV_ITEM_CLASS
      }
      onClick={onClick}
      title={compact ? children : undefined}
    >
      {({ isActive }) => (
        <NavItemContent icon={icon} compact={compact} active={isActive}>
          {children}
        </NavItemContent>
      )}
    </NavLink>
  );
}

// Action entry styled like a navigation item (e.g. logging out).
function NavButton({ icon, children, onClick, className = "", compact = false }) {
  return (
    <button
      type="button"
      className={`${NAV_ITEM_CLASS} ${className}`.trim()}
      onClick={onClick}
      title={compact ? children : undefined}
    >
      <NavItemContent icon={icon} compact={compact}>
        {children}
      </NavItemContent>
    </button>
  );
}

function Header() {
  const userId = useAuthStore((state) => state.userId);
  const isLoggedIn = useAuthStore((state) => Boolean(state.token));
  const isAdmin = useAuthStore((state) => state.isAdmin);
  const logoutWithApi = useAuthStore((state) => state.logoutWithApi);
  const cartItems = useCartStore((state) => state.items);
  const clearCartStore = useCartStore((state) => state.clearCart);
  const favoriteItems = useFavoritesStore((state) => state.items);
  const clearFavoritesStore = useFavoritesStore(
    (state) => state.clearFavorites,
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminDropdownOpen, setAdminDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const navigate = useNavigate();
  const isAdminPage = useLocation().pathname.startsWith("/adm");

  const handleLogout = () => {
    logoutWithApi();
    // Clear cart and favorites stores on logout to prevent stale data
    clearCartStore();
    clearFavoritesStore();
    Swal.fire({
      position: "center",
      icon: "success",
      title: "Sesión cerrada",
      showConfirmButton: false,
      timer: 1500,
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/productos?search=${encodeURIComponent(searchTerm.trim())}`);
      setSearchTerm("");
    }
  };

  // Scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setAdminDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Sync cart and favorites from backend on login, logout and user switch.
  // Depends on whether there is a session, not on the token value, so a
  // token rotation does not refetch.
  useEffect(() => {
    if (isLoggedIn && userId) {
      // Each helper syncs its own store
      Promise.all([
        fetchCartProducts(userId),
        fetchFavoriteProducts(userId),
      ]).catch(() => {});
    }
  }, [userId, isLoggedIn]);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
      {/* Glassmorphism Nav */}
      <nav
        className={`
          relative
          transition-all duration-300
          ${
            isScrolled
              ? "bg-canvas/95 backdrop-blur-xl border-b border-line"
              : "bg-canvas/80 backdrop-blur-sm border-b border-transparent"
          }
        `}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link to="/" className="flex-shrink-0 group">
              <img
                src={visual}
                alt="Visual Detailing"
                className={`h-12 lg:h-16 transition-transform duration-300 group-hover:scale-105 ${isScrolled ? "h-10 lg:h-12" : ""}`}
              />
            </Link>

            {/* Desktop Navigation - Center */}
            <div className="hidden lg:flex items-center space-x-1">
              <NavItem compact to="/" icon={<Home className="w-6 h-6" />}>
                Inicio
              </NavItem>
              <NavItem compact to="/productos" icon={<Grid className="w-6 h-6" />}>
                Productos
              </NavItem>
              <NavItem compact to="/ubicacion" icon={<Location className="w-6 h-6" />}>
                Ubicación
              </NavItem>
              <NavItem compact to="/contactanos" icon={<Contact className="w-6 h-6" />}>
                Contacto
              </NavItem>

              {isLoggedIn ? (
                <>
                  <NavButton
                    compact
                    onClick={() => {
                      handleLogout();
                      navigate("/");
                    }}
                    icon={<Logout className="w-6 h-6" />}
                  >
                    Cerrar Sesión
                  </NavButton>
                  {isAdmin && (
                    <div className="relative" ref={dropdownRef}>
                      <button
                        className={isAdminPage ? NAV_ITEM_ACTIVE_CLASS : NAV_ITEM_CLASS}
                        onClick={() => setAdminDropdownOpen(!adminDropdownOpen)}
                      >
                        <Settings
                          className={`w-6 h-6 ${isAdminPage ? "text-accent" : ""}`}
                        />
                        <span className="sr-only xl:hidden">Admin</span>
                        <span className="hidden xl:inline ml-2 font-medium">Admin</span>
                        <ChevronDown
                          className={`w-4 h-4 ml-1 transition-transform ${adminDropdownOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                      {/* Admin Dropdown */}
                      <div
                        className={`absolute right-0 mt-2 w-52 bg-surface border border-line rounded-xl shadow-xl shadow-black/40 overflow-hidden z-50 transition-all ${adminDropdownOpen ? "opacity-100 visible" : "opacity-0 invisible"}`}
                      >
                        <Link
                          to="/adm/dashboard"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Package className="w-5 h-5 mr-2" />
                          Dashboard
                        </Link>
                        <Link
                          to="/adm/pedidos"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Dollar className="w-5 h-5 mr-2" />
                          Pedidos
                        </Link>
                        <Link
                          to="/adm/productos"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Grid className="w-5 h-5 mr-2" />
                          Productos
                        </Link>
                        <Link
                          to="/adm/usuarios"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Users className="w-5 h-5 mr-2" />
                          Usuarios
                        </Link>
                        <Link
                          to="/adm/taxonomia"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Tag className="w-5 h-5 mr-2" />
                          Marcas y Categorías
                        </Link>
                        <Link
                          to="/adm/vendedores"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Users className="w-5 h-5 mr-2" />
                          Vendedores
                        </Link>
                        <Link
                          to="/adm/resumen"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Dollar className="w-5 h-5 mr-2" />
                          Resumen del día
                        </Link>
                        <Link
                          to="/adm/entregas"
                          className="flex items-center px-4 py-3 text-muted hover:text-fg hover:bg-raised transition-colors"
                          onClick={() => setAdminDropdownOpen(false)}
                        >
                          <Location className="w-5 h-5 mr-2" />
                          Pedidos y envíos
                        </Link>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <NavItem compact to="/login" icon={<User className="w-6 h-6" />}>
                  Iniciar Sesión
                </NavItem>
              )}
            </div>

            {/* Right Side - Actions */}
            <div className="flex items-center space-x-2 lg:space-x-3">
              {/* Search Bar - Desktop */}
              <form
                onSubmit={handleSearchSubmit}
                className="hidden md:flex items-center"
              >
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Buscar productos..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-40 xl:w-48 pl-4 pr-10 py-2 bg-surface border border-line rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    aria-label="Buscar"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-fg transition-colors"
                  >
                    <Search className="w-5 h-5" />
                  </button>
                </div>
              </form>

              {/* Icons */}
              <div className="flex items-center space-x-1">
                {/* Cart */}
                <Link
                  to="/carrito"
                  className="relative p-2.5 bg-accent text-on-accent hover:bg-accent-hover rounded-lg transition-colors"
                >
                  <ShoppingCart className="w-6 h-6" />
                  {cartItems.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 bg-fg text-canvas text-xs font-semibold flex items-center justify-center rounded-full">
                      {cartItems.reduce(
                        (acc, item) => acc + (item.quantity || 1),
                        0,
                      ) > 9
                        ? "9+"
                        : cartItems.reduce(
                            (acc, item) => acc + (item.quantity || 1),
                            0,
                          )}
                    </span>
                  )}
                </Link>

                {/* Favorites */}
                <Link
                  to="/favoritos"
                  className="relative p-2.5 text-fg border border-line hover:bg-raised rounded-lg transition-colors"
                >
                  <Heart className="w-6 h-6" />
                  {favoriteItems.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 bg-fg text-canvas text-xs font-semibold flex items-center justify-center rounded-full">
                      {favoriteItems.length > 9 ? "9+" : favoriteItems.length}
                    </span>
                  )}
                </Link>

                {/* Profile - Only when logged in */}
                {isLoggedIn && (
                  <Link
                    to="/perfil"
                    className="p-2.5 text-fg border border-line hover:bg-raised rounded-lg transition-colors"
                  >
                    <User className="w-6 h-6" />
                  </Link>
                )}
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-2.5 text-fg hover:bg-raised rounded-lg transition-colors"
              >
                {mobileMenuOpen ? (
                  <Close className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>

          {/* Payment Info Bar */}
          <div className="hidden lg:flex items-center justify-center py-2 border-t border-line">
            <CreditCard className="w-5 h-5 text-muted" />
            <span className="ml-2 text-sm text-muted">
              Aceptamos todos los medios de pago: Efectivo, Crédito, Débito y
              Mercado Pago
            </span>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        <div
          className={`
            lg:hidden absolute top-full left-0 right-0 bg-canvas/98 backdrop-blur-xl border-t border-line transition-all duration-300 overflow-hidden
            ${mobileMenuOpen ? "max-h-screen opacity-100" : "max-h-0 opacity-0"}
          `}
          // Keep the collapsed menu out of the tab order (React 18 needs a string for inert)
          inert={mobileMenuOpen ? undefined : ""}
        >
          <div className="px-4 py-4 space-y-2">
            {/* Mobile Search */}
            <form onSubmit={handleSearchSubmit} className="mb-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Buscar productos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-surface border border-line rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <Search className="w-5 h-5" />
                </span>
              </div>
            </form>

            <NavItem
              to="/"
              icon={<Home className="w-6 h-6" />}
              onClick={() => setMobileMenuOpen(false)}
            >
              Inicio
            </NavItem>
            <NavItem
              to="/productos"
              icon={<Grid className="w-6 h-6" />}
              onClick={() => setMobileMenuOpen(false)}
            >
              Productos
            </NavItem>
            <NavItem
              to="/ubicacion"
              icon={<Location className="w-6 h-6" />}
              onClick={() => setMobileMenuOpen(false)}
            >
              Ubicación
            </NavItem>
            <NavItem
              to="/contactanos"
              icon={<Contact className="w-6 h-6" />}
              onClick={() => setMobileMenuOpen(false)}
            >
              Contacto
            </NavItem>

            <div className="border-t border-line my-2" />

            {isLoggedIn ? (
              <>
                <NavButton
                  className="w-full"
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                    navigate("/");
                  }}
                  icon={<Logout className="w-6 h-6" />}
                >
                  Cerrar Sesión
                </NavButton>
                {isAdmin && (
                  <>
                    <div className="border-t border-line my-2" />
                    <div className="px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">
                      Panel Admin
                    </div>
                    <NavItem
                      to="/adm/dashboard"
                      icon={<Package className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Dashboard
                    </NavItem>
                    <NavItem
                      to="/adm/pedidos"
                      icon={<Dollar className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Pedidos
                    </NavItem>
                    <NavItem
                      to="/adm/productos"
                      icon={<Grid className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Productos
                    </NavItem>
                    <NavItem
                      to="/adm/usuarios"
                      icon={<Users className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Usuarios
                    </NavItem>
                    <NavItem
                      to="/adm/taxonomia"
                      icon={<Tag className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Marcas y Categorías
                    </NavItem>
                    <NavItem
                      to="/adm/resumen"
                      icon={<Dollar className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Resumen del día
                    </NavItem>
                    <NavItem
                      to="/adm/entregas"
                      icon={<Location className="w-5 h-5" />}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Pedidos y envíos
                    </NavItem>
                  </>
                )}
              </>
            ) : (
              <NavItem
                to="/login"
                icon={<User className="w-6 h-6" />}
                onClick={() => setMobileMenuOpen(false)}
              >
                Iniciar Sesión
              </NavItem>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

export default Header;
