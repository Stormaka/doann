// @ts-nocheck
import React, { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { classrooms, assignments, submissions, profiles } from '../api'
import { RadarChart, scoreColor, PROFILE_BADGE, STATUS_BADGE, Loader, useToast, fmtDate, CodeBlock, CON_LBL, CON_EM } from '../components/ui'

const PIPE_STEPS = [
  { i: '📨', n: 'Nhận bài nộp', d: 'Xác thực file code, kiểm tra định dạng' },
  { i: '🔍', n: 'UA Scanner — AST', d: 'Phân tích cú pháp, xây dựng call graph' },
  { i: '📐', n: 'Static Analysis', d: 'Naming conventions, cyclomatic complexity' },
  { i: '⚙️', n: 'Test Runner', d: 'Chạy test cases, kiểm tra output đúng đắn' },
  { i: '🧠', n: 'LLM Rubric Analysis', d: 'Correctness + Code Quality + Computational Thinking' },
  { i: '💾', n: 'Cập nhật Hồ sơ', d: 'Merge kết quả vào student profile' },
]

export default function StudentDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { toast, ToastContainer } = useToast()

  const [classroom, setClassroom] = useState<any>(null)
  const [asgns, setAsgns] = useState<any[]>([])
  const [myProfile, setMyProfile] = useState<any>(null)
  const [mySubs, setMySubs] = useState<Record<number, any>>({})
  const [activeTab, setActiveTab] = useState('asgn')
  const [selAsgn, setSelAsgn] = useState<any>(null)
  const [code, setCode] = useState('')
  const [pipeState, setPipeState] = useState<('idle' | 'active' | 'done')[]>(PIPE_STEPS.map(() => 'idle'))
  const [submitting, setSubmitting] = useState(false)
  const [subResult, setSubResult] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [classId, setClassId] = useState<number | null>(null)

  function getErrorMessage(error: any, fallback: string) {
    if (!error) return fallback
    if (typeof error === 'string') return error
    if (typeof error.error === 'string') return error.error
    if (typeof error.message === 'string') return error.message
    return fallback
  }

  useEffect(() => { loadData() }, [])

  async function loadData() {
    try {
      const rooms: any[] = await classrooms.list()
      if (!rooms.length) return setLoading(false)
      const room = rooms[0]; setClassroom(room); setClassId(room.id)
      const [asgnList, prof] = await Promise.all([assignments.byClassroom(room.id), profiles.me(room.id)])
      setAsgns(asgnList); setMyProfile(prof)
      if (asgnList.length > 0) setSelAsgn(asgnList.find((a: any) => a.status === 'open') || asgnList[asgnList.length - 1])
      // Load submissions per assignment
      const subsMap: Record<number, any> = {}
      for (const a of asgnList) {
        const subs = await submissions.my(a.id)
        if (subs?.length) subsMap[a.id] = subs[0]
      }
      setMySubs(subsMap)
    } catch (e: any) { toast(getErrorMessage(e, 'Lỗi tải dữ liệu'), true) }
    finally { setLoading(false) }
  }

  async function submit() {
    if (!selAsgn || !code.trim()) { toast('Vui lòng chọn bài tập và nhập code', true); return }
    if (selAsgn.status === 'closed') { toast('Bài tập đã đóng', true); return }
    setSubmitting(true); setSubResult(null)
    setPipeState(PIPE_STEPS.map(() => 'idle'))

    try {
      const res = await submissions.submit(selAsgn.id, code)
      const subId = res.id

      setPipeState(s => s.map((_, j) => j === 0 ? 'done' : j === 1 ? 'active' : 'idle'))

      // Poll for result
      let result: any = null
      for (let t = 0; t < 15; t++) {
        await new Promise(r => setTimeout(r, 500))
        try {
          result = await submissions.poll(subId)
          if (result.status !== 'pending') break
        } catch { break }
      }
      setSubResult(result)
      setPipeState(PIPE_STEPS.map(() => 'done'))
      toast('Phân tích hoàn tất!')
      // Refresh
      const subs = await submissions.my(selAsgn.id)
      setMySubs(prev => ({ ...prev, [selAsgn.id]: subs?.[0] }))
      const prof = await profiles.me(classId || undefined)
      setMyProfile(prof)
    } catch (e: any) { toast(getErrorMessage(e, 'Lỗi nộp bài'), true) }
    finally { setSubmitting(false) }
  }

  if (loading) return <div style={{ minHeight: '100vh', background: 'var(--bg0)', display: 'flex' }}><Loader /></div>
  const pb = myProfile ? (PROFILE_BADGE[myProfile.profile_type] || PROFILE_BADGE['on-track']) : PROFILE_BADGE['on-track']
  const chatProjectId = 'proj-1'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg0)', display: 'flex', flexDirection: 'column' }}>
      <ToastContainer />
      <nav className="nav">
        <div className="nav-brand"><div className="nav-logo">🔬</div><span>NEU-CodeLens <span style={{ color: 'var(--t3)', fontWeight: 400 }}>Skills Lab</span></span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {myProfile && <span className={`badge ${pb.c}`}>{pb.i} {pb.l} · {myProfile.overall_score || 0}/100</span>}
          <div style={{ fontSize: '.8rem', color: 'var(--t2)' }}>{user?.name}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/login') }}>Đăng xuất</button>
        </div>
      </nav>

      <div className="page-wrap">
        <div style={{ marginBottom: '22px' }}>
          <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', marginBottom: '7px' }}>
            {myProfile && <span className={`badge ${pb.c}`}>{pb.i} {pb.l}</span>}
            <span className="badge bdp">LTCB-2026A · C++ Căn bản</span>
          </div>
          <h1 style={{ fontSize: '1.55rem', fontWeight: 800, letterSpacing: '-.02em', marginBottom: '3px' }}>
            Xin chào, {user?.name?.split(' ').pop()} 👋
          </h1>
          <p style={{ color: 'var(--t2)', fontSize: '.83rem' }}>Theo dõi tiến trình học lập trình của bạn qua từng buổi</p>
          <div style={{ marginTop: '12px' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/chat/${chatProjectId}`)}>
              💬 Hỏi đáp AI
            </button>
          </div>
        </div>

        <div className="tabs" style={{ marginBottom: '20px' }}>
          {[['asgn', '📋 Bài tập của tôi'], ['submit', '📤 Nộp bài'], ['profile', '🎯 Hồ sơ Năng lực']].map(([id, lbl]) => (
            <button key={id} className={`tab ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>{lbl}</button>
          ))}
        </div>

        {/* ── TAB: ASSIGNMENTS ── */}
        {activeTab === 'asgn' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '20px', alignItems: 'start' }} className="g2">
            <div>
              <div style={{ fontWeight: 700, marginBottom: '14px' }}>📋 Bài tập — {classroom?.name}</div>
              {asgns.map((a, i) => {
                const sub = mySubs[a.id]
                const sb = sub ? (STATUS_BADGE[sub.status] || STATUS_BADGE.pending) : STATUS_BADGE.pending
                return <div key={a.id} className="card card-sm" style={{ marginBottom: '10px', borderColor: a.status === 'open' ? 'rgba(192,57,43,.18)' : undefined }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '5px' }}>
                        <span className={`badge ${a.status === 'open' ? 'bdr' : 'bdn'}`}>{a.status === 'open' ? '🟢 Đang mở' : '⚫ Đã đóng'}</span>
                        <span className={`badge ${sb.c}`}>{sb.i} {sb.l}</span>
                        {sub?.ai_suspicion_flag ? <span className="badge bdy">🤖 AI Warning</span> : null}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '3px' }}>{a.title}</div>
                      <div style={{ fontSize: '.76rem', color: 'var(--t2)' }}>{a.description?.substring(0, 90)}...</div>
                      <div style={{ fontSize: '.68rem', color: 'var(--t3)', marginTop: '5px' }}>DL: {fmtDate(a.deadline)}</div>
                    </div>
                    <div style={{ textAlign: 'center', flexShrink: 0 }}>
                      <div style={{ fontSize: '1.4rem', fontWeight: 900, color: scoreColor(sub?.score_total || 0) }}>{sub?.score_total || '—'}</div>
                      <div style={{ fontSize: '.62rem', color: 'var(--t3)' }}>điểm</div>
                      {a.status === 'open' && <button className="btn btn-primary btn-sm" style={{ marginTop: '7px' }} onClick={() => { setSelAsgn(a); setActiveTab('submit') }}>📤 Nộp</button>}
                    </div>
                  </div>
                  {sub?.llm_feedback && <div style={{ marginTop: '10px', padding: '9px 12px', background: 'var(--bg3)', borderRadius: 'var(--r6)', borderLeft: `3px solid ${sub.status === 'passed' ? '#34d399' : sub.status === 'failed' ? '#f87171' : '#fbbf24'}` }}>
                    <div style={{ fontSize: '.63rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '3px' }}>🤖 LLM FEEDBACK</div>
                    <div style={{ fontSize: '.76rem', color: 'var(--t2)', lineHeight: 1.5 }}>{sub.llm_feedback.substring(0, 140)}...</div>
                  </div>}
                </div>
              })}
            </div>
            <div className="card card-sm">
              <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>📊 Tóm tắt của tôi</div>
              {myProfile && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '14px' }}>
                    {[{ v: `${Object.values(mySubs).filter((s: any) => s?.status === 'passed').length}/${asgns.length}`, c: '#34d399', l: 'Buổi Pass' }, { v: myProfile.overall_score || 0, c: scoreColor(myProfile.overall_score || 0), l: 'Điểm TB' }, { v: Object.values(mySubs).length, c: '#60a5fa', l: 'Đã nộp' }, { v: (myProfile.misconceptions || []).length, c: '#f87171', l: 'Misconceptions' }].map(x => (
                      <div key={x.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r6)', padding: '8px', textAlign: 'center' }}>
                        <div style={{ fontSize: '1.25rem', fontWeight: 800, color: x.c }}>{x.v}</div>
                        <div style={{ fontSize: '.62rem', color: 'var(--t3)' }}>{x.l}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '8px', textAlign: 'center' }}>RADAR NĂNG LỰC</div>
                  <RadarChart mastery={myProfile.conceptMastery || {}} size={260} />
                </>
              )}
            </div>
          </div>
        )}

        {/* ── TAB: SUBMIT ── */}
        {activeTab === 'submit' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>📋 Chọn Bài tập</div>
                {asgns.filter(a => a.status === 'open').map(a => (
                  <div key={a.id} onClick={() => setSelAsgn(a)} style={{ padding: '9px 13px', borderRadius: 'var(--r6)', border: `1px solid ${selAsgn?.id === a.id ? 'var(--r)' : 'var(--b1)'}`, background: selAsgn?.id === a.id ? 'rgba(192,57,43,.09)' : 'var(--bg3)', cursor: 'pointer', marginBottom: '6px', transition: 'all .18s' }}>
                    <div style={{ fontWeight: 600, fontSize: '.83rem' }}>{a.title}</div>
                    <div style={{ fontSize: '.68rem', color: 'var(--t3)', marginTop: '2px' }}>DL: {fmtDate(a.deadline)}</div>
                  </div>
                ))}
                {selAsgn && (
                  <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r10)', padding: '13px', border: '1px solid var(--b1)', marginTop: '10px' }}>
                    <div style={{ fontSize: '.74rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '5px' }}>📖 ĐỀ BÀI</div>
                    <div style={{ fontSize: '.84rem', lineHeight: 1.7 }}>{selAsgn.description}</div>
                    <div style={{ display: 'flex', gap: '5px', marginTop: '9px', flexWrap: 'wrap' }}>
                      {(selAsgn.concepts || []).map((c: string) => <span key={c} className="badge bdp">{CON_EM[c]} {CON_LBL[c]}</span>)}
                    </div>
                  </div>
                )}
              </div>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '10px' }}>💻 Viết hoặc dán Code</div>
                <textarea className="input" style={{ fontFamily: 'var(--mono)', fontSize: '.79rem', minHeight: '260px', lineHeight: 1.75, background: 'var(--bg0)' }}
                  placeholder={'#include <iostream>\nusing namespace std;\n\nint main() {\n    // Viết code tại đây...\n    return 0;\n}'}
                  value={code} onChange={e => setCode(e.target.value)} />
                <div style={{ display: 'flex', gap: '9px', marginTop: '11px', flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" onClick={submit} disabled={submitting || !selAsgn}>
                    {submitting ? <><span className="spin" />Đang phân tích...</> : '🚀 Nộp bài & Phân tích'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setCode('#include <iostream>\nusing namespace std;\n\nvoid sapXep(int a[], int n) {\n    for (int i = 0; i < n-1; i++)\n        for (int j = i+1; j < n; j++)\n            if (a[i] > a[j]) {\n                int t = a[i]; a[i] = a[j]; a[j] = t;\n            }\n}\n\nint main() {\n    int n;\n    cout << "Nhap so phan tu: ";\n    cin >> n;\n    int a[100];\n    for (int i = 0; i < n; i++) cin >> a[i];\n    sapXep(a, n);\n    for (int i = 0; i < n; i++) cout << a[i] << " ";\n    return 0;\n}')}>📝 Code mẫu</button>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card card-sm">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>⚙️ LLM + UA Analysis Pipeline</div>
                {PIPE_STEPS.map((step, i) => (
                  <div key={i} className={`pipe-step ${pipeState[i] === 'active' ? 'active' : pipeState[i] === 'done' ? 'done' : ''}`}>
                    <div className="pipe-icon" style={{ background: pipeState[i] === 'done' ? 'rgba(16,185,129,.15)' : pipeState[i] === 'active' ? 'rgba(192,57,43,.15)' : 'var(--bg4)' }}>
                      {pipeState[i] === 'active' ? <span className="spin" /> : step.i}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '.79rem', fontWeight: 600 }}>{step.n}</div>
                      <div style={{ fontSize: '.68rem', color: 'var(--t3)', marginTop: '1px' }}>{step.d}</div>
                    </div>
                    <div style={{ fontSize: '.68rem' }}>
                      {pipeState[i] === 'done' ? <span style={{ color: '#34d399', fontWeight: 700 }}>✓</span> : pipeState[i] === 'active' ? <span className="spin" style={{ width: '12px', height: '12px' }} /> : <span style={{ color: 'var(--t3)' }}>⏳</span>}
                    </div>
                  </div>
                ))}
              </div>
              {subResult && subResult.status !== 'pending' && (
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '14px', borderBottom: '1px solid var(--b1)' }}>
                    <div><div style={{ fontWeight: 700, fontSize: '.88rem' }}>📊 Kết quả Phân tích</div><div style={{ fontSize: '.7rem', color: 'var(--t3)' }}>{selAsgn?.title}</div></div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.9rem', fontWeight: 900, color: scoreColor(subResult.score_total || 0) }}>{subResult.score_total || 0}</div>
                      <div style={{ fontSize: '.62rem', color: 'var(--t3)' }}>/100</div>
                      <span className={`badge ${subResult.status === 'passed' ? 'bdg' : subResult.status === 'failed' ? 'bdr' : 'bdy'}`} style={{ marginTop: '4px' }}>{subResult.status === 'passed' ? '✅ Passed' : subResult.status === 'failed' ? '❌ Failed' : '⚠️ Warning'}</span>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '9px', marginBottom: '13px' }}>
                    {[{ n: 'T1: Correctness', v: subResult.score_t1, m: 40, c: '#60a5fa' }, { n: 'T2: Quality', v: subResult.score_t2, m: 35, c: '#a78bfa' }, { n: 'T3: CT', v: subResult.score_t3, m: 25, c: '#fb923c' }].map(t => (
                      <div key={t.n} className="tier-blk" style={{ borderColor: t.c }}>
                        <div style={{ fontSize: '.62rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '3px' }}>{t.n}</div>
                        <div style={{ fontSize: '1.2rem', fontWeight: 800, color: t.c }}>{t.v || 0}<span style={{ fontSize: '.7rem' }}>/{t.m}</span></div>
                        <div className="prog-wrap" style={{ marginTop: '5px' }}><div className="prog-bar" style={{ width: `${((t.v || 0) / t.m) * 100}%`, background: t.c }} /></div>
                      </div>
                    ))}
                  </div>
                  {subResult.llm_feedback && (
                    <div className={`fb ${subResult.status === 'passed' ? 'fb-pass' : subResult.status === 'failed' ? 'fb-fail' : 'fb-warn'}`} style={{ marginBottom: '10px' }}>
                      <div className="fb-lbl">🤖 LLM ANALYSIS</div>
                      <div style={{ whiteSpace: 'pre-line' }}>{subResult.llm_feedback}</div>
                    </div>
                  )}
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:10 }}>
                    <span className="badge bdp">⚙️ Rubric: {subResult.grader_mode || 'deterministic-rubric'}</span>
                    <span className="badge bdg">🧪 Runner: {subResult.analysis?.execution?.execution_mode || (subResult.tests_total ? 'compiler-only' : 'no-tests')}</span>
                    <span className="badge bdn">🔍 {subResult.tests_passed || 0}/{subResult.tests_total || 0} tests</span>
                    <span className="badge bdn">Compiler: {subResult.analysis?.execution?.compiled === false ? 'Lỗi' : subResult.analysis?.execution?.compiled ? 'Đạt' : 'N/A'}</span>
                  </div>
                  {subResult.analysis?.execution?.notice && (
                    <div style={{ fontSize: '.72rem', color: 'var(--t2)', marginBottom: '8px', lineHeight: 1.45 }}>
                      {subResult.analysis.execution.notice}
                    </div>
                  )}
                  {subResult.ai_suspicion_flag ? (
                    <div className="fb fb-ai">
                      <div className="fb-lbl" style={{ color: '#f97316' }}>🚨 AI-GENERATED CODE ALERT — Confidence: {Math.round(subResult.ai_suspicion_confidence * 100)}%</div>
                      <div style={{ color: '#fed7aa', fontSize: '.79rem' }}>{subResult.ai_suspicion_reason}</div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB: PROFILE ── */}
        {activeTab === 'profile' && myProfile && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }} className="g2">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '3px' }}>🎯 Biểu đồ Năng lực Tổng hợp</div>
                <div style={{ fontSize: '.72rem', color: 'var(--t2)', marginBottom: '14px' }}>Tích lũy qua {Object.values(mySubs).filter(Boolean).length} buổi học</div>
                <div style={{ display: 'flex', justifyContent: 'center' }}><RadarChart mastery={myProfile.conceptMastery || {}} size={240} /></div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '14px', justifyContent: 'center' }}>
                  {Object.entries(myProfile.conceptMastery || {}).map(([c, v]: [string, any]) => (
                    <div key={c} style={{ fontSize: '.73rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ color: scoreColor(v) }}>★</span>
                      <span>{c}:</span>
                      <b style={{ color: scoreColor(v) }}>{v}%</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div><div style={{ fontWeight: 700, fontSize: '.83rem', color: '#34d399', marginBottom: '9px' }}>✅ Điểm mạnh</div>{(myProfile.strengths || []).map((x: string, i: number) => <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '7px', fontSize: '.76rem', color: 'var(--t2)', lineHeight: 1.5 }}><span style={{ color: '#34d399', flexShrink: 0 }}>★</span>{x}</div>)}</div>
                  <div><div style={{ fontWeight: 700, fontSize: '.83rem', color: '#f87171', marginBottom: '9px' }}>🎯 Cần cải thiện</div>{(myProfile.improvements || []).map((x: string, i: number) => <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '7px', fontSize: '.76rem', color: 'var(--t2)', lineHeight: 1.5 }}><span style={{ color: '#f87171', flexShrink: 0 }}>→</span>{x}</div>)}</div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '14px' }}>📅 Lịch sử Tiến trình</div>
                {asgns.map((a, i) => {
                  const sub = mySubs[a.id]
                  const sc = sub?.score_total || 0
                  const sbc = sub ? (STATUS_BADGE[sub.status] || STATUS_BADGE.pending) : STATUS_BADGE.pending
                  return (
                    <div key={a.id} style={{ display: 'flex', gap: '12px', padding: '10px 0', borderBottom: '1px solid var(--b1)', position: 'relative' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: sub ? (sub.status === 'passed' ? 'rgba(16,185,129,.2)' : sub.status === 'failed' ? 'rgba(248,113,113,.2)' : 'rgba(251,191,36,.2)') : 'var(--bg4)', border: `2px solid ${sub ? (sub.status === 'passed' ? '#34d399' : sub.status === 'failed' ? '#f87171' : '#fbbf24') : 'var(--b2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.78rem', flexShrink: 0 }}>{sbc.i}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <div style={{ fontSize: '.84rem', fontWeight: 600 }}>{a.title}</div>
                          <span style={{ fontSize: '.88rem', fontWeight: 800, color: scoreColor(sc) }}>{sc || '—'}</span>
                        </div>
                        <div style={{ fontSize: '.7rem', color: 'var(--t3)', marginTop: '2px' }}>{sub ? fmtDate(sub.submitted_at) : 'Chưa nộp'}</div>
                        {sub?.llm_feedback && <div style={{ fontSize: '.72rem', color: 'var(--t2)', marginTop: '3px', lineHeight: 1.5 }}>{sub.llm_feedback.substring(0, 80)}...</div>}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '11px' }}>🧠 Lỗi Tư duy Cần khắc phục</div>
                {(myProfile.misconceptions || []).length
                  ? (myProfile.misconceptions || []).map((m: string, i: number) => <div key={i} className="misc">{m}<div style={{ marginTop: '4px', fontSize: '.67rem', color: 'var(--t3)' }}>Gợi ý: Ôn lại concept và làm thêm bài tập liên quan</div></div>)
                  : <div style={{ textAlign: 'center', color: 'var(--t3)', padding: '22px', fontSize: '.82rem' }}>🎉 Chưa có lỗi tư duy nào được ghi nhận. Tiếp tục giữ vững!</div>}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'profile' && !myProfile && (
          <div className="card" style={{ textAlign: 'center', padding: '56px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📊</div>
            <div style={{ fontWeight: 600, color: 'var(--t2)' }}>Nộp ít nhất 1 bài tập để xem hồ sơ năng lực</div>
          </div>
        )}
      </div>
    </div>
  )
}
