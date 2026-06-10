import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const api = axios.create({ baseURL: API, headers: { "Content-Type": "application/json" } });

export const fetchSettings = () => api.get("/settings").then((r) => r.data);
export const updateSettings = (patch) => api.put("/settings", patch).then((r) => r.data);
export const fetchSessions = (exercise) =>
  api.get("/sessions", { params: exercise ? { exercise } : {} }).then((r) => r.data);
export const createSession = (payload) => api.post("/sessions", payload).then((r) => r.data);
export const updateSession = (id, patch) => api.put(`/sessions/${id}`, patch).then((r) => r.data);
export const deleteSession = (id) => api.delete(`/sessions/${id}`).then((r) => r.data);
export const fetchAchievements = () => api.get("/achievements").then((r) => r.data);
export const fetchStats = () => api.get("/stats").then((r) => r.data);
export const exportCsvUrl = () => `${API}/export.csv`;

export default api;
