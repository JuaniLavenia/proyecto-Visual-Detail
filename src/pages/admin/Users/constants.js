export const ROLES = [
  { value: "minorista", label: "Minorista", color: "bg-blue-500/15 text-blue-400" },
  { value: "mayorista", label: "Mayorista", color: "bg-green-500/15 text-green-400" },
  { value: "admin", label: "Administrador", color: "bg-raised text-fg border border-line-strong" },
  { value: "sucursal", label: "Local (modo venta)", color: "bg-purple-500/15 text-purple-400" },
];

export const getRoleLabel = (role) =>
  ROLES.find((r) => r.value === role)?.label || role;

export const SELF_ACTION_HINT =
  "No podés cambiar tu propio rol, desactivar ni eliminar tu cuenta.";
