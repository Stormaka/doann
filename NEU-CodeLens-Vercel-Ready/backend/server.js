import express from 'express'
import cors from 'cors'
import { pathToFileURL } from 'url'
import { getDb, seedDatabase } from './db/database.js'
import authRouter from './routes/auth.js'
import classroomsRouter from './routes/classrooms.js'
import assignmentsRouter from './routes/assignments.js'
import submissionsRouter from './routes/submissions.js'
import profilesRouter from './routes/profiles.js'
import adminRouter from './routes/admin.js'
import chatRouter from './routes/chat.js'

const app = express()
const PORT = process.env.PORT || 3001

// ── Middleware ──────────────────────────────────────────────────────────
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }))
app.use(express.json({ limit: '5mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Health check ────────────────────────────────────────────────────────
app.get('/api/health', (_, res) => {
  const db = getDb()
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c
  res.json({ status: 'ok', users: userCount, time: new Date().toISOString() })
})

// ── API Routes ──────────────────────────────────────────────────────────
app.use('/api/auth', authRouter)
app.use('/api/classrooms', classroomsRouter)
app.use('/api/assignments', assignmentsRouter)
app.use('/api/submissions', submissionsRouter)
app.use('/api/profiles', profilesRouter)
app.use('/api/admin', adminRouter)
app.use('/api/chat', chatRouter)

// ── 404 handler ─────────────────────────────────────────────────────────
app.use('/api/*', (_, res) => res.status(404).json({ error: 'API endpoint không tồn tại' }))

// ── Start ────────────────────────────────────────────────────────────────
let initializationPromise

export function initializeApp() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      getDb()
      await seedDatabase()
    })()
  }
  return initializationPromise
}

async function start() {
  // Initialize DB + seed
  await initializeApp()

  app.listen(PORT, () => {
    console.log(`\n🚀 NEU-CodeLens Skills Lab Backend`)
    console.log(`   🌐 http://localhost:${PORT}/api/health`)
    console.log(`   📚 Routes: /auth /classrooms /assignments /submissions /profiles`)
    console.log(`   🗄️  Database: SQLite (backend/db/skillslab.db)`)
    console.log(`   🤖 Grader: ${process.env.LLM_PROVIDER || 'Deterministic rubric'} + compiler/test runner\n`)
  })
}

const isDirectRun = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url
if (isDirectRun) {
  start().catch(err => { console.error('❌ Server startup error:', err); process.exit(1) })
}

export default app
