import { Component } from "react";
import { Link } from "react-router-dom";

/**
 * ErrorBoundary - Componente para capturar errores en la aplicación
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Error capturado por ErrorBoundary:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-canvas p-4">
          <div className="bg-surface border border-line rounded-xl p-8 max-w-md text-center">
            <div className="w-16 h-16 bg-red-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-red-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-fg mb-2">
              Algo salió mal
            </h1>
            <p className="text-muted mb-6">
              {this.state.error?.message || "Ha ocurrido un error inesperado"}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={this.handleReset}
                className="min-h-11 px-5 py-2 bg-accent text-on-accent font-semibold rounded-lg hover:bg-accent-hover transition-colors"
              >
                Reintentar
              </button>
              <Link
                to="/"
                className="min-h-11 px-5 py-2 inline-flex items-center border border-line-strong text-fg rounded-lg hover:bg-raised transition-colors"
              >
                Ir al inicio
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
