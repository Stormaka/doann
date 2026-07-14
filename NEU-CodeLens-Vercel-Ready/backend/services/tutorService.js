export async function tutorAnswer({ question, assignment, submission }) {
  const provider = String(process.env.LLM_PROVIDER || '').toLowerCase()
  const context = `Bạn là trợ giảng lập trình theo phương pháp Socratic. Không đưa lời giải hoàn chỉnh. Chỉ dùng ngữ cảnh sau.\nĐề: ${assignment.title} - ${assignment.description}\nKhái niệm: ${assignment.concepts.join(', ')}\nPhản hồi lần nộp: ${submission?.llm_feedback || 'chưa nộp'}\nCâu hỏi: ${question}`
  if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash'
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ contents:[{parts:[{text:context}]}], generationConfig:{temperature:.2} }) })
    if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`)
    const data = await r.json(); return { answer:data.candidates?.[0]?.content?.parts?.[0]?.text || '', mode:`gemini:${model}` }
  }
  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini'
    const r = await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify({model,temperature:.2,messages:[{role:'user',content:context}]})})
    if (!r.ok) throw new Error(`OpenAI HTTP ${r.status}`)
    const data=await r.json(); return {answer:data.choices?.[0]?.message?.content||'',mode:`openai:${model}`}
  }
  return { answer:`Hãy chia bài “${assignment.title}” thành Input → Xử lý → Output. Khái niệm cần dùng: ${assignment.concepts.join(', ')}. ${submission?.llm_feedback ? `Dựa trên lần nộp gần nhất: ${submission.llm_feedback}` : 'Bạn chưa có lần nộp để tôi chỉ ra lỗi cụ thể.'}`, mode:'socratic-fallback' }
}
