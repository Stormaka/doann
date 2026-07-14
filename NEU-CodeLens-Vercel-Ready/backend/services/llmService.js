import { assessExecution } from './testRunner.js'
import { judgeWithLLM } from './llmJudge.js'

/**
 * Dynamic LLM Analysis Service (Mock)
 * Supports any user-defined concept for any programming language
 */

// ── Concept keyword library (expandable) ──────────────────────────────────
const CONCEPT_KEYWORDS = {
  // C++ basics
  'Variables': ['int ', 'double ', 'float ', 'string ', 'char ', 'bool ', 'long '],
  'I/O': ['cin', 'cout', 'printf', 'scanf', 'input(', 'print(', 'console.log'],
  'Arithmetic': ['+', '-', '*', '/', '%', 'pow(', 'sqrt(', 'abs('],
  'Conditionals': ['if(', 'if (', 'else if', 'else {', 'switch(', 'switch (', 'elif ', 'else:'],
  'Boolean Logic': ['&&', '||', '!', 'and ', 'or ', 'not ', '==', '!=', '<=', '>='],
  'Loops': ['for(', 'for (', 'while(', 'while (', 'do {', 'for ', 'while '],
  'Nested Loops': ['for', 'while'],  // detect when multiple present
  'Pattern Printing': ['cout', 'print(', '*', 'endl'],
  'Arrays': ['[', 'int a[', 'double a[', 'array', 'vector', 'list(', '[]'],
  'Linear Search': ['for', 'if', 'max', 'min', 'found', 'search'],
  'Functions': ['void ', 'int ', 'double ', 'bool ', 'return ', 'def ', 'function ', 'fn '],
  'Recursion': ['return.*\\(', '(\\w+)\\(.*\\1'],  // function calling itself
  'Base Case': ['if.*return', 'n == 0', 'n == 1', 'n <= 0', 'n <= 1', 'base'],
  'Sorting Algorithm': ['swap', 'temp', 't =', 'temp =', 'sort'],
  'Pointers': ['*', '&', '->', 'ptr', 'pointer', 'malloc', 'free'],
  'References': ['&', 'ref', 'reference'],
  'Memory': ['malloc', 'free', 'new ', 'delete', 'heap', 'stack'],
  // OOP
  'OOP': ['class ', 'object', 'instance', 'new '],
  'Inheritance': ['extends', 'inherits', 'super(', ': public', ': private', 'parent'],
  'Polymorphism': ['override', 'virtual', 'abstract', '@Override'],
  // Python
  'List Comprehension': ['[x for', '[ x for', 'for x in'],
  'Lambda': ['lambda', '=>', 'arrow function'],
  'Decorators': ['@', 'decorator', 'wrapper'],
  'Dictionary': ['dict(', '{:', ': {', "': "],
  // JavaScript
  'Promises': ['Promise', '.then(', '.catch(', 'resolve', 'reject'],
  'Async/Await': ['async ', 'await ', 'async function'],
  'Closures': ['function()', '=>', 'let ', 'const ', 'return function'],
  'Event Loop': ['setTimeout', 'setInterval', 'addEventListener', 'callback'],
  // Java
  'Interfaces': ['interface ', 'implements ', '@Override'],
  'Exceptions': ['try {', 'catch(', 'throw ', 'finally {', 'Exception'],
  // Generic
  'String Manipulation': ['substring', 'split', 'trim', 'replace', 'length', 'strlen', 'str'],
  'File I/O': ['fopen', 'fclose', 'fread', 'fwrite', 'open(', 'close(', 'read(', 'write('],
  'Data Structures': ['stack', 'queue', 'linked list', 'tree', 'graph', 'hash'],
  'Recursion & Backtracking': ['return.*call', 'backtrack', 'recursive'],
}

/**
 * Score a single concept against the code
 */
