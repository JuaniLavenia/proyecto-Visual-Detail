import { Suspense, lazy, useEffect } from 'react';
import {
  Routes,
  Route,
  Navigate,
  matchPath,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import LoadingSpinner from './components/common/LoadingSpinner';
import ErrorBoundary from './components/common/ErrorBoundary';
import { AdminRoute, AuthRoute } from './components/routing/RouteGuards';
import { toast } from './components/common/SimpleDialog';
import useAuthStore, { syncAuthAcrossTabs } from './stores/useAuthStore';
import useCartStore from './stores/useCartStore';
import useFavoritesStore from './stores/useFavoritesStore';
import usePosStore from './stores/usePosStore';
import {
  onAuthTokenRefreshed,
  offAuthTokenRefreshed,
  SessionEndReasons,
} from './lib/api';

// Shown when the session ends without the user logging out.
const FORCED_LOGOUT_MESSAGES = {
  [SessionEndReasons.EXPIRED]: 'Tu sesión expiró. Iniciá sesión nuevamente.',
  [SessionEndReasons.INACTIVE]:
    'Tu cuenta está desactivada. Contactá a un administrador.',
};

// Lazy loading de todas las páginas
const HomePage = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Auth'));
const ForgotPassword = lazy(() => import('./pages/Auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/Auth/ResetPassword'));
const Products = lazy(() => import('./pages/Products'));
const ProductModalRoute = lazy(() => import('./pages/ProductDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Contact = lazy(() => import('./pages/Contact'));
const LocationPage = lazy(() => import('./pages/Location'));
const Profile = lazy(() => import('./pages/Profile'));
const AdminProducts = lazy(() => import('./pages/admin/Products'));
const ProductEdit = lazy(() => import('./pages/admin/Products/ProductEdit'));
const ProductCreate = lazy(() => import('./pages/admin/Products/ProductCreate'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminTaxonomy = lazy(() => import('./pages/admin/Taxonomy'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminOrders = lazy(() => import('./pages/admin/Orders'));
const AdminSellers = lazy(() => import('./pages/admin/Sellers'));
const AdminSalesSummary = lazy(() => import('./pages/admin/SalesSummary'));
const AdminOrdersAtStore = lazy(() => import('./pages/admin/OrdersAtStore'));
const PosPage = lazy(() => import('./pages/Pos'));

// Layout components
const Header = lazy(() => import('./components/layout/Header'));
const Footer = lazy(() => import('./components/layout/Footer'));

// Shown under a product modal opened from a direct link
const CATALOG_LOCATION = { pathname: '/productos', search: '', hash: '' };

// Componente de fallback para Suspense
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner size="lg" text="Cargando página..." />
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const isStoreAccount = useAuthStore((state) => Boolean(state.token) && state.role === 'sucursal');

  // Product details open as a modal over the page they were opened from
  // (`backgroundLocation`, set by the product card). A direct visit to a
  // product URL has no background, so the plain catalog is shown under it.
  const backgroundLocation =
    location.state?.backgroundLocation ||
    (matchPath('/productos/:id', location.pathname) ? CATALOG_LOCATION : null);

  // Pick up logins, logouts and token rotations made in other tabs
  useEffect(() => syncAuthAcrossTabs(), []);

  // Sincronizar el store cuando el token se renueva desde el api interceptor
  useEffect(() => {
    const handleTokenRefresh = (token, refreshToken, endReason) => {
      if (token && refreshToken) {
        // Token actualizado exitosamente - sincronizar con el store
        useAuthStore.getState().updateTokens(token, refreshToken);
        return;
      }

      // The API layer ended the session (refresh rejected or account
      // deactivated). Only explain it when this tab still had a session, so
      // repeated failures or anonymous requests do not show the toast.
      const hadSession = !!useAuthStore.getState().token;
      useAuthStore.getState().logout();
      if (!hadSession) return;

      useCartStore.getState().clearCart();
      useFavoritesStore.getState().clearFavorites();
      // The active seller belongs to the session that just ended
      usePosStore.getState().clearSeller();
      toast(
        FORCED_LOGOUT_MESSAGES[endReason] ||
          FORCED_LOGOUT_MESSAGES[SessionEndReasons.EXPIRED],
        'warning',
        5000,
      );
      navigate('/login', { replace: true });
    };

    // Registrar el callback
    onAuthTokenRefreshed(handleTokenRefresh);

    // Cleanup al desmontar
    return () => {
      offAuthTokenRefreshed(handleTokenRefresh);
    };
  }, [navigate]);

  // A store account only uses the sales mode: no shop header, footer or pages
  if (isStoreAccount) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/venta" element={<PosPage />} />
            <Route path="*" element={<Navigate to="/venta" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Header />
        
        <main className="min-h-screen">
          <Routes location={backgroundLocation || location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/productos" element={<Products />} />
            <Route path="/login" element={<Login />} />
            <Route path="/recuperar" element={<ForgotPassword />} />
            <Route path="/reset/:id" element={<ResetPassword />} />
            <Route path="/contactanos" element={<Contact />} />
            <Route path="/ubicacion" element={<LocationPage />} />

            {/* Account pages: require a session */}
            <Route element={<AuthRoute />}>
              <Route path="/carrito" element={<Cart />} />
              <Route path="/favoritos" element={<Favorites />} />
              <Route path="/perfil" element={<Profile />} />
            </Route>

            {/* Admin pages: require an admin session */}
            <Route element={<AdminRoute />}>
              <Route path="/adm/dashboard" element={<AdminDashboard />} />
              <Route path="/adm/pedidos" element={<AdminOrders />} />
              <Route path="/adm/productos" element={<AdminProducts />} />
              <Route path="/adm/productos/edit/:id" element={<ProductEdit />} />
              <Route path="/adm/productos/create" element={<ProductCreate />} />
              <Route path="/adm/usuarios" element={<AdminUsers />} />
              <Route path="/adm/taxonomia" element={<AdminTaxonomy />} />
              <Route path="/adm/vendedores" element={<AdminSellers />} />
              <Route path="/adm/resumen" element={<AdminSalesSummary />} />
              <Route path="/adm/entregas" element={<AdminOrdersAtStore />} />
            </Route>
          </Routes>

          {backgroundLocation && (
            // Own boundary so loading the modal chunk keeps the page visible
            <Suspense fallback={null}>
              <Routes>
                <Route path="/productos/:id" element={<ProductModalRoute />} />
              </Routes>
            </Suspense>
          )}
        </main>
        
        <Footer />
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;