import express from 'express'
import { getDb } from '../db/database.js'
import { authenticate } from './auth.js'
import { canAccessClassroom } from '../middleware/accessControl.js'
import { tutorAnswer } from '../services/tutorService.js'
const router=express.Router()
router.post('/',authenticate,async(req,res)=>{
  const {assignment_id,question}=req.body
  if(!assignment_id||!String(question||'').trim()) return res.status(400).json({error:'Thiếu bài tập hoặc câu hỏi'})
  const db=getDb(); const a=db.prepare('SELECT * FROM assignments WHERE id=?').get(assignment_id)
  if(!a||!canAccessClassroom(req.user,a.classroom_id)) return res.status(403).json({error:'Không có quyền truy cập bài tập'})
  const sub=db.prepare('SELECT * FROM submissions WHERE assignment_id=? AND student_id=? ORDER BY id DESC LIMIT 1').get(assignment_id,req.user.id)
  try { res.json(await tutorAnswer({question:String(question).slice(0,2000),assignment:{...a,concepts:JSON.parse(a.concepts_json||'[]')},submission:sub})) }
  catch(e){res.status(502).json({error:`Dịch vụ AI không khả dụng: ${e.message}`})}
})
export default router
