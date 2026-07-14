import express from 'express'
import bcrypt from 'bcryptjs'
import { getDb } from '../db/database.js'
import { authenticate, requireRole } from './auth.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const router = express.Router()
router.use(authenticate, requireRole('admin'))

router.get('/stats', (_req, res) => {
  const db = getDb()
  res.json({
    users: db.prepare('SELECT COUNT(*) as c FROM users').get().c,
    classrooms: db.prepare('SELECT COUNT(*) as c FROM classrooms').get().c,
    assignments: db.prepare('SELECT COUNT(*) as c FROM assignments').get().c,
    submissions: db.prepare('SELECT COUNT(*) as c FROM submissions').get().c,
    byRole: db.prepare('SELECT role,COUNT(*) as count FROM users GROUP BY role').all()
  })
})

router.get('/users', (_req, res) => res.json(getDb().prepare('SELECT id,email,name,role,mssv,created_at FROM users ORDER BY id').all()))

router.get('/research-validation', (_req, res) => {
  try {
    const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
    res.json(JSON.parse(readFileSync(path.join(root,'research/results/jorgpt_validation/summary.json'),'utf8')))
  } catch { res.status(404).json({error:'Chưa chạy pipeline JorGPT'}) }
})

router.post('/users', (req, res) => {
  const { email, password, name, role, mssv } = req.body
  if (!email || !password || !name || !['admin','teacher','student'].includes(role)) return res.status(400).json({ error: 'Dữ liệu tài khoản không hợp lệ' })
  try {
    const result = getDb().prepare('INSERT INTO users(email,password_hash,name,role,mssv) VALUES(?,?,?,?,?)').run(email, bcrypt.hashSync(password, 10), name, role, mssv || null)
    res.status(201).json({ id: result.lastInsertRowid, email, name, role, mssv })
  } catch { res.status(409).json({ error: 'Email đã tồn tại' }) }
})

router.patch('/users/:id/role', (req, res) => {
  if (!['admin','teacher','student'].includes(req.body.role)) return res.status(400).json({ error: 'Vai trò không hợp lệ' })
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Không thể tự thay đổi vai trò' })
  getDb().prepare('UPDATE users SET role=? WHERE id=?').run(req.body.role, req.params.id)
  res.json({ success: true })
})

export default router