function scoreConcept(concept, code, maxScore = 100) {
  const lower = code.toLowerCase()
  const keywords = CONCEPT_KEYWORDS[concept] || [concept.toLowerCase()]

  let hits = 0
  let total = keywords.length

  // Special case: Nested Loops
  if (concept === 'Nested Loops') {
    const forCount = (code.match(/for\s*\(/g) || []).length
    const whileCount = (code.match(/while\s*\(/g) || []).length
    return (forCount + whileCount) >= 2 ? maxScore : Math.round(maxScore * 0.3)
  }

  // Special case: Recursion — function calling itself
  if (concept === 'Recursion') {
    const fnMatch = code.match(/(\w+)\s*\(/g) || []
    const fnNames = fnMatch.map(m => m.replace(/\s*\($/, ''))
    const uniqueFns = [...new Set(fnNames)]
    const hasRecursion = uniqueFns.some(fn => fn.length > 2 && (code.match(new RegExp(fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 2)
    return hasRecursion ? maxScore : Math.round(maxScore * 0.4)
  }

  keywords.forEach(kw => {
    if (lower.includes(kw.toLowerCase())) hits++
  })

  const ratio = total > 0 ? hits / total : 0
  return Math.min(maxScore, Math.round(maxScore * (ratio * 0.7 + 0.3)))
}

/**
 * Main analysis function — works with any concepts
 */
export async function analyzeCode(code, assignment, studentName = '') {
  await new Promise(r => setTimeout(r, 250))

  const concepts = assignment.concepts || []
  const lang = assignment.lang || 'C++'
  const lower = code.toLowerCase()

  if (!code.trim()) {
    return {
      score_total: 0, score_t1: 0, score_t2: 0, score_t3: 0,
      status: 'pending', llm_feedback: 'Chưa nộp code.',
      ai_suspicion_flag: 0, ai_suspicion_confidence: 0, ai_suspicion_reason: '',
      misconceptions_json: '["Chưa nộp code"]', misconceptions: [],
      concept_scores: {}
    }
  }

  const validation = validateSubmission(code, assignment)
  if (!validation.valid) {
    return {
      score_total: 0, score_t1: 0, score_t2: 0, score_t3: 0,
      status: 'failed',
      llm_feedback: `Bài nộp chưa được chấm điểm vì không qua bước kiểm tra đầu vào.\n\n${validation.errors.map(e => `• ${e}`).join('\n')}\n\nHãy sửa code đúng cú pháp và đúng yêu cầu đề bài rồi nộp lại.`,
      ai_suspicion_flag: 0, ai_suspicion_confidence: 0, ai_suspicion_reason: '',
      misconceptions_json: JSON.stringify(validation.errors),
      misconceptions: validation.errors,
      concept_scores: {}, validation
    }
  }

  const execution = await assessExecution(code, assignment)
  if (execution.available && execution.compiled === false) {
    return {
      score_total: 0, score_t1: 0, score_t2: 0, score_t3: 0, status: 'failed',
      llm_feedback: `Code không biên dịch được nên chưa thể chấm rubric.\n\n${execution.compile_error}`,
      ai_suspicion_flag: 0, ai_suspicion_confidence: 0, ai_suspicion_reason: '',
      misconceptions_json: '["Lỗi biên dịch"]', misconceptions: ['Lỗi biên dịch'], concept_scores: {},
      execution, grader_mode: 'compiler-gate'
    }
  }

  const hasInfiniteLoop = detectInfiniteLoop(code)
  const hasOffByOne = detectOffByOne(code, concepts)
  const hasMultipleIf = detectMultipleIfChain(code)
  const aiResult = detectAIGenerated(code, concepts, lang)
  const misconceptions = []

  const maxT1 = assignment.weight_t1 || 40
  const maxT2 = assignment.weight_t2 || 35
  const maxT3 = assignment.weight_t3 || 25

  // ── Tier 1: Correctness ────────────────────────────────────────
  let t1 = maxT1
  if (execution.total > 0) t1 = Math.round(maxT1 * execution.passed / execution.total)
  else if (hasInfiniteLoop) t1 = Math.round(maxT1 * 0.3)
  else if (hasOffByOne) t1 = Math.round(maxT1 * 0.72)
  else if (hasMultipleIf) t1 = Math.round(maxT1 * 0.55)
  else t1 = Math.round(maxT1 * Math.min(1, 0.55 + validation.relevance * 0.45))

  // ── Tier 2: Code Quality ───────────────────────────────────────
  const hasComments = /\/\/|\/\*|#\s|"""/.test(code)
  const hasGoodNaming = /[a-zA-Z]{3,}/.test(code) && !/\baa\b|\bbb\b/.test(code)
  let t2 = Math.round(maxT2 * 0.65)
  if (hasComments && hasGoodNaming) t2 = Math.round(maxT2 * 0.95)
  else if (hasComments || hasGoodNaming) t2 = Math.round(maxT2 * 0.78)
  if (aiResult.flag && aiResult.confidence > 0.7) t2 = Math.round(t2 * 0.85)

  // ── Tier 3: Computational Thinking (per-concept coverage) ─────
  let t3 = Math.round(maxT3 * 0.7)
  if (hasInfiniteLoop) t3 = Math.round(maxT3 * 0.35)
  else if (concepts.length > 0) {
    const covered = concepts.filter(c => scoreConcept(c, code) > 50).length
    const ratio = covered / Math.max(concepts.length, 1)
    t3 = Math.round(maxT3 * (ratio * 0.85 + 0.15))
  } else {
    t3 = Math.round(maxT3 * 0.7)
  }

  // ── Per-concept mastery scores (for profile update) ───────────
  const concept_scores = {}
  concepts.forEach(c => { concept_scores[c] = scoreConcept(c, code) })

  let graderMode = 'deterministic-rubric'
  let llmJudgment = null
  try {
    llmJudgment = await judgeWithLLM({ code, assignment, execution })
    if (llmJudgment && !llmJudgment.fallback) {
      t2 = Math.round(maxT2 * llmJudgment.quality / 100)
      t3 = Math.round(maxT3 * llmJudgment.computational_thinking / 100)
      graderMode = llmJudgment.mode
      misconceptions.push(...llmJudgment.misconceptions)
    } else if (llmJudgment?.fallback) {
      graderMode = llmJudgment.mode
    }
  } catch (error) {
    graderMode = `rubric:fallback:error:${error.message}`
  }

  const total = Math.min(100, t1 + t2 + t3)
  const status = total >= 70 ? 'passed' : total >= 50 ? 'warning' : 'failed'

  if (hasInfiniteLoop) misconceptions.push('Infinite Loop — quên cập nhật biến điều kiện trong vòng lặp while')
  if (hasOffByOne) misconceptions.push('Off-by-one error — dùng i<=n thay vì i<n khi duyệt mảng')
  if (hasMultipleIf) misconceptions.push('Logic rẽ nhánh sai — dùng nhiều if độc lập thay vì if-else chain')

  let feedback = buildFeedback({ code, status, total, t1, t2, t3, maxT1, maxT2, maxT3,
    hasInfiniteLoop, hasOffByOne, hasMultipleIf, isAI: aiResult.flag && aiResult.confidence > 0.7,
    aiResult, concepts, concept_scores, hasComments, hasGoodNaming, lang })
  if (execution.total > 0) {
    const executionMode = execution.execution_mode || 'compiler-only'
    const executionNote = execution.notice ? `\n${execution.notice}` : ''
    if (executionMode === 'compiler-only') feedback = `🧪 Test Runner: compiler-only fallback, chưa chạy test tự động.${executionNote}\n\n${feedback}`
    else feedback = `🧪 Test Runner (${executionMode}): ${execution.passed}/${execution.total} test đã pass.${executionNote}\n\n${feedback}`
  } else if (execution.execution_mode === 'compiler-only' && execution.notice) {
    feedback = `🧪 Test Runner: compiler-only fallback.\n${execution.notice}\n\n${feedback}`
  }
  if (llmJudgment?.feedback) {
    feedback += `\n\n🧠 LLM Judge: ${llmJudgment.feedback}`
  }

  return {
    score_total: total, score_t1: t1, score_t2: t2, score_t3: t3,
    status, llm_feedback: feedback,
    ai_suspicion_flag: aiResult.flag ? 1 : 0,
    ai_suspicion_confidence: aiResult.confidence,
    ai_suspicion_reason: aiResult.reason,
    misconceptions_json: JSON.stringify(misconceptions),
    misconceptions,
    concept_scores, execution, grader_mode: graderMode, llm_judgment: llmJudgment
  }
}

/** Cổng hợp lệ: không cấp điểm nền cho văn bản/code sai ngôn ngữ hoặc lạc đề. */
function validateSubmission(code, assignment) {
  const errors = []
  const compact = code.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim()
  if (compact.length < 35) errors.push('Mã nguồn quá ngắn để tạo thành một lời giải hoàn chỉnh.')

  const lang = String(assignment.lang || 'C++').toLowerCase()
  if (lang.includes('c++') || lang === 'cpp') {
    if (!/\bmain\s*\(/.test(compact)) errors.push('Không tìm thấy hàm main().')
    if (!/[;{}]/.test(compact)) errors.push('Nội dung không có cấu trúc cú pháp C++.')
    const opens = (compact.match(/{/g) || []).length
    const closes = (compact.match(/}/g) || []).length
    if (opens !== closes) errors.push('Số dấu ngoặc { } không cân bằng.')
  }

  const concepts = assignment.concepts || []
  const conceptScores = concepts.map(c => scoreConcept(c, compact))
  const covered = conceptScores.filter(s => s >= 50).length
  const relevance = concepts.length ? covered / concepts.length : 1
  if (concepts.length && relevance < 0.34) {
    errors.push(`Code không thể hiện đủ khái niệm mục tiêu của bài (${concepts.join(', ')}).`)
  }

  // So khớp các tín hiệu nghiệp vụ trong đề với cấu trúc lời giải, không so chuỗi đáp án.
  const desc = String(assignment.description || '').toLowerCase()
  const requiredSignals = []
  if (/sắp xếp|sap xep|sort/.test(desc)) requiredSignals.push(/sort\s*\(|swap\s*\(|\btemp\b|\bt\s*=|>\s*\w+\s*\[/)
  if (/giai thừa|giai thua|factorial/.test(desc)) requiredSignals.push(/\w+\s*\([^)]*\)[\s\S]*\breturn\b/)
  if (/mảng|mang|array|max|min/.test(desc)) requiredSignals.push(/\[[^\]]*\]/)
  if (/vòng lặp|vong lap|loop|tam giác|tam giac/.test(desc)) requiredSignals.push(/\b(for|while)\s*\(/)
  if (/rẽ nhánh|re nhanh|phân loại|phan loai/.test(desc)) requiredSignals.push(/\b(if|switch)\s*\(/)
  if (requiredSignals.some(rx => !rx.test(compact))) errors.push('Cấu trúc lời giải chưa đáp ứng thao tác chính được yêu cầu trong đề bài.')

  return { valid: errors.length === 0, errors, relevance: Math.max(0, Math.min(1, relevance)) }
}

function buildFeedback({ code, status, total, hasInfiniteLoop, hasOffByOne, hasMultipleIf,
    isAI, aiResult, concepts, concept_scores, hasComments, hasGoodNaming, lang }) {
  const parts = []

  if (hasInfiniteLoop) {
    parts.push(`🔴 LỖI NGHIÊM TRỌNG: Vòng lặp while không có lệnh cập nhật biến điều kiện → chương trình chạy vô hạn.`)
  } else if (hasOffByOne) {
    parts.push(`⚠️ LỖI OFF-BY-ONE: Vòng lặp dùng i <= n thay vì i < n khi duyệt mảng (C++ chỉ mục 0 đến n-1).`)
  } else if (hasMultipleIf) {
    parts.push(`⚠️ LỖI TƯ DUY: Dùng nhiều if độc lập thay vì if-else if chain → nhiều kết quả in cùng lúc.`)
  } else if (status === 'passed') {
    parts.push(`✅ Bài làm đạt yêu cầu (${total}/100). Code chạy đúng logic${hasComments ? ', có comment tốt' : ''}.`)
  } else {
    parts.push(`Bài cần cải thiện (${total}/100). Kiểm tra lại logic và output.`)
  }

  // Concept-specific feedback
  if (concepts.length > 0) {
    const weak = concepts.filter(c => (concept_scores[c] || 0) < 50)
    if (weak.length > 0) parts.push(`📌 Khái niệm cần củng cố: ${weak.join(', ')}`)
    const strong = concepts.filter(c => (concept_scores[c] || 0) >= 80)
    if (strong.length > 0) parts.push(`⭐ Nắm vững: ${strong.join(', ')}`)
  }

  if (!hasGoodNaming && code.trim()) parts.push(`💡 Đặt tên biến rõ nghĩa hơn (VD: soLuong, ketQua thay vì n, kq).`)
  if (!hasComments && code.split('\n').length > 8) parts.push(`💡 Thêm comment giải thích các bước chính.`)
  if (isAI) parts.push(`🚨 CẢNH BÁO AI: Code dùng kỹ thuật nâng cao chưa học (${Math.round(aiResult.confidence * 100)}% confidence). Giảng viên sẽ xem xét.`)

  return parts.join('\n\n')
}

// ── Detection helpers ──────────────────────────────────────────────────────

function detectInfiniteLoop(code) {
  const whileBlocks = code.match(/while\s*\(.*?\)\s*\{([^}]*)\}/gs) || []
  for (const block of whileBlocks) {
    if (!/\+\+|--|\+=|-=|\*=|\/=/.test(block)) return true
  }
  return false
}

function detectOffByOne(code, concepts) {
  const arrConcepts = ['Arrays', 'Linear Search', 'Sorting Algorithm']
  if (!concepts.some(c => arrConcepts.includes(c))) return false
  return /for\s*\([^)]*;\s*\w+\s*<=\s*n\s*;/.test(code)
}

function detectMultipleIfChain(code) {
  const lines = code.split('\n').filter(l => /^\s*if\s*\(/.test(l))
  return lines.length >= 3 && !code.includes('else if')
}

function detectAIGenerated(code, concepts, lang) {
  const signals = []
  let confidence = 0.05

  if (lang === 'C++') {
    if (/std::vector|vector</.test(code)) { signals.push('std::vector'); confidence += 0.35 }
    if (/\[.*\]\s*\(/.test(code)) { signals.push('Lambda'); confidence += 0.3 }
    if (/\bauto\b/.test(code)) { signals.push('auto keyword'); confidence += 0.2 }
    if (/l\s*\+\s*\(r\s*-\s*l\)/.test(code)) { signals.push('Binary search overflow opt'); confidence += 0.3 }
    if (/i\s*\+=\s*6/.test(code) && code.includes('isPrime')) { signals.push('Sieve-optimized isPrime'); confidence += 0.3 }
  } else if (lang === 'Python') {
    if (/\basync\b|\bawait\b/.test(code) && !concepts.includes('Async/Await')) { signals.push('async/await not taught'); confidence += 0.3 }
    if (/\bdecorator\b|@\w+/.test(code) && !concepts.includes('Decorators')) { signals.push('Decorator not taught'); confidence += 0.25 }
  } else if (lang === 'JavaScript') {
    if (/Promise\.all|Promise\.race/.test(code)) { signals.push('Advanced Promises'); confidence += 0.25 }
  }

  const academicComments = (code.match(/\/\/.*(?:O\(|Time complexity|Space O\(|Algorithm:)/gi) || []).length
  if (academicComments >= 2) { signals.push('Academic comments'); confidence += 0.15 }

  confidence = Math.min(confidence, 0.98)
  return { flag: confidence > 0.65, confidence, reason: signals.join('; ') }
}

/**
 * Update student profile after new submission — fully dynamic
 */
export function updateStudentProfile(db, studentId, classroomId, concepts, conceptScores = {}) {
  const subs = db.prepare(`
    SELECT s.score_total, s.status, s.attempt_number, s.analysis_json, a.concepts_json, a.id as assignment_id
    FROM submissions s JOIN assignments a ON s.assignment_id=a.id
    WHERE s.student_id=? AND a.classroom_id=? AND s.attempt_number>0
      AND s.status IN ('passed','warning','failed')
      AND s.id IN (
        SELECT MAX(s2.id) FROM submissions s2
        JOIN assignments a2 ON s2.assignment_id=a2.id
        WHERE s2.student_id=? AND a2.classroom_id=?
        GROUP BY s2.assignment_id
      )
    ORDER BY s.submitted_at ASC
  `).all(studentId, classroomId, studentId, classroomId)

  if (!subs.length) return

  // EWMA Knowledge Tracing: dữ liệu mới có trọng số alpha, thay vì trung bình cộng.
  const alpha = Number(process.env.MASTERY_EWMA_ALPHA || 0.35)
  const mastery_json = {}

  subs.forEach(sub => {
    const concs = JSON.parse(sub.concepts_json || '[]')
    let storedScores = {}
    try { storedScores = JSON.parse(sub.analysis_json || '{}').concept_scores || {} } catch {}
    concs.forEach(c => {
      const observation = Number(storedScores[c] ?? sub.score_total)
      mastery_json[c] = mastery_json[c] === undefined
        ? Math.round(observation)
        : Math.round(alpha * observation + (1 - alpha) * mastery_json[c])
    })
  })

  const overallAvg = Math.round(subs.reduce((a, b) => a + b.score_total, 0) / subs.length)
  const aiFlags = db.prepare(`
    SELECT COUNT(*) as c FROM submissions s JOIN assignments a ON s.assignment_id=a.id
    WHERE s.student_id=? AND a.classroom_id=? AND s.ai_suspicion_flag=1
  `).get(studentId, classroomId).c

  let profileType = 'on-track'
  if (aiFlags >= 2) profileType = 'ai-warning'
  else if (overallAvg >= 85) profileType = 'advanced'
  else if (overallAvg < 55) profileType = 'at-risk'

  const half = Math.ceil(subs.length / 2)
  const firstAvg = subs.slice(0, half).reduce((a, b) => a + b.score_total, 0) / Math.max(1, half)
  const lastAvg = subs.slice(-half).reduce((a, b) => a + b.score_total, 0) / Math.max(1, half)
  const trend = lastAvg > firstAvg + 5 ? 'improving' : lastAvg < firstAvg - 5 ? 'declining' : 'stable'
  const assignmentCount = db.prepare('SELECT COUNT(*) as c FROM assignments WHERE classroom_id=?').get(classroomId).c
  const completionRate = assignmentCount ? Math.min(1, subs.length / assignmentCount) : 0
  const attemptPressure = Math.min(1, subs.reduce((sum, s) => sum + Math.max(0, s.attempt_number - 1), 0) / Math.max(1, subs.length * 5))
  const lowScoreRisk = 1 - overallAvg / 100
  const declineRisk = trend === 'declining' ? 1 : trend === 'stable' ? 0.35 : 0
  const riskScore = Math.max(0, Math.min(1, 0.5 * lowScoreRisk + 0.25 * (1 - completionRate) + 0.15 * declineRisk + 0.1 * attemptPressure))

  if (aiFlags >= 2) profileType = 'ai-warning'
  else if (riskScore >= 0.55) profileType = 'at-risk'
  else if (overallAvg >= 85 && riskScore < 0.25) profileType = 'advanced'
  else profileType = 'on-track'

  const strengths = Object.entries(mastery_json).filter(([, v]) => v >= 80).map(([c]) => c)
  const improvements = Object.entries(mastery_json).filter(([, v]) => v < 60).map(([c]) => c)
  const misconceptions = [...new Set(db.prepare(`
    SELECT s.misconceptions_json FROM submissions s JOIN assignments a ON s.assignment_id=a.id
    WHERE s.student_id=? AND a.classroom_id=? ORDER BY s.submitted_at DESC LIMIT 12
  `).all(studentId, classroomId).flatMap(r => { try { return JSON.parse(r.misconceptions_json || '[]') } catch { return [] } }))]

  db.prepare(`INSERT OR REPLACE INTO student_profiles
    (student_id,classroom_id,mastery_json,overall_score,profile_type,risk_score,trend,strengths_json,improvements_json,misconceptions_json,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))`).run(
    studentId, classroomId, JSON.stringify(mastery_json), overallAvg, profileType, riskScore, trend,
    JSON.stringify(strengths), JSON.stringify(improvements), JSON.stringify(misconceptions)
  )
}
