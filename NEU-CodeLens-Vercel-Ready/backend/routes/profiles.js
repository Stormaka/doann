import express from 'express'
import { getDb } from '../db/database.js'
import { authenticate } from './auth.js'
import { canAccessClassroom, canManageClassroom } from '../middleware/accessControl.js'
import { predictEws } from '../services/ewsModel.js'

const router = express.Router()

/** Helper: parse mastery — supports both new mastery_json and legacy columns */
function parseMastery(profile) {
  if (profile.mastery_json && profile.mastery_json !== '{}') {
    try { return JSON.parse(profile.mastery_json) } catch {}
  }
  // Fallback to legacy 5-column format
  const m = {}
  if (profile.mastery_variables !== undefined) m['Variables'] = profile.mastery_variables
  if (profile.mastery_conditionals !== undefined) m['Conditionals'] = profile.mastery_conditionals
  if (profile.mastery_loops !== undefined) m['Loops'] = profile.mastery_loops
  if (profile.mastery_arrays !== undefined) m['Arrays'] = profile.mastery_arrays
  if (profile.mastery_functions !== undefined) m['Functions'] = profile.mastery_functions
  return m
}

// GET /api/profiles/me?classroomId=X — hồ sơ của bản thân
router.get('/me', authenticate, (req, res) => {
  const { classroomId } = req.query
  const db = getDb()

  let profile
  if (classroomId) {
    if (!canAccessClassroom(req.user, classroomId)) return res.status(403).json({ error: 'Không có quyền truy cập lớp' })
    profile = db.prepare('SELECT * FROM student_profiles WHERE student_id=? AND classroom_id=?').get(req.user.id, classroomId)
  } else {
    profile = db.prepare('SELECT * FROM student_profiles WHERE student_id=? ORDER BY updated_at DESC').get(req.user.id)
  }

  if (!profile) return res.json(null)

  // Get classroom concepts from assignments if available
  const classId = classroomId || profile.classroom_id
  const concepts = db.prepare(`
    SELECT DISTINCT concepts_json FROM assignments WHERE classroom_id=? AND concepts_json IS NOT NULL
  `).all(classId).flatMap(r => { try { return JSON.parse(r.concepts_json) } catch { return [] } })
  const uniqueConcepts = [...new Set(concepts)]

  res.json({
    ...profile,
    conceptMastery: parseMastery(profile),
    classroomConcepts: uniqueConcepts,
    strengths: JSON.parse(profile.strengths_json || '[]'),
    improvements: JSON.parse(profile.improvements_json || '[]'),
    misconceptions: JSON.parse(profile.misconceptions_json || '[]')
  })
})

// GET /api/profiles/:studentId/classroom/:classId — hồ sơ SV (teacher view)
router.get('/:studentId/classroom/:classId', authenticate, (req, res) => {
  const db = getDb()
  if (Number(req.params.studentId) !== req.user.id && !canManageClassroom(req.user, req.params.classId)) return res.status(403).json({ error: 'Không có quyền xem hồ sơ này' })
  const profile = db.prepare('SELECT * FROM student_profiles WHERE student_id=? AND classroom_id=?').get(req.params.studentId, req.params.classId)
  if (!profile) return res.status(404).json({ error: 'Chưa có hồ sơ' })

  const user = db.prepare('SELECT id,name,email,mssv FROM users WHERE id=?').get(req.params.studentId)

  // All concepts across this classroom's assignments
  const concepts = db.prepare(`
    SELECT DISTINCT concepts_json FROM assignments WHERE classroom_id=? AND concepts_json IS NOT NULL
  `).all(req.params.classId).flatMap(r => { try { return JSON.parse(r.concepts_json) } catch { return [] } })
  const uniqueConcepts = [...new Set(concepts)]

  res.json({
    ...profile,
    ...user,
    conceptMastery: parseMastery(profile),
    classroomConcepts: uniqueConcepts,
    strengths: JSON.parse(profile.strengths_json || '[]'),
    improvements: JSON.parse(profile.improvements_json || '[]'),
    misconceptions: JSON.parse(profile.misconceptions_json || '[]')
  })
})

// GET /api/profiles/classroom/:classId/ews — Early Warning System data
router.get('/classroom/:classId/ews', authenticate, async (req, res) => {
  const db = getDb()
  if (!canManageClassroom(req.user, req.params.classId)) return res.status(403).json({ error: 'Bạn không sở hữu lớp học này' })
  const atRisk = db.prepare(`
    SELECT u.id,u.name,u.mssv,sp.overall_score,sp.risk_score,sp.trend,sp.misconceptions_json
    FROM student_profiles sp JOIN users u ON sp.student_id=u.id
    WHERE sp.classroom_id=? AND sp.profile_type='at-risk'
    ORDER BY sp.risk_score DESC
  `).all(req.params.classId)

  const aiWarning = db.prepare(`
    SELECT u.id,u.name,u.mssv,sp.overall_score,
      (SELECT COUNT(*) FROM submissions s JOIN assignments a ON s.assignment_id=a.id
       WHERE s.student_id=u.id AND a.classroom_id=? AND s.ai_suspicion_flag=1) as ai_flag_count
    FROM student_profiles sp JOIN users u ON sp.student_id=u.id
    WHERE sp.classroom_id=? AND sp.profile_type='ai-warning'
  `).all(req.params.classId, req.params.classId)

  const enrolled = db.prepare('SELECT u.id,u.name,u.mssv FROM users u JOIN enrollments e ON u.id=e.student_id WHERE e.classroom_id=?').all(req.params.classId)
  const features = enrolled.map(u => {
    const s=db.prepare(`SELECT COUNT(*) n_total_events,SUM(CASE WHEN score_total=0 AND llm_feedback LIKE 'Code không biên dịch%' THEN 1 ELSE 0 END) n_compile_errors,SUM(tests_total) n_run_events,COUNT(DISTINCT assignment_id) unique_problems,AVG(attempt_number) avg_attempts_early FROM submissions s JOIN assignments a ON s.assignment_id=a.id WHERE s.student_id=? AND a.classroom_id=?`).get(u.id,req.params.classId)
    return {n_total_events:s.n_total_events||0,n_compile_errors:s.n_compile_errors||0,n_run_events:s.n_run_events||0,compile_error_rate:s.n_total_events?(s.n_compile_errors||0)/s.n_total_events:0,session_count:s.unique_problems||0,unique_problems:s.unique_problems||0,avg_attempts_early:s.avg_attempts_early||0}
  })
  let ml={probabilities:[],metadata:null,mode:'threshold-fallback'}
  try { const p=await predictEws(features); ml={...p,mode:'random-forest'} } catch {}
  const predictions=enrolled.map((u,i)=>({...u,risk_probability:ml.probabilities[i]??null,at_risk_ml:(ml.probabilities[i]??0)>=0.5}))
  res.json({
    atRisk: atRisk.map(s => ({ ...s, misconceptions: JSON.parse(s.misconceptions_json || '[]') })),
    aiWarning, predictions, model:{mode:ml.mode,...(ml.metadata||{})}
  })
})

export default router
