import axios from "axios";
import { BACKEND_BASE_URL } from "../config/config";

const api = axios.create({ baseURL: BACKEND_BASE_URL });

// Attach the token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Requests that fail together share one token refresh.
let refreshingPromise = null;

function refreshAccessToken() {
  const refresh = localStorage.getItem("refreshToken");
  if (!refresh) return Promise.reject(new Error("No refresh token"));
  return axios.post(`${BACKEND_BASE_URL}auth/refresh/`, { refresh }).then((res) => {
    localStorage.setItem("accessToken", res.data.access);
    return res.data.access;
  });
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retry || original.url.includes("login")) {
      return Promise.reject(error);
    }
    original._retry = true;
    refreshingPromise ??= refreshAccessToken().finally(() => {
      refreshingPromise = null;
    });
    try {
      await refreshingPromise;
    } catch {
      window.dispatchEvent(new Event("auth:logout"));
      return Promise.reject(error);
    }
    return api(original);
  }
);

export default api;
