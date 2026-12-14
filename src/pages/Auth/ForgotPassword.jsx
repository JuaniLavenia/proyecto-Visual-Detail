import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Spinner, ArrowLeft } from "../../components/common/Icons";
import {
  requestPasswordReset,
  isRateLimitError,
  RATE_LIMIT_MESSAGE,
} from "../../lib/auth-api";
import "./index.css";

const GENERIC_SUCCESS_MESSAGE =
  "Si el email está registrado, te enviamos un link para restablecer tu contraseña.";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      setError("El email es requerido");
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError("Email inválido");
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      const data = await requestPasswordReset(email.trim());
      setSuccessMessage(data?.message || GENERIC_SUCCESS_MESSAGE);
    } catch (err) {
      if (isRateLimitError(err)) {
        setError(RATE_LIMIT_MESSAGE);
      } else if (err?.status === 400) {
        setError("Email inválido");
      } else {
        setError(
          "No pudimos procesar tu solicitud. Intentá de nuevo más tarde.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-36 pb-12 flex items-center justify-center px-4">
      <div className="fixed inset-0 bg-canvas/90" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-fg">
            Recuperar contraseña
          </h1>
          <div className="w-12 h-1 bg-accent mx-auto mt-3 rounded-full" aria-hidden="true" />
          <p className="text-muted mt-2">
            Ingresá tu email y te enviamos un link para restablecerla
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-8">
          {successMessage ? (
            <div className="space-y-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center text-accent">
                <Mail className="w-7 h-7" />
              </div>
              <p className="text-fg" role="status">
                {successMessage}
              </p>
              <p className="text-muted text-sm">
                Revisá también la carpeta de spam. El link vence en 15 minutos.
              </p>
              <Link
                to="/login"
                className="block w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200"
              >
                Volver a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-muted text-sm mb-2"
                >
                  Email
                </label>
                <div className="relative">
                  <input
                    id="forgot-email"
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="tu@email.com"
                    autoComplete="email"
                    className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                      error ? "border-red-500" : "border-line"
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
                    <Mail className="w-5 h-5" />
                  </div>
                </div>
                {error && (
                  <p className="text-red-400 text-xs mt-1" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Spinner className="w-5 h-5" />
                    Enviando...
                  </>
                ) : (
                  "Enviar link"
                )}
              </button>
            </form>
          )}
        </div>

        <div className="text-center mt-6">
          <Link
            to="/login"
            className="text-muted hover:text-muted text-sm transition-colors inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;
