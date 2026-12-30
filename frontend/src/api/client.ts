import axios from "axios";

function normalizeApiBaseUrl(raw?: string): string {
  const base = (raw || "http://localhost:8000/api").trim().replace(/\/+$/, "");
  if (base.endsWith("/api")) {
    return base;
  }
  return `${base}/api`;
}

export const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("tl_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let activeRefreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      original._retry = true;
      const refresh = localStorage.getItem("tl_refresh_token");
      if (refresh) {
        try {
          if (!activeRefreshPromise) {
            activeRefreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh/`, { refresh })
              .then((resp) => {
                const newAccess = resp.data.access;
                localStorage.setItem("tl_access_token", newAccess);
                if (resp.data.refresh) {
                  localStorage.setItem("tl_refresh_token", resp.data.refresh);
                }
                return newAccess;
              })
              .finally(() => {
                activeRefreshPromise = null;
              });
          }
          const newAccess = await activeRefreshPromise;
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        } catch (refreshErr: any) {
          // Only log out if the server explicitly rejected the refresh token (401/403)
          const st = refreshErr?.response?.status;
          if (st === 401 || st === 403) {
            localStorage.removeItem("tl_access_token");
            localStorage.removeItem("tl_refresh_token");
            localStorage.removeItem("tl_user");
            window.location.href = "/login";
          }
        }
      }
    }
    return Promise.reject(error);
  }
);
