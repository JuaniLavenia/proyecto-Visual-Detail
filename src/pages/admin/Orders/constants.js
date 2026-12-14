export const PAGE_SIZE = 20;
export const SEARCH_DEBOUNCE_MS = 400;
// Same cap as the backend `search` validator.
export const SEARCH_MAX_LENGTH = 100;

export const STATUS_FILTERS = [
  { value: "todos", label: "Todos" },
  { value: "Pendiente", label: "Pendiente" },
  { value: "Completado", label: "Completado" },
  { value: "Cancelado", label: "Cancelado" },
];

// Status changes that close an order ask for confirmation first.
export const STATUS_CONFIRMATIONS = {
  Completado: {
    icon: "question",
    title: "¿Marcar como completado?",
    confirmButtonText: "Completar",
  },
  Cancelado: {
    icon: "warning",
    title: "¿Cancelar pedido?",
    confirmButtonText: "Cancelar pedido",
    customClass: { confirmButton: "swal-danger" },
  },
};
