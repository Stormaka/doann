// @ts-nocheck
import React, { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { classrooms, assignments, profiles, submissions } from '../api'
import { ConceptHeatmap, RadarChart, scoreColor, PROFILE_BADGE, STATUS_BADGE, Loader, useToast, avBg, avTx, fmtDate, SessionChart, CodeBlock, ConceptTagInput } from '../components/ui'

import CodeGraph from '../components/CodeGraph'

const PIPE_STEPS = [
  { i: '📨', n: 'Nhận bài nộp', d: 'Xác thực file code, kiểm tra định dạng' },
  { i: '🔍', n: 'UA Scanner — AST', d: 'Phân tích cú pháp, xây dựng call graph' },
  { i: '📐', n: 'Static Analysis', d: 'Naming conventions, cyclomatic complexity' },
  { i: '⚙️', n: 'Test Runner', d: 'Chạy test cases, kiểm tra output' },
  { i: '🧠', n: 'LLM Rubric Analysis', d: 'Correctness + Code Quality + Computational Thinking' },
  { i: '💾', n: 'Cập nhật Hồ sơ', d: 'Merge kết quả vào student profile' },
]

export default function TeacherDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { toast, ToastContainer } = useToast()

  const [classroom, setClassroom] = useState<any>(null)
  const [students, setStudents] = useState<any[]>([])
  const [asgns, setAsgns] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [ewsData, setEwsData] = useState<any>(null)
  const [selStudent, setSelStudent] = useState<any>(null)
  const [selSvSessions, setSelSvSessions] = useState<any[]>([])
  const [selSession, setSelSession] = useState<any>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [svSearch, setSvSearch] = useState('')
  const [svFilter, setSvFilter] = useState('all')
  const [showCreateAsgn, setShowCreateAsgn] = useState(false)
  const [newAsgn, setNewAsgn] = useState({ title: '', description: '', deadline: '', lang: 'C++', concepts: [] as string[], sample_code: '', weight_t1: 40, weight_t2: 35, weight_t3: 25 })
  const [showSampleGraph, setShowSampleGraph] = useState(false)
  const [showStudentGraph, setShowStudentGraph] = useState(false)
  const [selAsgnId, setSelAsgnId] = useState<number | null>(null)
  const [asgnSubs, setAsgnSubs] = useState<any[]>([])
  const [asgnSubsLoading, setAsgnSubsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [classId, setClassId] = useState<number | null>(null)

  function getErrorMessage(error: any, fallback: string) {
    if (!error) return fallback
    if (typeof error === 'string') return error
    if (typeof error.error === 'string') return error.error
    if (typeof error.message === 'string') return error.message
    return fallback
  }

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const rooms: any[] = await classrooms.list()
      if (!rooms.length) return setLoading(false)
      const room = rooms[0]
      setClassroom(room); setClassId(room.id)
      const [svs, asgnList, statsData, ewsRes] = await Promise.all([
        classrooms.students(room.id),
        assignments.byClassroom(room.id),
        classrooms.stats(room.id),
        profiles.ews(room.id),
      ])
      setStudents(svs); setAsgns(asgnList); setStats(statsData); setEwsData(ewsRes)
    } catch (e: any) { toast(getErrorMessage(e, 'Lỗi tải dữ liệu'), true) }
    finally { setLoading(false) }
  }

  async function selectStudent(sv: any) {
    setSelStudent(sv); setSelSession(null)
    if (!classId) return
    try {
      const subs = await submissions.byStudent(sv.id, classId)
      setSelSvSessions(subs)
    } catch { setSelSvSessions([]) }
  }

  async function createAssignment() {
    if (!newAsgn.title || !classId) { toast('Điền đầy đủ thông tin', true); return }
    try {
      await assignments.create({ ...newAsgn, classroom_id: classId })
      toast('Đã tạo bài tập mới!')
      setShowCreateAsgn(false)
      setNewAsgn({ title: '', description: '', deadline: '', lang: 'C++', concepts: [], sample_code: '', weight_t1: 40, weight_t2: 35, weight_t3: 25 })
      setShowSampleGraph(false)
      const updated = await assignments.byClassroom(classId)
      setAsgns(updated)
    } catch (e: any) { toast(getErrorMessage(e, 'Lỗi tạo bài tập'), true) }
  }

  // All classroom concepts (aggregated from all assignments)
  const classroomConcepts = useMemo(() => {
    return [...new Set(students.flatMap(s => s.classroomConcepts || Object.keys(s.conceptMastery || {})))]
  }, [students])

  const selAsgn = useMemo(() => asgns.find(a => a.id === selAsgnId) || null, [asgns, selAsgnId])

  async function selectAssignment(a: any) {
    setSelAsgnId(a.id)
    setAsgnSubsLoading(true)
    try {
      const subs = await assignments.submissions(a.id)
      setAsgnSubs(subs)
    } catch { setAsgnSubs([]) }
    setAsgnSubsLoading(false)
  }

  const filtered = students.filter(s =>
    (!svSearch || s.name?.toLowerCase().includes(svSearch.toLowerCase()) || s.mssv?.includes(svSearch)) &&
    (svFilter === 'all' || s.profile_type === svFilter)
  )

  if (loading) return <div style={{ minHeight: '100vh', background: 'var(--bg0)', display: 'flex' }}><Loader msg="Đang tải dữ liệu..." /></div>

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg0)', display: 'flex', flexDirection: 'column' }}>
      <ToastContainer />
      {/* Nav */}
      <nav className="nav">
        <div className="nav-brand">
          <div className="nav-logo">🔬</div>
          <span>NEU-CodeLens <span style={{ color: 'var(--t3)', fontWeight: 400 }}>Skills Lab</span></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="badge bdr" style={{ fontSize: '.68rem' }}>🧠 LLM+UA Active</span>
          <div style={{ fontSize: '.8rem', color: 'var(--t2)' }}>{user?.name}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/login') }}>Đăng xuất</button>
        </div>
      </nav>

      <div className="page-wrap">
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
          <div>
            <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', marginBottom: '7px' }}>
              <span className="badge bdr">🏫 {classroom?.name}</span>
              <span className="badge bdb">{classroom?.lang} · {asgns.length} Bài tập</span>
              <span className="badge bdp">{classroom?.semester}</span>
            </div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-.02em', marginBottom: '3px' }}>Dashboard Giảng viên</h1>
            <p style={{ color: 'var(--t2)', fontSize: '.83rem' }}>Phân tích năng lực lập trình qua LLM + Understand-Anything Pipeline</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateAsgn(true)}>+ Tạo Bài tập mới</button>
        </div>

        {/* Stats */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '14px', marginBottom: '22px' }} className="g4">
            {[
              { l: 'Tổng Sinh viên', v: stats.studentCount, c: '#fff', ic: '👥', bg: 'rgba(255,255,255,.05)' },
              { l: 'Điểm TB Lớp', v: `${stats.avgScore}/100`, c: '#a78bfa', ic: '📊', bg: 'rgba(167,139,250,.12)' },
              { l: '⚠️ Nguy cơ Cao', v: stats.atRiskCount, c: '#f87171', ic: '🚨', bg: 'rgba(248,113,113,.12)' },
              { l: '🤖 Nghi vấn AI', v: stats.aiWarnCount, c: '#fbbf24', ic: '🛡️', bg: 'rgba(251,191,36,.12)' },
            ].map(s => (
              <div key={s.l} className="stat-card">
                <div><div className="stat-lbl">{s.l}</div><div className="stat-val" style={{ color: s.c }}>{s.v}</div></div>
                <div className="stat-icon" style={{ background: s.bg }}>{s.ic}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="tabs" style={{ marginBottom: '20px' }}>
          {[['overview', '📊 Tổng quan'], ['assignments', '📋 Bài tập'], ['students', '👥 Sinh viên'], ['ews', '🚨 EWS & Cảnh báo']].map(([id, lbl]) => (
            <button key={id} className={`tab ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>{lbl}</button>
          ))}
        </div>

        {/* ── TAB: OVERVIEW ── */}
        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '20px', alignItems: 'start' }} className="g2">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: '4px' }}>🌡️ Concept Heatmap — Ma trận Năng lực Toàn lớp</div>
                <div style={{ fontSize: '.74rem', color: 'var(--t2)', marginBottom: '16px' }}>Hàng = Sinh viên · Cột = Khái niệm · Màu: 🔴 Yếu → 🟢 Tốt</div>
                <ConceptHeatmap students={students} />
              </div>
              {stats?.sessionProgress && (
                <div className="card">
                  <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: '3px' }}>📈 Điểm TB Lớp theo Buổi học</div>
                  <div style={{ fontSize: '.74rem', color: 'var(--t2)', marginBottom: '14px' }}>Điểm trung bình theo từng bài tập đã giao</div>
                  <svg viewBox="0 0 600 180" style={{ width: '100%', overflow: 'visible' }}>
                    {[0, 25, 50, 75, 100].map(g => { const y = 16 + 136 * (1 - g / 100); return <g key={g}><line x1="42" y1={y} x2="584" y2={y} stroke="rgba(255,255,255,.04)" strokeWidth="1" /><text x="37" y={y + 4} textAnchor="end" fontSize="9" fill="#525c6b">{g}</text></g> })}
                    {stats.sessionProgress.map((sp: any, i: number) => {
                      const x = 42 + 542 * (i / Math.max(stats.sessionProgress.length - 1, 1))
                      const y = 16 + 136 * (1 - (sp.avg_score || 0) / 100)
                      return <g key={i}>
                        {i > 0 && (() => { const prev = stats.sessionProgress[i - 1]; const px = 42 + 542 * ((i - 1) / Math.max(stats.sessionProgress.length - 1, 1)); const py = 16 + 136 * (1 - (prev.avg_score || 0) / 100); return <line x1={px} y1={py} x2={x} y2={y} stroke="#a78bfa" strokeWidth="1.8" /> })()}
                        <circle cx={x} cy={y} r={4} fill="#a78bfa" stroke="#07090c" strokeWidth="1.5" />
                        <text x={x} y={168} textAnchor="middle" fontSize="9" fill="#525c6b">B{i + 1}</text>
                        <text x={x} y={y - 8} textAnchor="middle" fontSize="8" fill="#a78bfa">{Math.round(sp.avg_score || 0)}</text>
                      </g>
                    })}
                  </svg>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card card-sm">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>⚡ Cảnh báo Nhanh</div>
                {ewsData?.atRisk?.map((s: any) => (
                  <div key={s.id} className="ews ews-d">
                    <div style={{ fontSize: '1.1rem' }}>🚨</div>
                    <div><b style={{ fontSize: '.83rem' }}>{s.name}</b><br /><span style={{ fontSize: '.73rem', color: 'var(--t2)' }}>Điểm: {s.overall_score}/100 · Risk: {Math.round(s.risk_score * 100)}%</span></div>
                  </div>
                ))}
                {ewsData?.aiWarning?.map((s: any) => (
                  <div key={s.id} className="ews ews-w">
                    <div style={{ fontSize: '1.1rem' }}>🤖</div>
                    <div><b style={{ fontSize: '.83rem' }}>{s.name}</b><br /><span style={{ fontSize: '.73rem', color: 'var(--t2)' }}>{s.ai_flag_count} buổi có nghi vấn AI</span></div>
                  </div>
                ))}
                {!ewsData?.atRisk?.length && !ewsData?.aiWarning?.length && <div style={{ textAlign: 'center', color: 'var(--t3)', padding: '12px', fontSize: '.82rem' }}>✅ Không có cảnh báo nghiêm trọng</div>}
              </div>
              <div className="card card-sm">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>📐 Năng lực TB Toàn lớp</div>
                {classroomConcepts.length === 0 ? (
                  <div style={{ color: 'var(--t3)', fontSize: '.78rem', textAlign: 'center', padding: 12 }}>Chưa có dữ liệu khái niệm</div>
                ) : classroomConcepts.slice(0, 8).map(c => {
                  const avg = students.length ? Math.round(students.reduce((a, s) => a + (s.conceptMastery?.[c] || 0), 0) / students.length) : 0
                  return <div key={c} className="cbar"><span className="cbar-lbl">★ {c}</span><div style={{ flex: 1 }}><div className="prog-wrap"><div className="prog-bar" style={{ width: `${avg}%`, background: scoreColor(avg) }} /></div></div><span className="cbar-pct" style={{ color: scoreColor(avg) }}>{avg}%</span></div>
                })}
              </div>
              <div className="card card-sm">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '12px' }}>🔬 UA Pipeline Status</div>
                {[['📨', 'Code Receiver'], ['🔍', 'AST Scanner'], ['📐', 'Static Analyzer'], ['⚙️', 'Test Runner'], ['🧠', 'LLM Engine']].map(([ic, n]) => (
                  <div key={n} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 0', borderBottom: '1px solid var(--b1)' }}>
                    <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981', flexShrink: 0 }} />
                    <span style={{ fontSize: '.73rem', color: 'var(--t2)' }}>{ic} {n}</span>
                    <span style={{ marginLeft: 'auto', fontSize: '.64rem', color: '#10b981', fontWeight: 700 }}>READY</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: ASSIGNMENTS ── */}
        {activeTab === 'assignments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Assignment list */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
              {asgns.map(a => (
                <div key={a.id} className={`card card-sm card-hover`}
                  onClick={() => selectAssignment(a)}
                  style={{ borderColor: selAsgnId === a.id ? 'rgba(192,57,43,.5)' : 'var(--b1)', background: selAsgnId === a.id ? 'rgba(192,57,43,.06)' : 'var(--bg2)', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 5 }}>
                        <span className={`badge ${a.status === 'open' ? 'bdg' : 'bdn'}`}>{a.status === 'open' ? '🟢 Mở' : '⚫ Đóng'}</span>
                        <span className="badge bdn" style={{ fontSize: '.62rem' }}>{a.lang || 'C++'}</span>
                        <span style={{ fontSize: '.65rem', color: 'var(--t3)' }}>DL: {fmtDate(a.deadline)}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '.87rem', marginBottom: 3 }}>{a.title}</div>
                      <div style={{ fontSize: '.73rem', color: 'var(--t2)', marginBottom: 7, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.description}</div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(a.concepts || []).slice(0, 4).map((c: string) => <span key={c} className="badge bdp" style={{ fontSize: '.6rem' }}>★ {c}</span>)}
                        {(a.concepts || []).length > 4 && <span className="badge bdn" style={{ fontSize: '.6rem' }}>+{(a.concepts||[]).length - 4}</span>}
                      </div>
                    </div>
                    <div style={{ textAlign: 'center', flexShrink: 0 }}>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: scoreColor(a.avgScore || 0) }}>{a.submitted_count || 0}</div>
                      <div style={{ fontSize: '.62rem', color: 'var(--t3)' }}>/{students.length} nộp</div>
                      <div style={{ fontSize: '.7rem', fontWeight: 700, color: scoreColor(a.avgScore||0), marginTop: 3 }}>{a.avgScore||0}đ</div>
                    </div>
                  </div>
                  {a.sample_code && <div style={{ marginTop: 8, fontSize: '.65rem', color: '#34d399' }}>✅ Có đáp án mẫu</div>}
                </div>
              ))}
            </div>

            {/* Submission graphs for selected assignment */}
            {selAsgn && (
              <div>
                <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                  🔬 Code Graphs — <span style={{ color: 'var(--r)' }}>{selAsgn.title}</span>
                  <span style={{ fontSize: '.72rem', fontWeight: 400, color: 'var(--t3)' }}>Code Knowledge Graph của từng sinh viên sau khi nộp bài</span>
                </div>

                {/* Sample answer graph */}
                {selAsgn.sample_code && (
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontSize: '.78rem', fontWeight: 700, color: '#34d399', marginBottom: 8 }}>💡 Đáp án Mẫu — Graph chuẩn</div>
                    <CodeGraph code={selAsgn.sample_code} lang={selAsgn.lang || 'C++'} concepts={selAsgn.concepts || []} height={360} title={`Graph Mẫu — ${selAsgn.title}`} />
                  </div>
                )}

                {asgnSubsLoading ? (
                  <div style={{ textAlign: 'center', padding: 40, color: 'var(--t3)' }}>⏳ Đang tải submissions...</div>
                ) : asgnSubs.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 40, color: 'var(--t3)', fontSize: '.82rem', background: 'var(--bg2)', borderRadius: 'var(--r14)', border: '1px dashed var(--b1)' }}>Chưa có sinh viên nộp bài</div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(460px, 1fr))', gap: 18 }}>
                    {asgnSubs.filter(s => s.code && s.code.trim()).map(sub => {
                      const sv = students.find(s => s.id === sub.student_id)
                      const pb = STATUS_BADGE[sub.status] || STATUS_BADGE['pending']
                      return (
                        <div key={sub.id}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <div style={{ fontWeight: 700, fontSize: '.82rem' }}>{sub.student_name || sv?.name || `SV #${sub.student_id}`}</div>
                            <span className={`badge ${pb.c}`} style={{ fontSize: '.62rem' }}>{pb.i} {pb.l}</span>
                            <span style={{ fontSize: '.72rem', color: 'var(--t3)', marginLeft: 'auto' }}>🏆 {sub.score_total || 0}/100</span>
                            <span style={{ fontSize: '.68rem', color: 'var(--t3)' }}>Lần {sub.attempt_number}</span>
                          </div>
                          <CodeGraph
                            code={sub.code}
                            lang={selAsgn.lang || 'C++'}
                            concepts={selAsgn.concepts || []}
                            height={320}
                            title={`${sub.student_name || 'Sinh viên'} — ${selAsgn.title}`}
                            studentName={sub.student_name}
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Charts row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }} className="g2">
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: 12 }}>📊 Tỉ lệ Nộp bài theo Buổi</div>
                {asgns.map((a, i) => {
                  const sub = a.submitted_count || 0
                  const pct = students.length ? Math.round(sub / students.length * 100) : 0
                  return <div key={a.id} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.75rem', marginBottom: 3 }}>
                      <span style={{ fontWeight: 600 }}>B{i+1} — {a.title.split(':')[1]?.trim() || a.title}</span>
                      <span style={{ color: scoreColor(a.avgScore||0) }}>{sub}/{students.length} · {a.avgScore||0}đ</span>
                    </div>
                    <div className="prog-wrap"><div className="prog-bar" style={{ width: `${pct}%`, background: scoreColor(a.avgScore||0) }} /></div>
                  </div>
                })}
              </div>
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: 12 }}>📐 Năng lực TB Toàn lớp (Top 8 concepts)</div>
                {classroomConcepts.length === 0 ? (
                  <div style={{ color: 'var(--t3)', fontSize: '.78rem', textAlign: 'center', padding: 12 }}>Chưa có dữ liệu</div>
                ) : classroomConcepts.slice(0, 8).map(c => {
                  const avg = students.length ? Math.round(students.reduce((a, s) => a + (s.conceptMastery?.[c] || 0), 0) / students.length) : 0
                  return <div key={c} className="cbar"><span className="cbar-lbl">★ {c}</span><div style={{ flex: 1 }}><div className="prog-wrap"><div className="prog-bar" style={{ width: `${avg}%`, background: scoreColor(avg) }} /></div></div><span className="cbar-pct" style={{ color: scoreColor(avg) }}>{avg}%</span></div>
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: STUDENTS ── */}
        {activeTab === 'students' && (
          <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '20px', alignItems: 'start' }} className="g2">
            <div style={{ position: 'sticky', top: '70px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="card card-sm">
                <input className="input" placeholder="🔍 Tìm tên, MSSV..." value={svSearch} onChange={e => setSvSearch(e.target.value)} style={{ marginBottom: '9px' }} />
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {[['all', 'Tất cả'], ['advanced', '🚀 Giỏi'], ['on-track', '✅ Đạt'], ['at-risk', '⚠️ Nguy cơ'], ['ai-warning', '🤖 AI']].map(([v, l]) => (
                    <button key={v} onClick={() => setSvFilter(v)} style={{ padding: '3px 9px', fontSize: '.68rem', fontWeight: 700, borderRadius: '99px', border: '1px solid var(--b2)', background: svFilter === v ? 'var(--r)' : 'var(--bg3)', color: '#fff', cursor: 'pointer' }}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="card card-sm" style={{ padding: '7px', maxHeight: '60vh', overflowY: 'auto' }}>
                {filtered.map((s, si) => {
                  const pb = PROFILE_BADGE[s.profile_type] || PROFILE_BADGE['on-track']
                  return <div key={s.id} className={`sv-row ${selStudent?.id === s.id ? 'selected' : ''}`} onClick={() => selectStudent(s)}>
                    <div className="avatar" style={{ width: '36px', height: '36px', background: avBg(si), color: avTx(si), fontSize: '.82rem' }}>{s.name?.split(' ').slice(-1)[0]?.slice(0, 2).toUpperCase() || '??'}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ fontWeight: 600, fontSize: '.85rem' }}>{s.name}</span><span className={`badge ${pb.c}`} style={{ fontSize: '.6rem' }}>{pb.i} {pb.l}</span></div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}><span style={{ fontSize: '.7rem', color: 'var(--t3)', fontFamily: 'var(--mono)' }}>{s.mssv}</span><span style={{ fontSize: '.7rem', fontWeight: 700, color: scoreColor(s.overall_score || 0) }}>{s.overall_score || 0}/100</span></div>
                    </div>
                  </div>
                })}
              </div>
            </div>
            {selStudent ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', paddingBottom: '18px', borderBottom: '1px solid var(--b1)' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <div className="avatar" style={{ width: '48px', height: '48px', fontSize: '1rem', background: avBg(students.indexOf(selStudent)), color: avTx(students.indexOf(selStudent)) }}>{selStudent.name?.split(' ').slice(-1)[0]?.slice(0, 2).toUpperCase()}</div>
                      <div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{selStudent.name}</div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                          <span style={{ fontSize: '.74rem', color: 'var(--t2)' }}>MSSV: <b style={{ fontFamily: 'var(--mono)' }}>{selStudent.mssv}</b></span>
                          <span className={`badge ${(PROFILE_BADGE[selStudent.profile_type] || PROFILE_BADGE['on-track']).c}`}>{(PROFILE_BADGE[selStudent.profile_type] || PROFILE_BADGE['on-track']).i} {(PROFILE_BADGE[selStudent.profile_type] || PROFILE_BADGE['on-track']).l}</span>
                          {selStudent.ai_flag_count > 0 && <span className="badge bdy">🤖 {selStudent.ai_flag_count} AI flags</span>}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '.64rem', color: 'var(--t3)', fontWeight: 700 }}>ĐIỂM TB</div>
                      <div style={{ fontSize: '2rem', fontWeight: 900, color: scoreColor(selStudent.overall_score || 0) }}>{selStudent.overall_score || 0}</div>
                      <div style={{ fontSize: '.64rem', color: 'var(--t3)' }}>{selStudent.trend === 'improving' ? '📈 Tốt hơn' : selStudent.trend === 'declining' ? '📉 Giảm' : '➡️ Ổn định'}</div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '20px', alignItems: 'start' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '8px' }}>BIỂU ĐỒ NĂNG LỰC</div>
                      <RadarChart mastery={selStudent.conceptMastery || {}} size={190} />
                    </div>
                    <div>
                      <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '10px' }}>CHỈ SỐ THÀNH THẠO</div>
                      {Object.entries(selStudent.conceptMastery || {}).map(([c, v]: [string, any]) => (
                        <div key={c} className="cbar"><span className="cbar-lbl">★ {c}</span><div style={{ flex: 1 }}><div className="prog-wrap"><div className="prog-bar" style={{ width: `${v}%`, background: scoreColor(v) }} /></div></div><span className="cbar-pct" style={{ color: scoreColor(v) }}>{v}%</span></div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="card">
                  <div style={{ fontWeight: 700, marginBottom: '14px' }}>📅 Lịch sử Buổi học — Click để xem code + feedback</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '9px' }}>
                    {selSvSessions.map((sess, i) => {
                      const sb = STATUS_BADGE[sess.status] || STATUS_BADGE.pending
                      return <div key={i} className={`sess-card ${selSession?.assignment_id === sess.assignment_id ? 'active' : ''}`} onClick={() => setSelSession(sess)}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}><span style={{ fontSize: '.66rem', fontWeight: 700, color: 'var(--t3)' }}>B{i + 1}</span>{sess.ai_suspicion_flag ? <span className="badge bdy" style={{ fontSize: '.56rem' }}>🤖 AI</span> : null}</div>
                        <div style={{ fontSize: '.75rem', fontWeight: 600, lineHeight: 1.3, marginBottom: '7px' }}>{sess.assignment_title?.replace(/Buổi \d+: /, '') || `Bài ${i + 1}`}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className={`badge ${sb.c}`} style={{ fontSize: '.58rem' }}>{sb.i} {sb.l}</span><span style={{ fontSize: '.88rem', fontWeight: 800, color: scoreColor(sess.score_total || 0) }}>{sess.score_total || '—'}</span></div>
                        <div style={{ fontSize: '.64rem', color: 'var(--t3)', marginTop: '4px' }}>{sess.attempt_number || 0} lần nộp</div>
                      </div>
                    })}
                  </div>
                </div>
                {selSession && (
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '.95rem' }}>{selSession.assignment_title}</div>
                        <div style={{ fontSize: '.72rem', color: 'var(--t2)', marginTop: '2px' }}>{selSession.attempt_number} lần nộp · {fmtDate(selSession.submitted_at)}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ fontSize: '1.5rem', fontWeight: 900, color: scoreColor(selSession.score_total || 0) }}>{selSession.score_total || '—'}</div>
                        <button className="btn btn-ghost btn-sm" onClick={() => setShowStudentGraph(v => !v)} title="Toggle Code Graph">
                          {showStudentGraph ? '📄 Ẩn Graph' : '🔬 Xem Graph'}
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '9px', marginBottom: '14px' }}>
                      {[{ n: 'T1 Correctness', v: selSession.score_t1, max: 40, c: '#60a5fa' }, { n: 'T2 Code Quality', v: selSession.score_t2, max: 35, c: '#a78bfa' }, { n: 'T3 CT', v: selSession.score_t3, max: 25, c: '#fb923c' }].map(t => (
                        <div key={t.n} className="tier-blk" style={{ borderColor: t.c }}>
                          <div style={{ fontSize: '.62rem', fontWeight: 700, color: 'var(--t3)', marginBottom: '3px' }}>{t.n}</div>
                          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: t.c }}>{t.v || 0}<span style={{ fontSize: '.72rem' }}>/{t.max}</span></div>
                          <div className="prog-wrap" style={{ marginTop: '5px' }}><div className="prog-bar" style={{ width: `${((t.v || 0) / t.max) * 100}%`, background: t.c }} /></div>
                        </div>
                      ))}
                    </div>
                    {selSession.llm_feedback && (
                      <div className={`fb ${selSession.status === 'passed' ? 'fb-pass' : selSession.status === 'failed' ? 'fb-fail' : 'fb-warn'}`} style={{ marginBottom: '11px' }}>
                        <div className="fb-lbl">🤖 LLM ANALYSIS FEEDBACK</div>
                        <div style={{ whiteSpace: 'pre-line' }}>{selSession.llm_feedback}</div>
                      </div>
                    )}
                    {selSession.ai_suspicion_flag ? (
                      <div className="fb fb-ai" style={{ marginBottom: '11px' }}>
                        <div className="fb-lbl" style={{ color: '#f97316' }}>🚨 AI-GENERATED CODE — Confidence: {Math.round(selSession.ai_suspicion_confidence * 100)}%</div>
                        <div style={{ color: '#fed7aa' }}>{selSession.ai_suspicion_reason}</div>
                      </div>
                    ) : null}
                    {/* Code + Graph side by side */}
                    {selSession.code && (
                      showStudentGraph ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                          <div>
                            <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--t3)', marginBottom: 6, textTransform: 'uppercase' }}>💻 Code Sinh viên</div>
                            <CodeBlock code={selSession.code} lang={selSession.lang || selSession.concepts?.[0] ? 'C++' : 'C++'} />
                          </div>
                          <div>
                            <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--t3)', marginBottom: 6, textTransform: 'uppercase' }}>🔬 Knowledge Graph</div>
                            <CodeGraph
                              code={selSession.code}
                              lang={selSession.lang || 'C++'}
                              concepts={selSession.concepts || []}
                              height={360}
                              title={`Code Graph — ${selStudent.name?.split(' ').pop()}`}
                              compact={false}
                            />
                          </div>
                        </div>
                      ) : (
                        <CodeBlock code={selSession.code} lang={selSession.lang || 'C++'} />
                      )
                    )}
                  </div>
                )}

                {selStudent.misconceptions?.length > 0 && (
                  <div className="card">
                    <div style={{ fontWeight: 700, marginBottom: '10px' }}>🧠 Lỗi Tư duy Tích lũy</div>
                    {selStudent.misconceptions.map((m: string, i: number) => <div key={i} className="misc">{m}</div>)}
                  </div>
                )}
              </div>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: '56px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '12px' }}>👆</div>
                <div style={{ fontWeight: 600, color: 'var(--t2)' }}>Chọn một sinh viên để xem hồ sơ năng lực chi tiết</div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: EWS ── */}
        {activeTab === 'ews' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }} className="g2">
            <div className="card">
              <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: '4px' }}>🚨 At-Risk Students</div>
              <div style={{ fontSize: '.74rem', color: 'var(--t2)', marginBottom: '14px' }}>Phát hiện qua điểm số, lịch sử nộp và LLM analysis</div>
              {ewsData?.atRisk?.map((s: any) => (
                <div key={s.id} className="ews ews-d" style={{ flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '9px', alignItems: 'center' }}>
                    <div className="avatar" style={{ width: '34px', height: '34px', background: avBg(students.findIndex(x => x.id === s.id)), color: avTx(students.findIndex(x => x.id === s.id)), fontSize: '.76rem' }}>{s.name?.split(' ').slice(-1)[0]?.slice(0, 2).toUpperCase()}</div>
                    <div><b style={{ fontSize: '.88rem' }}>{s.name} ({s.mssv})</b><br /><span style={{ fontSize: '.72rem', color: 'var(--t2)' }}>Điểm: {s.overall_score}/100 · Risk: {Math.round(s.risk_score * 100)}%</span></div>
                  </div>
                  {JSON.parse(s.misconceptions_json || '[]').slice(0, 2).map((m: string, i: number) => <div key={i} className="misc" style={{ fontSize: '.72rem' }}>{m}</div>)}
                  <div style={{ display: 'flex', gap: '7px' }}>
                    <button className="btn btn-sm btn-danger" onClick={() => toast(`Đã gửi cảnh báo đến ${s.name}`)}>📧 Gửi cảnh báo</button>
                    <button className="btn btn-sm btn-secondary" onClick={() => { setActiveTab('students'); selectStudent(students.find(x => x.id === s.id)) }}>👁️ Xem hồ sơ</button>
                  </div>
                </div>
              ))}
              {!ewsData?.atRisk?.length && <div style={{ textAlign: 'center', color: 'var(--t3)', padding: '24px', fontSize: '.82rem' }}>✅ Không có sinh viên nguy cơ cao</div>}
            </div>
            <div className="card">
              <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: '4px' }}>🤖 AI-Generated Code Alerts</div>
              <div style={{ fontSize: '.74rem', color: 'var(--t2)', marginBottom: '14px' }}>Phát hiện phong cách code bất thường qua nhiều buổi</div>
              {ewsData?.aiWarning?.map((s: any) => (
                <div key={s.id} className="ews ews-w" style={{ flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '9px', alignItems: 'center' }}>
                    <div className="avatar" style={{ width: '34px', height: '34px', background: avBg(students.findIndex(x => x.id === s.id)), color: avTx(students.findIndex(x => x.id === s.id)), fontSize: '.76rem' }}>{s.name?.split(' ').slice(-1)[0]?.slice(0, 2).toUpperCase()}</div>
                    <div><b style={{ fontSize: '.88rem' }}>{s.name} ({s.mssv})</b><br /><span style={{ fontSize: '.72rem', color: 'var(--t2)' }}>{s.ai_flag_count} buổi bị cảnh báo AI</span></div>
                  </div>
                  <div style={{ display: 'flex', gap: '7px' }}>
                    <button className="btn btn-sm btn-secondary" onClick={() => toast(`Đã lên lịch phỏng vấn ${s.name}`)}>🎤 Lên lịch phỏng vấn</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => { setActiveTab('students'); selectStudent(students.find(x => x.id === s.id)) }}>👁️ Xem</button>
                  </div>
                </div>
              ))}
              {!ewsData?.aiWarning?.length && <div style={{ textAlign: 'center', color: 'var(--t3)', padding: '24px', fontSize: '.82rem' }}>✅ Không có nghi vấn AI</div>}
            </div>
            <div className="card" style={{ gridColumn: '1/-1' }}>
              <div style={{ fontWeight: 700, fontSize: '.95rem', marginBottom: '16px' }}>📊 Rubric 3 Tầng — Phân tích Chi tiết</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '14px' }}>
                {[{ n: 'Tầng 1: Correctness', desc: 'Cú pháp · Chức năng · Edge cases', max: 40, c: '#60a5fa', items: ['Cú pháp đúng (10đ)', 'Pass test cases cơ bản (20đ)', 'Xử lý edge cases (10đ)'] }, { n: 'Tầng 2: Code Quality', desc: 'Đặt tên · Tài liệu · Cấu trúc · Idiomatic', max: 35, c: '#a78bfa', items: ['Đặt tên biến/hàm rõ (10đ)', 'Comment phù hợp (8đ)', 'Cấu trúc rõ ràng (12đ)', 'Idiomatic code (5đ)'] }, { n: 'Tầng 3: Comp. Thinking', desc: 'Phân rã · Trừu tượng · Tái sử dụng', max: 25, c: '#fb923c', items: ['Phân rã bài toán (8đ)', 'Trừu tượng hóa (7đ)', 'Tái sử dụng pattern (5đ)', 'Chiến lược Debug (5đ)'] }].map(t => (
                  <div key={t.n} style={{ background: 'var(--bg3)', border: '1px solid var(--b1)', borderRadius: 'var(--r14)', padding: '18px', borderTop: `3px solid ${t.c}` }}>
                    <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '3px' }}>{t.n}</div>
                    <div style={{ fontSize: '.7rem', color: 'var(--t3)', marginBottom: '10px' }}>{t.desc}</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 900, color: t.c, marginBottom: '6px' }}>/{t.max}</div>
                    {t.items.map(it => <div key={it} style={{ fontSize: '.7rem', color: 'var(--t2)', display: 'flex', gap: '5px', marginBottom: '3px' }}><span style={{ color: t.c }}>•</span>{it}</div>)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Assignment Modal */}
      {showCreateAsgn && (
        <div className="ov2 open" onClick={e => e.target === e.currentTarget && setShowCreateAsgn(false)}>
          <div className="mp2" style={{ maxWidth: 760, width: '96vw', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--b1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'var(--bg2)', zIndex: 10 }}>
              <b>+ Tạo Bài tập Mới</b>
              <button style={{ background: 'none', border: 'none', color: 'var(--t2)', cursor: 'pointer', fontSize: '1.1rem' }} onClick={() => { setShowCreateAsgn(false); setShowSampleGraph(false) }}>✕</button>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>

              {/* Row 1: Title + Lang */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 10 }}>
                <div><label className="label">Tên buổi học *</label><input className="input" placeholder="VD: Buổi 7: Con trỏ & Địa chỉ" value={newAsgn.title} onChange={e => setNewAsgn({ ...newAsgn, title: e.target.value })} /></div>
                <div>
                  <label className="label">Ngôn ngữ</label>
                  <select className="input" value={newAsgn.lang} onChange={e => setNewAsgn({ ...newAsgn, lang: e.target.value, concepts: [] })}>
                    {['C++','C','Python','JavaScript','TypeScript','Java'].map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              {/* Đề bài */}
              <div><label className="label">Đề bài / Yêu cầu</label><textarea className="input" rows={3} placeholder="Mô tả yêu cầu bài tập, input/output mong đợi..." value={newAsgn.description} onChange={e => setNewAsgn({ ...newAsgn, description: e.target.value })} /></div>

              {/* Deadline */}
              <div><label className="label">Deadline</label><input className="input" type="datetime-local" value={newAsgn.deadline} onChange={e => setNewAsgn({ ...newAsgn, deadline: e.target.value })} /></div>

              {/* 🏷️ Dynamic Concepts */}
              <div>
                <label className="label" style={{ marginBottom: 8, display: 'block' }}>🏷️ Khái niệm cần đánh giá <span style={{ color: 'var(--t3)', fontWeight: 400, fontSize: '.72rem' }}>— tự do với ngôn ngữ bất kỳ</span></label>
                <ConceptTagInput
                  value={newAsgn.concepts}
                  onChange={tags => setNewAsgn({ ...newAsgn, concepts: tags })}
                  lang={newAsgn.lang}
                />
                {newAsgn.concepts.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                    {newAsgn.concepts.map(c => <span key={c} className="badge bdp">★ {c}</span>)}
                  </div>
                )}
              </div>

              {/* 💡 Sample Code + CodeGraph */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <label className="label" style={{ marginBottom: 0 }}>💡 Đáp án Mẫu <span style={{ color: 'var(--t3)', fontWeight: 400, fontSize: '.72rem' }}>(chỉ giảng viên thấy)</span></label>
                  <button className="btn btn-ghost btn-sm" onClick={() => setShowSampleGraph(s => !s)} disabled={!newAsgn.sample_code.trim()}>
                    {showSampleGraph ? '📄 Ẩn Graph' : '🔬 Xem Graph'}
                  </button>
                </div>
                <textarea className="input" style={{ fontFamily: 'var(--mono)', fontSize: '.78rem', minHeight: 160, lineHeight: 1.7, background: 'var(--bg0)' }}
                  placeholder={`// Nhập đáp án mẫu cho ${newAsgn.lang}...\n// Graph sẽ tự động hiện cấu trúc code bên dưới`}
                  value={newAsgn.sample_code}
                  onChange={e => setNewAsgn({ ...newAsgn, sample_code: e.target.value })} />
                {showSampleGraph && newAsgn.sample_code.trim() && (
                  <div style={{ marginTop: 12 }}>
                    <CodeGraph code={newAsgn.sample_code} lang={newAsgn.lang} concepts={newAsgn.concepts} height={360} title="Knowledge Graph — Đáp án Mẫu" />
                  </div>
                )}
                {newAsgn.sample_code.trim() && !showSampleGraph && (
                  <div style={{ marginTop: 6, fontSize: '.7rem', color: 'var(--t3)' }}>✅ Đã có đáp án mẫu · Nhấn "Xem Graph" để preview cấu trúc code</div>
                )}
              </div>

              {/* Rubric weights */}
              <div>
                <label className="label" style={{ marginBottom: 8, display: 'block' }}>⚖️ Trọng số Rubric 3 Tầng</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  {[['T1: Correctness', 'weight_t1', '#60a5fa'], ['T2: Code Quality', 'weight_t2', '#a78bfa'], ['T3: Comp. Thinking', 'weight_t3', '#fb923c']].map(([lbl, key, c]) => (
                    <div key={key} style={{ flex: 1 }}>
                      <div style={{ fontSize: '.72rem', color: c, marginBottom: 3, fontWeight: 600 }}>{lbl}</div>
                      <input className="input" type="number" min={5} max={70} value={(newAsgn as any)[key]} onChange={e => setNewAsgn({ ...newAsgn, [key]: +e.target.value })} />
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: '.68rem', color: 'var(--t3)', marginTop: 5 }}>Tổng: {newAsgn.weight_t1 + newAsgn.weight_t2 + newAsgn.weight_t3}/100 điểm</div>
              </div>

              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} onClick={createAssignment}>
                ✓ Tạo bài tập & thông báo sinh viên
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
