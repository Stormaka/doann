// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck  -- API layer uses dynamic types from backend; strict typing applied at component level
import axios from 'axios'

const configuredBase = import.meta.env.VITE_API_URL || '/api'
const API = axios.create({ baseURL: configuredBase.endsWith('/api') ? configuredBase : `${configuredBase.replace(/\/$/, '')}/api` })

function normalizeErrorPayload(payload: any) {
  if (!payload) return { error: 'Lỗi kết nối server' }
  if (typeof payload === 'string') return { error: payload }
  if (typeof payload.error === 'string') return payload
  if (payload.message && typeof payload.message === 'string') return { ...payload, error: payload.message }
  if (payload.code || payload.message) return { ...payload, error: String(payload.message || payload.code || 'Lỗi kết nối server') }
  return { error: 'Lỗi kết nối server' }
}

API.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

// Unwrap .data so callers receive plain objects/arrays directly
API.interceptors.response.use(
  r => r.data,
  err => Promise.reject(normalizeErrorPayload(err.response?.data || err?.message))
)

export const auth = {
  login: (email: string, password: string) => API.post('/auth/login', { email, password }) as Promise<any>,
  register: (data: any) => API.post('/auth/register', data) as Promise<any>,
  me: () => API.get('/auth/me') as Promise<any>,
}

export const classrooms = {
  list: () => API.get('/classrooms') as Promise<any[]>,
  get: (id: number) => API.get(`/classrooms/${id}`) as Promise<any>,
  create: (data: any) => API.post('/classrooms', data) as Promise<any>,
  students: (id: number) => API.get(`/classrooms/${id}/students`) as Promise<any[]>,
  stats: (id: number) => API.get(`/classrooms/${id}/stats`) as Promise<any>,
  enroll: (id: number, studentEmail: string) => API.post(`/classrooms/${id}/enroll`, { studentEmail }) as Promise<any>,
}

export const assignments = {
  byClassroom: (classId: number) => API.get(`/assignments/classroom/${classId}`) as Promise<any[]>,
  get: (id: number) => API.get(`/assignments/${id}`) as Promise<any>,
  create: (data: any) => API.post('/assignments', data) as Promise<any>,
  setStatus: (id: number, status: string) => API.patch(`/assignments/${id}/status`, { status }) as Promise<any>,
  submissions: (id: number) => API.get(`/assignments/${id}/submissions`) as Promise<any[]>,
}

export const submissions = {
  submit: (assignment_id: number, code: string) => API.post('/submissions', { assignment_id, code }) as Promise<any>,
  poll: (id: number) => API.get(`/submissions/${id}`) as Promise<any>,
  my: (assignmentId: number) => API.get(`/submissions/my/${assignmentId}`) as Promise<any[]>,
  byStudent: (studentId: number, classId: number) => API.get(`/submissions/student/${studentId}/classroom/${classId}`) as Promise<any[]>,
}

export const profiles = {
  me: (classroomId?: number | null) => API.get(`/profiles/me${classroomId ? `?classroomId=${classroomId}` : ''}`) as Promise<any>,
  student: (studentId: number, classId: number) => API.get(`/profiles/${studentId}/classroom/${classId}`) as Promise<any>,
  ews: (classId: number) => API.get(`/profiles/classroom/${classId}/ews`) as Promise<any>,
}

export const admin = {
  stats: () => API.get('/admin/stats') as Promise<any>,
  users: () => API.get('/admin/users') as Promise<any[]>,
  createUser: (data: any) => API.post('/admin/users', data) as Promise<any>,
  setRole: (id: number, role: string) => API.patch(`/admin/users/${id}/role`, { role }) as Promise<any>,
  researchValidation: () => API.get('/admin/research-validation') as Promise<any>,
}
export const tutor = { ask: (assignment_id:number, question:string) => API.post('/chat',{assignment_id,question}) as Promise<any> }

export default API
