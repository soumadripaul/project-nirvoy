import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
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
