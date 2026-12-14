import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../../lib/api";
import Swal from "sweetalert2";
import useAuthStore from "../../../stores/useAuthStore";
import {
  Package,
  Dollar,
  Clock,
  Check,
  Close,
  ArrowLeft,
  Users,
  Exclamation,
  Tag,
} from "../../../components/common/Icons";

function AdminDashboard() {
  const token = useAuthStore((state) => state.token);
  const isAdmin = useAuthStore((state) => state.isAdmin);

  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch dashboard data
  useEffect(() => {
    if (!token || !isAdmin) return;

    const fetchDashboardData = async () => {
      try {
        // Fetch full stats (includes stock and users) and recent orders in parallel
        const [statsRes, recentRes] = await Promise.all([
          api.get("/api/admin/estadisticas"),
          api.get("/api/admin/pedidos/recent?limit=5"),
        ]);

        setStats(statsRes.data.data);
        setRecentOrders(recentRes.data.data.pedidos || []);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "No se pudieron cargar los datos del dashboard",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [token, isAdmin]);

  const getStatusBadge = (estado) => {
    const statusConfig = {
      Pendiente: {
        class: "bg-amber-500/15 text-amber-400 border-amber-500/30",
        icon: <Clock className="w-4 h-4" />,
      },
      Completado: {
        class: "bg-green-500/15 text-green-400 border-green-500/30",
        icon: <Check className="w-4 h-4" />,
      },
      Cancelado: {
        class: "bg-red-500/15 text-red-400 border-red-500/30",
        icon: <Close className="w-4 h-4" />,
      },
    };

    const config = statusConfig[estado] || statusConfig.Pendiente;

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.class}`}
      >
        {config.icon}
        {estado}
      </span>
    );
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(value || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas pt-20 lg:pt-24 flex items-center justify-center">
        <div className="text-muted">Cargando dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold text-fg">
                  Panel de Administración
                </h1>
                <p className="text-muted mt-1">
                  Resumen de pedidos y estadísticas
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Total Pedidos */}
          <div className="bg-surface border border-line rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Total Pedidos</p>
                <p className="text-2xl font-bold text-fg">
                  {stats?.pedidos?.total || 0}
                </p>
              </div>
            </div>
          </div>

          {/* Pendientes */}
          <div className="bg-surface border border-line rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Pendientes</p>
                <p className="text-2xl font-bold text-fg">
                  {stats?.pedidos?.pendientes || 0}
                </p>
              </div>
            </div>
          </div>

          {/* Completados */}
          <div className="bg-surface border border-line rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Check className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Completados</p>
                <p className="text-2xl font-bold text-fg">
                  {stats?.pedidos?.completados || 0}
                </p>
              </div>
            </div>
          </div>

          {/* Productos Sin Stock */}
          <div className="bg-surface border border-line rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Exclamation className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Sin Stock</p>
                <p className="text-2xl font-bold text-fg">
                  {stats?.stock?.productosSinStock || 0}
                </p>
              </div>
            </div>
          </div>

          {/* Total Usuarios */}
          <div className="bg-surface border border-line rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Usuarios</p>
                <p className="text-2xl font-bold text-fg">
                  {stats?.usuarios?.total || 0}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Revenue Card (separate row) */}
        <div className="mt-4">
          <div className="bg-surface border border-line rounded-xl p-4 max-w-md">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Dollar className="w-6 h-6" />
              </div>
              <div>
                <p className="text-muted text-xs">Ingresos Totales</p>
                <p className="text-2xl font-bold text-fg">
                  {formatCurrency(stats?.ventas?.total)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/adm/pedidos"
            className="flex items-center justify-center gap-2 bg-raised hover:bg-line border border-line-strong hover:border-accent/40 text-fg py-3 px-4 rounded-lg transition-colors"
          >
            <Package className="w-5 h-5" />
            <span className="font-medium">Ver Pedidos</span>
          </Link>
          <Link
            to="/adm/productos"
            className="flex items-center justify-center gap-2 bg-raised hover:bg-line border border-line-strong hover:border-accent/40 text-fg py-3 px-4 rounded-lg transition-colors"
          >
            <Package className="w-5 h-5" />
            <span className="font-medium">Productos</span>
          </Link>
          <Link
            to="/adm/usuarios"
            className="flex items-center justify-center gap-2 bg-raised hover:bg-line border border-line-strong hover:border-accent/40 text-fg py-3 px-4 rounded-lg transition-colors"
          >
            <Users className="w-5 h-5" />
            <span className="font-medium">Usuarios</span>
          </Link>
          <Link
            to="/adm/productos/create"
            className="flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-on-accent py-3 px-4 rounded-lg transition-colors"
          >
            <Package className="w-5 h-5" />
            <span className="font-medium">Nuevo Producto</span>
          </Link>
          <Link
            to="/adm/taxonomia"
            className="flex items-center justify-center gap-2 bg-raised hover:bg-line border border-line-strong hover:border-accent/40 text-fg py-3 px-4 rounded-lg transition-colors"
          >
            <Tag className="w-5 h-5" />
            <span className="font-medium">Marcas y Categorías</span>
          </Link>
        </div>

        {/* Recent Orders */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-fg">Pedidos Recientes</h2>
              <div className="mt-2 w-10 h-0.5 bg-accent rounded-full" aria-hidden="true" />
            </div>
            <Link
              to="/adm/pedidos"
              className="text-accent hover:text-accent-hover text-sm font-medium"
            >
              Ver todos →
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-12 text-center">
              <Package className="w-12 h-12 text-muted mx-auto mb-4" />
              <p className="text-muted">No hay pedidos recientes</p>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-raised border-b border-line">
                    <tr>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        #
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Usuario
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Productos
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Estado
                      </th>
                      <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                        Fecha
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recentOrders.map((pedido, index) => (
                      <tr
                        key={pedido._id}
                        className="hover:bg-raised transition-all duration-200"
                      >
                        <td className="px-4 py-3.5">
                          <span className="text-muted text-sm">
                            {pedido.numeroPedido || index + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-fg font-medium">
                            {pedido.usuario?.email || "Usuario"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-muted">
                            {pedido.productos?.length || 0} producto
                            {pedido.productos?.length !== 1 ? "s" : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {getStatusBadge(pedido.estado)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-muted text-sm">
                            {formatDate(pedido.createdAt)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
