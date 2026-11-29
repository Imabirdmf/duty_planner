import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL ?? "";

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(";").shift();
  return null;
}

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { "Content-Type": "application/json" },
  timeout: 5000,
  withCredentials: true
});
console.log(import.meta.env.VITE_API_URL)

const SAFE_METHODS = ["get", "head", "options"];
 
api.interceptors.request.use((config) => {
  if (!SAFE_METHODS.includes(config.method?.toLowerCase())) {
    const csrfToken = getCookie("csrftoken");
    if (csrfToken) {
      config.headers["X-CSRFToken"] = csrfToken;
    }
  }
  return config;
});

// Access tokens live 1 hour; the refresh token (HttpOnly cookie) lives 30 days.
// On a 401, refresh once via the cookie and retry the request. Concurrent 401s
// share one refresh call. If the refresh fails too, the session is over:
// SESSION_EXPIRED_EVENT tells useAuth to switch the UI to signed out.
export const SESSION_EXPIRED_EVENT = "auth:session-expired";
const NO_REFRESH_URLS = ["/auth/login/", "/auth/logout/", "/auth/token/refresh/", "/auth/registration/", "/auth/google/"];
let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const skip = !config || config._retried || NO_REFRESH_URLS.some((u) => config.url?.startsWith(u));
    if (response?.status !== 401 || skip) return Promise.reject(error);

    config._retried = true;
    try {
      refreshPromise ??= api.post("/auth/token/refresh/").finally(() => {
        refreshPromise = null;
      });
      await refreshPromise;
    } catch {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return Promise.reject(error);
    }
    return api(config);
  },
);

export default api;
