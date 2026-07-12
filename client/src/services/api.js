import axios from 'axios'

const api = axios.create({
  // In development Vite proxies /api to Express, avoiding browser CORS and
  // localhost/127.0.0.1 mismatches. Deployments can still override this URL.
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

const savedStudentToken = localStorage.getItem('ss_token')
if (savedStudentToken) api.defaults.headers.common.Authorization = `Bearer ${savedStudentToken}`

export const setStudentToken = (token) => {
  localStorage.setItem('ss_token', token)
  api.defaults.headers.common.Authorization = `Bearer ${token}`
}

export const clearStudentToken = () => {
  localStorage.removeItem('ss_token')
  delete api.defaults.headers.common.Authorization
}

export default api
