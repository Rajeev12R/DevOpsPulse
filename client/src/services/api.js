import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('devopspulse_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('devopspulse_token');
      localStorage.removeItem('devopspulse_user');
      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/' &&
        !window.location.pathname.startsWith('/login') &&
        !window.location.pathname.startsWith('/register')
      ) {
        window.location.href = '/login';
      }
    }
    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'An unexpected network error occurred';
    return Promise.reject(new Error(message));
  }
);

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data.data),
  updateProfile: (payload) => apiClient.patch('/auth/me', payload).then((r) => r.data.data),
};

export const servicesApi = {
  list: (params) => apiClient.get('/services', { params }).then((r) => r.data.data),
  get: (id) => apiClient.get(`/services/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/services', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.put(`/services/${id}`, payload).then((r) => r.data.data),
  toggle: (id) => apiClient.patch(`/services/${id}/toggle`).then((r) => r.data.data),
  remove: (id) => apiClient.delete(`/services/${id}`).then((r) => r.data.data),
  checks: (id, params) => apiClient.get(`/services/${id}/checks`, { params }).then((r) => r.data),
};

export const incidentsApi = {
  list: (params) => apiClient.get('/incidents', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/incidents/${id}`).then((r) => r.data.data),
  acknowledge: (id, note) =>
    apiClient.patch(`/incidents/${id}/acknowledge`, { note }).then((r) => r.data.data),
  resolve: (id, resolutionNote) =>
    apiClient.patch(`/incidents/${id}/resolve`, { resolutionNote }).then((r) => r.data.data),
};

export const notificationsApi = {
  list: (params) => apiClient.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data.data),
};

export const analyticsApi = {
  dashboard: (period = '24h') =>
    apiClient.get('/analytics/dashboard', { params: { period } }).then((r) => r.data.data),
  service: (id, period = '24h') =>
    apiClient.get(`/analytics/services/${id}`, { params: { period } }).then((r) => r.data.data),
};
