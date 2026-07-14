import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { getDb } from '../db/database.js'

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'neu-codelens-secret-2026'

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: 'Email và mật khẩu là bắt buộc' })

  const db = getDb()
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
  if (!user) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' })

  const valid = bcrypt.compareSync(password, user.password_hash)
  if (!valid) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' })

  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' })
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, mssv: user.mssv } })
})

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { email, password, name, role, mssv } = req.body
  if (!email || !password || !name) return res.status(400).json({ error: 'Thiếu thông tin bắt buộc' })
  const safeRole = 'student'

  const db = getDb()
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (existing) return res.status(409).json({ error: 'Email đã được sử dụng' })

  const hash = bcrypt.hashSync(password, 10)
  try {
    const result = db.prepare('INSERT INTO users (email,password_hash,name,role,mssv) VALUES (?,?,?,?,?)').run(email, hash, name, safeRole, mssv || null)
    const token = jwt.sign({ id: result.lastInsertRowid, role: safeRole, name }, JWT_SECRET, { expiresIn: '7d' })
    res.status(201).json({ token, user: { id: result.lastInsertRowid, email, name, role: safeRole, mssv } })
  } catch (e) {
    res.status(500).json({ error: 'Lỗi tạo tài khoản' })
  }
})

// GET /api/auth/me (protected)
router.get('/me', authenticate, (req, res) => {
  const db = getDb()
  const user = db.prepare('SELECT id,email,name,role,mssv,created_at FROM users WHERE id=?').get(req.user.id)
  if (!user) return res.status(404).json({ error: 'Không tìm thấy user' })
  res.json(user)
})

// Middleware
export function authenticate(req, res, next) {
  const auth = req.headers.authorization
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Không có token xác thực' })
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn' })
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    const roles = Array.isArray(role) ? role : [role]
    if (!roles.includes(req.user?.role) && req.user?.role !== 'admin') return res.status(403).json({ error: `Yêu cầu vai trò: ${roles.join(' hoặc ')}` })
    next()
  }
}

export default router
