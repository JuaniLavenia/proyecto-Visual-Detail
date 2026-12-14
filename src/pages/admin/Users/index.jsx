import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import useAuthStore from "../../../stores/useAuthStore";
import {
  Users,
  UserCheck,
  ShoppingCart,
  ArrowLeft,
  Plus,
  Spinner,
  Search,
} from "../../../components/common/Icons";
import Pagination from "../../../components/common/Pagination";
import { sendPasswordResetLink } from "../../../lib/auth-api";
import {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  isUserActive,
} from "../../../lib/users-api";
import UserFormModal from "./UserFormModal";
import UserRowActions from "./UserRowActions";
import { ROLES, getRoleLabel, SELF_ACTION_HINT } from "./constants";
import { getUserErrorMessage, isUserNotFoundError } from "./user-errors";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;

const escapeHtml = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

// Plain-text label for SweetAlert `text` (never interpolated into `html`).
const describeUser = (user) =>
  user.name ? `${user.name} (${user.email})` : user.email;

const STATUS_OPTIONS = [
  { value: "", label: "Todos los estados" },
  { value: "active", label: "Activos" },
  { value: "inactive", label: "Inactivos" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Más recientes" },
  { value: "email", label: "Email (A-Z)" },
];

const SELECT_CLASS =
  "bg-raised text-fg px-3 py-2 rounded-lg border border-line focus:outline-none focus:border-accent disabled:opacity-50 text-sm";

function KpiCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="min-w-0 bg-surface border border-line rounded-xl p-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${accent.bg} ${accent.text}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <p className="text-muted text-xs">{label}</p>
          <p className={`text-xl font-bold ${accent.value}`}>{value ?? "-"}</p>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ user }) {
  const active = isUserActive(user);
  return (
    <span
      className={`px-2 py-1 rounded-full text-xs font-medium border ${
        active
          ? "bg-green-500/15 text-green-400 border-green-500/30"
          : "bg-raised text-muted border-line"
      }`}
    >
      {active ? "Activo" : "Inactivo"}
    </span>
  );
}

function UserIdentity({ user, avatarSize = "w-10 h-10" }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`${avatarSize} rounded-full bg-raised flex items-center justify-center flex-shrink-0`}
      >
        <span className="text-fg font-medium text-sm">
          {(user.name || user.email)?.charAt(0).toUpperCase()}
        </span>
      </div>
      <div className="min-w-0">
        {user.name && (
          <p className="text-fg font-medium truncate max-w-xs">
            {user.name}
          </p>
        )}
        <p
          className={`truncate max-w-xs ${
            user.name ? "text-muted text-sm" : "text-fg font-medium"
          }`}
        >
          {user.email}
        </p>
      </div>
    </div>
  );
}

