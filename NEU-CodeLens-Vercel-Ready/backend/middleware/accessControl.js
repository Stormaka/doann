import { getDb } from '../db/database.js'

export function isAdmin(user) { return user?.role === 'admin' }

export function canAccessClassroom(user, classroomId) {
  if (isAdmin(user)) return true
  const db = getDb()
  if (user?.role === 'teacher') {
    return Boolean(db.prepare('SELECT 1 FROM classrooms WHERE id=? AND lecturer_id=?').get(classroomId, user.id))
  }
  return Boolean(db.prepare('SELECT 1 FROM enrollments WHERE classroom_id=? AND student_id=?').get(classroomId, user?.id))
}

export function canManageClassroom(user, classroomId) {
  if (isAdmin(user)) return true
  return user?.role === 'teacher' && Boolean(
    getDb().prepare('SELECT 1 FROM classrooms WHERE id=? AND lecturer_id=?').get(classroomId, user.id)
  )
}

export function requireClassAccess(param = 'id') {
  return (req, res, next) => canAccessClassroom(req.user, req.params[param] || req.body.classroom_id)
    ? next() : res.status(403).json({ error: 'Bạn không thuộc hoặc không sở hữu lớp học này' })
}

export function requireClassOwner(param = 'id') {
  return (req, res, next) => canManageClassroom(req.user, req.params[param] || req.body.classroom_id)
    ? next() : res.status(403).json({ error: 'Bạn không sở hữu lớp học này' })
}

export function assignmentClassroom(assignmentId) {
  return getDb().prepare('SELECT classroom_id FROM assignments WHERE id=?').get(assignmentId)?.classroom_id
}
