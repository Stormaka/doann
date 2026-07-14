import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assignments, classrooms, submissions, tutor } from '../api'

type Message = { role: 'user' | 'assistant'; content: string }

const suggestions = [
  'Giải thích đề bài theo từng bước',
  'Code của tôi đang sai ở đâu?',
  'Gợi ý cách làm nhưng không đưa đáp án',
  'Tôi cần ôn lại khái niệm nào?',
]

function answer(question: string, assignment: any, submission: any) {
  const q = question.toLowerCase()
  const concepts = (assignment?.concepts || []).join(', ')
  if (!assignment) return 'Chưa có bài tập để làm ngữ cảnh. Hãy quay lại Dashboard và chọn một bài.'
  if (q.includes('sai') || q.includes('lỗi')) {
    if (!submission) return `Bạn chưa nộp bài “${assignment.title}”. Hãy nộp code trước để tôi phân tích lỗi dựa trên bài làm thật.`
    return `${submission.llm_feedback || 'Chưa có phản hồi chấm.'}\n\nCác lỗi tư duy đã ghi nhận: ${(submission.misconceptions || []).join('; ') || 'chưa có'}.`
  }
  if (q.includes('ôn') || q.includes('khái niệm')) return `Bài này tập trung vào: ${concepts || 'các khái niệm ghi trong đề'}. Hãy ưu tiên khái niệm có điểm thấp trong phản hồi T3 của lần nộp gần nhất.`
  if (q.includes('gợi ý')) return `Gợi ý cho “${assignment.title}”: tách yêu cầu thành dữ liệu vào → xử lý → dữ liệu ra; chọn cấu trúc phù hợp trong nhóm ${concepts}; tự kiểm tra với ít nhất 3 trường hợp, gồm một trường hợp biên. Tôi không đưa code hoàn chỉnh để bạn vẫn tự luyện tư duy.`
  return `Đề bài “${assignment.title}” yêu cầu: ${assignment.description}\n\nBạn nên làm theo 4 bước: xác định input, xác định output, chọn cấu trúc từ ${concepts || 'các khái niệm mục tiêu'}, rồi tự kiểm tra trường hợp thường và trường hợp biên.`
}

export default function ChatPage() {
  const navigate = useNavigate()
  const [list, setList] = useState<any[]>([])
  const [assignment, setAssignment] = useState<any>(null)
  const [submission, setSubmission] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { (async () => {
    const rooms = await classrooms.list()
    if (!rooms.length) return
    const items = await assignments.byClassroom(rooms[0].id)
    setList(items)
    const selected = items.find((a: any) => a.status === 'open') || items[items.length - 1]
    setAssignment(selected)
  })().catch(() => {}) }, [])

  useEffect(() => { if (!assignment) return; submissions.my(assignment.id).then(xs => setSubmission(xs?.[0] || null)).catch(() => setSubmission(null)) }, [assignment])
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [messages])

  async function send(text: string) {
    if (!text.trim()) return
    setMessages(m => [...m, { role: 'user', content: text }])
    setInput('')
    try { const r=await tutor.ask(assignment.id,text); setMessages(m=>[...m,{role:'assistant',content:r.answer}]) }
    catch { setMessages(m=>[...m,{role:'assistant',content:answer(text,assignment,submission)}]) }
  }

  return <div style={{ minHeight: '100vh', background: 'var(--bg0)', padding: '24px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <button className="btn btn-ghost btn-sm" onClick={() => navigate('/student')}>← Dashboard</button>
      <div style={{ margin: '18px 0' }}>
        <h1 style={{ fontSize: '1.5rem', marginBottom: 6 }}>💬 Hỏi đáp AI theo bài tập</h1>
        <p style={{ color: 'var(--t2)', fontSize: '.82rem' }}>Câu trả lời chỉ dựa trên đề bài, khái niệm mục tiêu và lần nộp của bạn.</p>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', fontWeight: 700, fontSize: '.78rem', marginBottom: 8 }}>Bài tập đang hỏi</label>
        <select className="input" value={assignment?.id || ''} onChange={e => setAssignment(list.find(a => a.id === Number(e.target.value)))}>
          {list.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
        </select>
        {assignment && <div style={{ marginTop: 12, color: 'var(--t2)', lineHeight: 1.6 }}>{assignment.description}</div>}
      </div>
      <div className="card" style={{ minHeight: 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {!messages.length && <div style={{ color: 'var(--t3)', textAlign: 'center', padding: 36 }}>Chọn một câu hỏi gợi ý hoặc nhập câu hỏi về bài tập.</div>}
        {messages.map((m, i) => <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'stretch', maxWidth: m.role === 'user' ? '75%' : '90%', padding: '12px 15px', borderRadius: 12, whiteSpace: 'pre-line', lineHeight: 1.65, background: m.role === 'user' ? 'var(--r)' : 'var(--bg3)' }}>{m.content}</div>)}
        <div ref={end} />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>{suggestions.map(q => <button key={q} className="btn btn-secondary btn-sm" onClick={() => send(q)}>{q}</button>)}</div>
      <div style={{ display: 'flex', gap: 10 }}>
        <textarea className="input" rows={2} value={input} onChange={e => setInput(e.target.value)} placeholder="Hỏi về đề bài hoặc code đã nộp..." onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }} />
        <button className="btn btn-primary" onClick={() => send(input)}>Gửi</button>
      </div>
    </div>
  </div>
}
