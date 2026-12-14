import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../lib/api";
import Swal from "sweetalert2";
import useAuthStore from "../../stores/useAuthStore";
import {
  isRateLimitError,
  RATE_LIMIT_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
} from "../../lib/auth-api";
import {
  Mail,
  Eye,
  EyeOff,
  Spinner,
  ArrowLeft,
} from "../../components/common/Icons";
import "./index.css";

/**
 * Message to show for a failed login/register request: the backend's own
 * reason when it gave one, the generic fallback for network errors and 5xx.
 */
function getAuthErrorMessage(err, fallback) {
  if (isRateLimitError(err)) return RATE_LIMIT_MESSAGE;
  if (!err?.status || err.status >= 500) return fallback;
  return err.serverMessage || fallback;
}

/**
 * Maps validation details ([{ field, message }]) onto the form's own fields,
 * so they show inline under each input.
 */
function getFieldErrors(err, formData) {
  const fieldErrors = {};
  (err?.details || []).forEach(({ field, message }) => {
    if (Object.hasOwn(formData, field) && !fieldErrors[field]) {
      fieldErrors[field] = message;
    }
  });
  return fieldErrors;
}

function Login() {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [isLoginForm, setIsLoginForm] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [registerData, setRegisterData] = useState({
    email: "",
    password: "",
    password_confirmation: "",
  });

  const [errors, setErrors] = useState({});

  const validateLogin = () => {
    const newErrors = {};
    if (!loginData.email) newErrors.email = "El email es requerido";
    else if (!/\S+@\S+\.\S+/.test(loginData.email))
      newErrors.email = "Email inválido";
    if (!loginData.password) newErrors.password = "La contraseña es requerida";
    return newErrors;
  };

  const validateRegister = () => {
    const newErrors = {};
    if (!registerData.email) newErrors.email = "El email es requerido";
    else if (!/\S+@\S+\.\S+/.test(registerData.email))
      newErrors.email = "Email inválido";
    if (!registerData.password)
      newErrors.password = "La contraseña es requerida";
    else if (
      registerData.password.length < PASSWORD_MIN_LENGTH ||
      registerData.password.length > PASSWORD_MAX_LENGTH
    )
      newErrors.password = `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`;
    if (!registerData.password_confirmation) {
      newErrors.password_confirmation = "Confirmá tu contraseña";
    } else if (registerData.password !== registerData.password_confirmation) {
      newErrors.password_confirmation = "Las contraseñas no coinciden";
    }
    return newErrors;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const validationErrors = validateLogin();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const res = await api.post("/api/login", loginData);
      // El backend devuelve: { success, data: { userId, accessToken, refreshToken, role, user }, message }
      const { accessToken, userId, role, user, refreshToken } = res.data.data;
      const roleUsuario = user?.role || role || "minorista";
      login(accessToken, refreshToken, userId, roleUsuario, user?.phone);

      Swal.fire({
        position: "center",
        icon: "success",
        title: "¡Bienvenido! Sesión iniciada",
        showConfirmButton: false,
        timer: 1500,
      });

      setLoginData({ email: "", password: "" });
      // A store account only uses the sales mode
      navigate(roleUsuario === "sucursal" ? "/venta" : "/");
    } catch (err) {
      setErrors(getFieldErrors(err, loginData));
      Swal.fire({
        icon: "error",
        title: "Error de autenticación",
        text:
          err?.code === "USER_INACTIVE"
            ? "Tu cuenta está desactivada. Contactá a un administrador."
            : getAuthErrorMessage(err, "Email o contraseña incorrectos"),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const validationErrors = validateRegister();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const res = await api.post("/api/register", registerData);
      const { accessToken, userId, role = "minorista", refreshToken } =
        res.data.data;
      login(accessToken, refreshToken, userId, role);

      Swal.fire({
        position: "center",
        icon: "success",
        title: "¡Registro exitoso! Bienvenido",
        showConfirmButton: false,
        timer: 1500,
      });

      setRegisterData({ email: "", password: "", password_confirmation: "" });
      navigate("/");
    } catch (err) {
      setErrors(getFieldErrors(err, registerData));
      Swal.fire({
        icon: "error",
        title: "Error en el registro",
        text: getAuthErrorMessage(
          err,
          "El email ya está registrado o los datos son inválidos",
        ),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (isLoginForm) {
      setLoginData({ ...loginData, [name]: value });
    } else {
      setRegisterData({ ...registerData, [name]: value });
    }
    // Limpiar error del campo cuando el usuario escribe
    if (errors[name]) {
      setErrors({ ...errors, [name]: null });
    }
  };

  return (
    <div className="min-h-screen bg-canvas pt-20 lg:pt-36 pb-12 flex items-center justify-center px-4">
      {/* Background Pattern */}
      <div className="fixed inset-0 bg-[url('https://cdn.shopify.com/s/files/1/0272/1346/3623/files/DSC6756-Edit_1024x1024.jpg?v=1634901495')] bg-cover bg-center opacity-10" />
      <div className="fixed inset-0 bg-canvas/90" />

      {/* Main Card */}
      <div className="relative w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-fg">
            {isLoginForm ? "Bienvenido de nuevo" : "Crear cuenta"}
          </h1>
          <div className="w-12 h-1 bg-accent mx-auto mt-3 rounded-full" aria-hidden="true" />
          <p className="text-muted mt-2">
            {isLoginForm
              ? "Iniciá sesión para continuar"
              : "Completá tus datos para registrarte"}
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-surface border border-line rounded-xl p-8">
          {/* Tab Switcher */}
          <div className="flex mb-8 bg-raised rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                setIsLoginForm(true);
                setErrors({});
              }}
              className={`flex-1 py-3 min-h-11 rounded-lg text-sm font-medium transition-all duration-200 ${
                isLoginForm
                  ? "bg-fg text-canvas"
                  : "text-muted hover:text-fg"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLoginForm(false);
                setErrors({});
              }}
              className={`flex-1 py-3 min-h-11 rounded-lg text-sm font-medium transition-all duration-200 ${
                !isLoginForm
                  ? "bg-fg text-canvas"
                  : "text-muted hover:text-fg"
              }`}
            >
              Registrarse
            </button>
          </div>

          {isLoginForm ? (
            /* Login Form */
            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    name="email"
                    value={loginData.email}
                    onChange={handleChange}
                    placeholder="tu@email.com"
                    className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                      errors.email ? "border-red-500" : "border-line"
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
                    <Mail className="w-5 h-5" />
                  </div>
                </div>
                {errors.email && (
                  <p className="text-red-400 text-xs mt-1">{errors.email}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={loginData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors pr-12 ${
                      errors.password ? "border-red-500" : "border-line"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-400 text-xs mt-1">{errors.password}</p>
                )}
                <div className="text-right mt-2">
                  <Link
                    to="/recuperar"
                    className="text-muted hover:text-fg underline text-sm transition-colors"
                  >
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Spinner className="w-5 h-5" />
                    Iniciando...
                  </>
                ) : (
                  "Iniciar sesión"
                )}
              </button>
            </form>
          ) : (
            /* Register Form */
            <form onSubmit={handleRegister} className="space-y-5">
              {/* Email */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={registerData.email}
                  onChange={handleChange}
                  placeholder="tu@email.com"
                  className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                    errors.email ? "border-red-500" : "border-line"
                  }`}
                />
                {errors.email && (
                  <p className="text-red-400 text-xs mt-1">{errors.email}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Contraseña
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={registerData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                    errors.password ? "border-red-500" : "border-line"
                  }`}
                />
                {errors.password && (
                  <p className="text-red-400 text-xs mt-1">{errors.password}</p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-muted text-sm mb-2">
                  Confirmar contraseña
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password_confirmation"
                  value={registerData.password_confirmation}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className={`w-full px-4 py-3 bg-raised border rounded-lg text-fg placeholder-muted focus:outline-none focus:border-accent transition-colors ${
                    errors.password_confirmation
                      ? "border-red-500"
                      : "border-line"
                  }`}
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

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-accent hover:bg-accent-hover text-on-accent font-semibold rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Spinner className="w-5 h-5" />
                    Registrando...
                  </>
                ) : (
                  "Crear cuenta"
                )}
              </button>
            </form>
          )}

          {/* Toggle Form Link */}
          <div className="mt-6 text-center">
            <p className="text-muted text-sm">
              {isLoginForm ? (
                <>
                  ¿No tenés cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoginForm(false);
                      setErrors({});
                    }}
                    className="text-fg underline hover:text-muted font-medium"
                  >
                    Registrate
                  </button>
                </>
              ) : (
                <>
                  ¿Ya tenés cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoginForm(true);
                      setErrors({});
                    }}
                    className="text-fg underline hover:text-muted font-medium"
                  >
                    Iniciá sesión
                  </button>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Back to Home */}
        <div className="text-center mt-6">
          <Link
            to="/"
            className="text-muted hover:text-muted text-sm transition-colors inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