function UsersAdmin() {
  const token = useAuthStore((state) => state.token);
  const isAdmin = useAuthStore((state) => state.isAdmin);
  const userId = useAuthStore((state) => state.userId);

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("newest");

  const [busyId, setBusyId] = useState(null);
  const [sendingLink, setSendingLink] = useState(null);
  const [modal, setModal] = useState(null); // null | { mode: 'create' } | { mode: 'edit', user }
  const [saving, setSaving] = useState(false);

  const isSelf = (user) => Boolean(userId) && String(user._id) === String(userId);

  // Debounce the search box; a new term always starts at page 1.
  useEffect(() => {
    const term = searchInput.trim();
    if (term === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(term);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    if (!token || !isAdmin) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    listUsers(
      {
        page,
        limit: PAGE_SIZE,
        search,
        role: roleFilter,
        status: statusFilter,
        sort,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        // A deletion or filter change can leave us past the last page: move
        // back without rendering the empty page in between.
        const totalPages = result.pagination?.totalPages || 1;
        if (page > totalPages) {
          setPage(totalPages);
          return;
        }
        setUsers(result.users);
        setPagination(result.pagination);
        setCounts(result.counts);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Error fetching users:", error);
        setLoadError(error?.message || "No se pudieron cargar los usuarios");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    token,
    isAdmin,
    page,
    search,
    roleFilter,
    statusFilter,
    sort,
    reloadKey,
  ]);

  const reload = () => setReloadKey((key) => key + 1);

  const handleFilterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const hasFilters = Boolean(search || roleFilter || statusFilter);

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setRoleFilter("");
    setStatusFilter("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    const totalPages = pagination?.totalPages || 1;
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showSuccess = (title, text) =>
    Swal.fire({
      icon: "success",
      title,
      text,
      timer: 1800,
      showConfirmButton: false,
    });

  const showUserError = (error, title, fallback) => {
    console.error(`${title}:`, error);
    // The user was deleted elsewhere: the current page is stale.
    if (isUserNotFoundError(error)) reload();
    return Swal.fire({
      icon: "error",
      title,
      text: getUserErrorMessage(error, fallback),
    });
  };

  // Runs one row mutation; on success refetches the page (and the KPIs).
  const runRowMutation = async (user, request, success, failure) => {
    setBusyId(user._id);
    try {
      await request();
      showSuccess(success.title, success.text);
      reload();
      return true;
    } catch (error) {
      showUserError(error, failure.title, failure.fallback);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const setUserActive = (user, isActive) =>
    runRowMutation(
      user,
      () => updateUser(user._id, { isActive }),
      {
        title: isActive ? "Usuario activado" : "Usuario desactivado",
        text: isActive
          ? "El usuario puede volver a iniciar sesión."
          : "Se cerró su sesión y ya no puede iniciar sesión.",
      },
      {
        title: isActive ? "No se pudo activar" : "No se pudo desactivar",
        fallback: "No se pudo actualizar el estado del usuario",
      },
    );

  // The <select> is controlled by user.role, so a cancelled confirmation
  // (or a failed request) leaves it showing the current role.
  const handleRoleChange = async (user, newRole) => {
    if (newRole === user.role) return;
    const roleLabel = getRoleLabel(newRole);
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Cambiar rol?",
      text: `${describeUser(user)} pasará a ser ${roleLabel}. Se cerrará su sesión y deberá volver a iniciarla.`,
      showCancelButton: true,
      confirmButtonText: "Cambiar rol",
      cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;

    await runRowMutation(
      user,
      () => updateUser(user._id, { role: newRole }),
      { title: "Rol actualizado", text: `El usuario ahora es ${roleLabel}` },
      { title: "No se pudo cambiar el rol", fallback: "No se pudo actualizar el rol" },
    );
  };

  const handleToggleActive = async (user) => {
    const active = isUserActive(user);
    const { isConfirmed } = await Swal.fire({
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      ...(active
        ? {
            icon: "warning",
            title: "¿Desactivar usuario?",
            text: `${describeUser(user)} no podrá iniciar sesión y se cerrará su sesión actual. Podés reactivarlo cuando quieras.`,
            confirmButtonText: "Desactivar",
            customClass: { confirmButton: "swal-danger" },
          }
        : {
            icon: "question",
            title: "¿Activar usuario?",
            text: `${describeUser(user)} podrá volver a iniciar sesión.`,
            confirmButtonText: "Activar",
          }),
    });
    if (!isConfirmed) return;
    await setUserActive(user, !active);
  };

  const offerDeactivation = async (user) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "No se puede eliminar",
      text: `${getUserErrorMessage({ code: "USER_HAS_ORDERS" })} Al desactivarlo se cierra su sesión y no podrá iniciar sesión.`,
      showCancelButton: true,
      confirmButtonText: "Desactivar",
      cancelButtonText: "Cerrar",
      customClass: { confirmButton: "swal-danger" },
    });
    if (isConfirmed) await setUserActive(user, false);
  };

  const handleDelete = async (user) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar usuario?",
      text: `Se eliminará ${describeUser(user)} junto con su carrito y favoritos. Solo se pueden eliminar usuarios sin pedidos; si tiene pedidos, desactivalo. Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: "Eliminar",
      cancelButtonText: "Cancelar",
      customClass: { confirmButton: "swal-danger" },
    });
    if (!isConfirmed) return;

    setBusyId(user._id);
    try {
      await deleteUser(user._id);
      showSuccess("Usuario eliminado");
      reload();
    } catch (error) {
      if (error?.code === "USER_HAS_ORDERS" && isUserActive(user)) {
        setBusyId(null);
        await offerDeactivation(user);
      } else {
        showUserError(
          error,
          "No se pudo eliminar",
          "Ocurrió un error al eliminar el usuario",
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleFormSubmit = async (values) => {
    setSaving(true);
    try {
      if (modal.mode === "edit") {
        await updateUser(modal.user._id, values);
        setModal(null);
        showSuccess("Usuario actualizado");
      } else {
        const result = await createUser(values);
        setModal(null);
        if (result?.inviteSent) {
          showSuccess(
            "Usuario creado",
            "Usuario creado. Se envió un mail para que defina su contraseña.",
          );
        } else {
          Swal.fire({
            icon: "warning",
            title: "Usuario creado",
            text: "Usuario creado, pero no se pudo enviar el mail. Reenvialo con 'Enviar link de recuperación'.",
          });
        }
      }
      reload();
    } catch (error) {
      // Keep the modal open so the admin can fix the data, unless the
      // edited user no longer exists.
      if (isUserNotFoundError(error)) setModal(null);
      showUserError(
        error,
        "No se pudo guardar",
        "Verificá los datos e intentá de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const getResetLinkErrorMessage = (error) => {
    if (error?.status === 404) return "El usuario ya no existe.";
    if (error?.status === 502 || error?.code === "MAIL_SEND_FAILED")
      return "No pudimos enviar el email. Revisá la configuración de correo e intentá de nuevo más tarde.";
    if (error?.status === 429)
      return "Demasiados intentos. Esperá unos minutos y volvé a intentar.";
    return error?.message || "No se pudo enviar el link de recuperación";
  };

  const handleSendResetLink = async (user) => {
    const { isConfirmed } = await Swal.fire({
      icon: "question",
      title: "Enviar link de recuperación",
      html: `Se enviará un link para restablecer la contraseña a:<br/><strong>${escapeHtml(user.email)}</strong>`,
      showCancelButton: true,
      confirmButtonText: "Enviar",
      cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;

    setSendingLink(user._id);
    try {
      const data = await sendPasswordResetLink(user._id);
      Swal.fire({
        icon: "success",
        title: "Link enviado",
        text: data?.message || "Link de recuperación enviado",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Error sending reset link:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: getResetLinkErrorMessage(error),
      });
    } finally {
      setSendingLink(null);
    }
  };

  const renderRowActions = (user, compact) => (
    <UserRowActions
      user={user}
      isSelf={isSelf(user)}
      busy={busyId === user._id}
      sendingLink={sendingLink === user._id}
      compact={compact}
      onEdit={(target) => setModal({ mode: "edit", user: target })}
      onToggleActive={handleToggleActive}
      onDelete={handleDelete}
      onSendResetLink={handleSendResetLink}
    />
  );

  const renderRoleSelect = (user, extraClass = "") => (
    <select
      value={user.role || "minorista"}
      onChange={(e) => handleRoleChange(user, e.target.value)}
      disabled={busyId === user._id || isSelf(user)}
      title={isSelf(user) ? SELF_ACTION_HINT : undefined}
      aria-label={`Cambiar rol de ${user.email}`}
      className={`${SELECT_CLASS} ${extraClass}`}
    >
      {ROLES.map((role) => (
        <option key={role.value} value={role.value}>
          {role.label}
        </option>
      ))}
    </select>
  );

  const getRoleBadge = (role) => {
    const roleObj = ROLES.find((r) => r.value === role) || ROLES[0];
    return (
      <span
        className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${roleObj.color}`}
      >
        {roleObj.label}
      </span>
    );
  };

  const totalUsers = counts?.total ?? pagination?.totalUsers ?? 0;
  const totalPages = pagination?.totalPages || 1;
  const isFirstLoad = loading && !pagination && !loadError;

  const renderResults = () => {
    if (isFirstLoad) {
      return (
        <div className="flex items-center justify-center gap-3 py-20 text-muted">
          <Spinner className="w-5 h-5" />
          Cargando usuarios...
        </div>
      );
    }

    if (loadError) {
      return (
        <div className="text-center py-20" role="alert">
          <h3 className="text-xl font-semibold text-fg mb-2">
            No se pudieron cargar los usuarios
          </h3>
          <p className="text-muted mb-6">{loadError}</p>
          <button
            type="button"
            onClick={reload}
            className="px-4 py-2 rounded-lg bg-accent text-on-accent font-medium hover:bg-accent-hover transition-colors"
          >
            Reintentar
          </button>
        </div>
      );
    }

    if (users.length === 0) {
      return (
        <div className="text-center py-20">
          <div className="text-6xl mb-4">👥</div>
          <h3 className="text-xl font-semibold text-fg mb-2">
            {hasFilters
              ? "No hay usuarios que coincidan con los filtros"
              : "No hay usuarios registrados"}
          </h3>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 px-4 py-2 rounded-lg bg-raised hover:bg-line border border-line-strong text-fg text-sm transition-colors"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      );
    }

    return (
      <div
        className={`transition-opacity ${loading ? "opacity-50 pointer-events-none" : ""}`}
        aria-busy={loading}
      >
        {/* Desktop Table */}
        <div className="hidden lg:block bg-surface border border-line rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-raised border-b border-line">
                <tr>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                    Usuario
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                    Rol
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                    Cambiar rol
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => (
                  <tr
                    key={user._id}
                    className="hover:bg-raised transition-colors duration-200"
                  >
                    <td className="px-4 py-3.5">
                      <UserIdentity user={user} />
                    </td>
                    <td className="px-4 py-3.5">{getRoleBadge(user.role)}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge user={user} />
                    </td>
                    <td className="px-4 py-3.5">
                      {renderRoleSelect(user, "min-w-[140px]")}
                    </td>
                    <td className="px-4 py-3.5">
                      {renderRowActions(user, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="lg:hidden grid gap-4">
          {users.map((user) => (
            <div
              key={user._id}
              className="min-w-0 bg-surface border border-line rounded-xl p-4"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <UserIdentity user={user} avatarSize="w-12 h-12" />
                <StatusBadge user={user} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-muted text-xs mb-1">Rol actual</p>
                  {getRoleBadge(user.role)}
                </div>
                {renderRoleSelect(user)}
              </div>
              {renderRowActions(user, false)}
            </div>
          ))}
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={handlePageChange}
          disabled={loading}
          ariaLabel="Paginación de usuarios"
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-24 pb-12">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <Link
                to="/adm/dashboard"
                aria-label="Volver al panel"
                className="p-2 text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-2xl lg:text-3xl font-bold text-fg">
                  Administración de Usuarios
                </h1>
                <p className="text-muted mt-1">
                  {totalUsers} usuario{totalUsers !== 1 ? "s" : ""} registrado
                  {totalUsers !== 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModal({ mode: "create" })}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-on-accent font-semibold hover:bg-accent-hover transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nuevo usuario
            </button>
          </div>

          {/* KPI Cards (server-side counts, independent of filters) */}
          <div className="mt-6 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <KpiCard
              icon={Users}
              label="Total Usuarios"
              value={counts?.total}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-fg",
              }}
            />
            <KpiCard
              icon={UserCheck}
              label="Activos"
              value={counts?.active}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-green-400",
              }}
            />
            <KpiCard
              icon={Users}
              label="Inactivos"
              value={counts?.inactive}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-fg",
              }}
            />
            <KpiCard
              icon={Users}
              label="Minoristas"
              value={counts?.minoristas}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-fg",
              }}
            />
            <KpiCard
              icon={Users}
              label="Mayoristas"
              value={counts?.mayoristas}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-fg",
              }}
            />
            <KpiCard
              icon={ShoppingCart}
              label="Admins"
              value={counts?.admins}
              accent={{
                bg: "bg-accent/10",
                text: "text-accent",
                value: "text-fg",
              }}
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="mb-6 flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por email o nombre..."
              aria-label="Buscar usuarios por email o nombre"
              className="w-full bg-raised text-fg pl-9 pr-3 py-2 rounded-lg border border-line focus:outline-none focus:border-accent text-sm placeholder:text-muted"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={roleFilter}
              onChange={handleFilterChange(setRoleFilter)}
              aria-label="Filtrar por rol"
              className={SELECT_CLASS}
            >
              <option value="">Todos los roles</option>
              {ROLES.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={handleFilterChange(setStatusFilter)}
              aria-label="Filtrar por estado"
              className={SELECT_CLASS}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={handleFilterChange(setSort)}
              aria-label="Ordenar usuarios"
              className={SELECT_CLASS}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {renderResults()}
      </div>

      {modal && (
        <UserFormModal
          key={modal.mode === "edit" ? modal.user._id : "create"}
          mode={modal.mode}
          user={modal.mode === "edit" ? modal.user : null}
          isSelf={modal.mode === "edit" && isSelf(modal.user)}
          saving={saving}
          onCancel={() => setModal(null)}
          onSubmit={handleFormSubmit}
        />
      )}
    </div>
  );
}

export default UsersAdmin;
