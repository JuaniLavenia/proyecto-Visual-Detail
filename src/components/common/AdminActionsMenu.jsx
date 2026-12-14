import { useState, useRef, useEffect } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Export, Import, Plus, Users, Tag } from "./Icons";

const defaultActions = [
  {
    key: "export",
    label: "Exportar",
    icon: Export,
    color: "bg-raised hover:bg-line border border-line-strong text-fg",
  },
  {
    key: "import",
    label: "Importar",
    icon: Import,
    color: "bg-raised hover:bg-line border border-line-strong text-fg",
  },
  {
    key: "new",
    label: "Nuevo",
    icon: Plus,
    color: "bg-accent hover:bg-accent-hover text-on-accent",
    href: "/adm/productos/create",
  },
  {
    key: "users",
    label: "Usuarios",
    icon: Users,
    color: "bg-raised hover:bg-line border border-line-strong text-fg",
    href: "/adm/usuarios",
  },
  {
    key: "taxonomy",
    label: "Marcas y Categorías",
    icon: Tag,
    color: "bg-raised hover:bg-line border border-line-strong text-fg",
    href: "/adm/taxonomia",
  },
];

function AdminActionsMenu({ actions = defaultActions, onExport, onImport }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAction = (action) => {
    if (action.onClick) {
      action.onClick();
    }
    setIsOpen(false);
  };

  // Build action handlers
  const getActionHandler = (key) => {
    switch (key) {
      case "export":
        return onExport;
      case "import":
        return onImport;
      default:
        return null;
    }
  };

  return (
    <div className="flex items-center justify-end gap-3" ref={dropdownRef}>
      {/* Desktop: ≥1024px - all buttons expanded */}
      <div className="hidden lg:flex items-center gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          const handler = getActionHandler(action.key);
          if (action.href) {
            return (
              <Link
                key={action.key}
                to={action.href}
                className={`px-4 py-2.5 ${action.color} font-medium rounded-lg transition-colors flex items-center gap-2`}
              >
                <Icon className="w-5 h-5" />
                {action.label}
              </Link>
            );
          }
          return (
            <button
              key={action.key}
              onClick={() => handler && handler()}
              className={`px-4 py-2.5 ${action.color} font-medium rounded-lg transition-colors flex items-center gap-2`}
            >
              <Icon className="w-5 h-5" />
              {action.label}
            </button>
          );
        })}
      </div>

      {/* Tablet: 768px-1023px - 2 visible + "Más" dropdown */}
      <div className="hidden md:flex lg:hidden items-center gap-3">
        {actions.slice(0, 2).map((action) => {
          const Icon = action.icon;
          const handler = getActionHandler(action.key);
          if (action.href) {
            return (
              <Link
                key={action.key}
                to={action.href}
                className={`px-4 py-2.5 ${action.color} font-medium rounded-lg transition-colors flex items-center gap-2`}
              >
                <Icon className="w-5 h-5" />
                {action.label}
              </Link>
            );
          }
          return (
            <button
              key={action.key}
              onClick={() => handler && handler()}
              className={`px-4 py-2.5 ${action.color} font-medium rounded-lg transition-colors flex items-center gap-2`}
            >
              <Icon className="w-5 h-5" />
              {action.label}
            </button>
          );
        })}
        {/* More dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="px-4 py-2.5 bg-raised hover:bg-line border border-line-strong text-fg font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            <span>Más</span>
            <svg
              className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="white"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>
          {isOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-surface border border-line rounded-xl shadow-lg z-50 overflow-hidden">
              {actions.slice(2).map((action) => {
                const Icon = action.icon;
                const handler = getActionHandler(action.key);
                if (action.href) {
                  return (
                    <Link
                      key={action.key}
                      to={action.href}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-muted hover:bg-raised hover:text-fg transition-colors"
                    >
                      <Icon className="w-4 h-4" />
                      {action.label}
                    </Link>
                  );
                }
                return (
                  <button
                    key={action.key}
                    onClick={() => handler && handler()}
                    className="flex items-center gap-2 px-4 py-2.5 text-muted hover:bg-raised hover:text-fg transition-colors w-full"
                  >
                    <Icon className="w-4 h-4" />
                    {action.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile: <768px - only "Más" button */}
      <div className="md:hidden relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="px-4 py-2.5 bg-raised hover:bg-line border border-line-strong text-fg font-medium rounded-lg transition-colors flex items-center gap-2"
        >
          <span>Más</span>
          <svg
            className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="white"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
        {isOpen && (
          <div className="absolute right-0 mt-2 w-48 bg-surface border border-line rounded-xl shadow-lg z-50 overflow-hidden">
            {actions.map((action) => {
              const Icon = action.icon;
              const handler = getActionHandler(action.key);
              if (action.href) {
                return (
                  <Link
                    key={action.key}
                    to={action.href}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-muted hover:bg-raised hover:text-fg transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                    {action.label}
                  </Link>
                );
              }
              return (
                <button
                  key={action.key}
                  onClick={() => handler && handler()}
                  className="flex items-center gap-2 px-4 py-2.5 text-muted hover:bg-raised hover:text-fg transition-colors w-full"
                >
                  <Icon className="w-4 h-4" />
                  {action.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

AdminActionsMenu.propTypes = {
  actions: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      icon: PropTypes.elementType.isRequired,
      color: PropTypes.string,
      href: PropTypes.string,
    }),
  ),
  onExport: PropTypes.func,
  onImport: PropTypes.func,
};

export default AdminActionsMenu;
