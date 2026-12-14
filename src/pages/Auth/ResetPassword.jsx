import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { Eye, EyeOff, Spinner, ArrowLeft } from "../../components/common/Icons";
import {
  resetPassword,
  isRateLimitError,
  isInvalidResetLinkError,
  RATE_LIMIT_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
} from "../../lib/auth-api";
import "./index.css";

const INVALID_LINK_MESSAGES = {
  RESET_TOKEN_EXPIRED:
    "El link para restablecer tu contraseña venció. Pedí uno nuevo.",
  INVALID_RESET_TOKEN:
    "El link para restablecer tu contraseña no es válido o ya fue usado. Pedí uno nuevo.",
};

const FORM_FIELDS = ["password", "password_confirmation"];

// Backend VALIDATION_ERROR details for the form fields, as { field: message },
// or null when none of them refer to a form field.
const getFieldErrors = (err) => {
  const fieldErrors = {};
  for (const detail of err?.details || []) {
    if (FORM_FIELDS.includes(detail?.field) && !fieldErrors[detail.field]) {
      fieldErrors[detail.field] = detail.message;
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
};

const inputClass = (hasError) =>
  `w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors pr-12 ${
    hasError ? "border-red-500" : "border-line"
  }`;

function ResetPassword() {
  const { id } = useParams();
  // The token comes as a query param: JWTs contain dots, which breaks the
  // SPA fallback when used as the last path segment.
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: "", password_confirmation: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [invalidLinkMessage, setInvalidLinkMessage] = useState(
    token ? null : INVALID_LINK_MESSAGES.INVALID_RESET_TOKEN
  );

  const validate = () => {
    const newErrors = {};
    const { password, password_confirmation } = form;
    if (!password) newErrors.password = "La contraseña es requerida";
    else if (
      password.length < PASSWORD_MIN_LENGTH ||
      password.length > PASSWORD_MAX_LENGTH
    )
      newErrors.password = `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`;
    if (!password_confirmation)
      newErrors.password_confirmation = "Confirmá tu contraseña";
    else if (password !== password_confirmation)
      newErrors.password_confirmation = "Las contraseñas no coinciden";
    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const data = await resetPassword(
        id,
        token,
        form.password,
        form.password_confirmation,
      );
      await Swal.fire({
        icon: "success",
        title: "¡Listo!",
        text: data?.message || "Contraseña restablecida. Ya podés iniciar sesión.",
      });
      navigate("/login", { replace: true });
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (isInvalidResetLinkError(err)) {
        setInvalidLinkMessage(INVALID_LINK_MESSAGES[err.code]);
      } else if (fieldErrors) {
        // The backend rejected the password or its confirmation: show the
        // messages under their fields.
        setErrors(fieldErrors);
      } else if (err?.status === 400) {
        // Password is validated client-side, so a bare 400 means a malformed link.
        setInvalidLinkMessage(INVALID_LINK_MESSAGES.INVALID_RESET_TOKEN);
      } else {
        Swal.fire({
          icon: "error",
          title: "No se pudo guardar la contraseña",
          text: isRateLimitError(err)
            ? RATE_LIMIT_MESSAGE
            : err?.code === "USER_INACTIVE"
              ? "Tu cuenta está desactivada. Contactá a un administrador."
              : "Intentá de nuevo más tarde.",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleButton = (
    <button
      type="button"
      onClick={() => setShowPassword(!showPassword)}
      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg transition-colors"
    >
      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
    </button>
  );

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-36 pb-12 flex items-center justify-center px-4">
      <div className="fixed inset-0 bg-canvas/90" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-fg">Nueva contraseña</h1>
          <div className="w-12 h-1 bg-accent mx-auto mt-3 rounded-full" aria-hidden="true" />
          <p className="text-muted mt-2">
            Elegí una contraseña nueva para tu cuenta
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-8">
          {invalidLinkMessage ? (
            <div className="space-y-6 text-center">
              <p className="text-fg" role="alert">
                {invalidLinkMessage}
              </p>
              <Link
                to="/recuperar"
                className="block w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200"
              >
                Pedir un link nuevo
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-muted text-sm mb-2"
                >
                  Nueva contraseña
                </label>
                <div className="relative">
                  <input
                    id="reset-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX_LENGTH}
                    className={inputClass(errors.password)}
                  />
                  {toggleButton}
                </div>
                {errors.password && (
                  <p className="text-red-400 text-xs mt-1">{errors.password}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-password-confirmation"
                  className="block text-muted text-sm mb-2"
                >
                  Confirmar contraseña
                </label>
                <input
                  id="reset-password-confirmation"
                  type={showPassword ? "text" : "password"}
                  name="password_confirmation"
                  value={form.password_confirmation}
                  onChange={handleChange}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  className={inputClass(errors.password_confirmation)}
                />
                {errors.password_confirmation && (
                  <p className="text-red-400 text-xs mt-1">
                    {errors.password_confirmation}
                  </p>
                )}
                <p className="text-muted text-xs mt-2">
                  Entre {PASSWORD_MIN_LENGTH} y {PASSWORD_MAX_LENGTH} caracteres
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Spinner className="w-5 h-5" />
                    Guardando...
                  </>
                ) : (
                  "Guardar contraseña"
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

export default ResetPassword;
