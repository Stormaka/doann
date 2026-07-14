import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'

function getErrorMessage(error: any) {
  if (!error) return 'Đăng nhập thất bại'
  if (typeof error === 'string') return error
  if (typeof error.error === 'string') return error.error
  if (typeof error.message === 'string') return error.message
  return 'Đăng nhập thất bại'
}

const DEMOS = [
  { email: 'admin@neu.edu.vn', password: 'admin123', label: '🛡️ Quản trị hệ thống', role: 'Admin', color: '#60a5fa' },
  { email: 'teacher@neu.edu.vn', password: 'teacher123', label: '👨‍🏫 TS. Nguyễn Minh Đức', role: 'Giảng viên · LTCB-2026A', color: '#c0392b' },
  { email: 'an@neu.edu.vn', password: 'student123', label: '🚀 Nguyễn Văn An', role: 'Sinh viên Giỏi · 11201234', color: '#34d399' },
  { email: 'tuan@neu.edu.vn', password: 'student123', label: '⚠️ Lê Minh Tuấn', role: 'Sinh viên At-Risk · 11204567', color: '#fbbf24' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  const doLogin = async (e?: string, p?: string) => {
    const em = e || email, pw = p || password
    if (!em || !pw) { setErr('Vui lòng điền đầy đủ thông tin'); return }
    setLoading(true); setErr('')
    try {
      await login(em, pw)
      navigate('/')
    } catch (er: any) {
      setErr(getErrorMessage(er))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg0)', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
      {/* Background blobs */}
      <div style={{ position: 'absolute', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(192,57,43,.1) 0%,transparent 70%)', top: '-160px', left: '-120px', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(167,139,250,.07) 0%,transparent 70%)', bottom: '-80px', right: '-80px', pointerEvents: 'none' }} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', position: 'relative', zIndex: 1 }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(192,57,43,.1)', border: '1px solid rgba(192,57,43,.22)', borderRadius: '99px', padding: '5px 14px', fontSize: '.78rem', fontWeight: 600, color: '#e74c3c', marginBottom: '18px' }}>
            🔬 LLM + Understand-Anything · NEU 2026
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem,4vw,2.6rem)', fontWeight: 900, letterSpacing: '-.02em', marginBottom: '12px', lineHeight: 1.1 }}>
            NEU-CodeLens <span style={{ background: 'linear-gradient(135deg,#e74c3c,#a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Skills Lab</span>
          </h1>
          <p style={{ color: 'var(--t2)', fontSize: '.9rem', maxWidth: '500px', lineHeight: 1.7 }}>
            Hệ thống phân tích năng lực lập trình sinh viên qua từng buổi học, hỗ trợ bởi AI
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,420px) minmax(0,340px)', gap: '20px', width: '100%', maxWidth: '800px' }}>
          {/* Login form */}
          <div className="card" style={{ padding: '28px' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '22px' }}>Đăng nhập vào hệ thống</h2>
            <div style={{ marginBottom: '14px' }}>
              <label className="label">Email</label>
              <input id="login-email" className="input" type="email" placeholder="email@neu.edu.vn" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && doLogin()} />
            </div>
            <div style={{ marginBottom: '18px' }}>
              <label className="label">Mật khẩu</label>
              <input id="login-pass" className="input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && doLogin()} />
            </div>
            {err && <div style={{ color: '#f87171', fontSize: '.8rem', marginBottom: '12px', padding: '8px 12px', background: 'rgba(248,113,113,.08)', borderRadius: '6px', border: '1px solid rgba(248,113,113,.2)' }}>⚠️ {err}</div>}
            <button id="btn-login" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '11px' }} onClick={() => doLogin()} disabled={loading}>
              {loading ? <><span className="spin" />Đang xác thực...</> : '🔐 Đăng nhập'}
            </button>
            <div style={{ textAlign: 'center', color: 'var(--t3)', fontSize: '.74rem', marginTop: '14px' }}>
              Hệ thống demo — không cần đăng ký tài khoản mới
            </div>
          </div>

          {/* Demo accounts */}
          <div>
            <div style={{ fontSize: '.8rem', fontWeight: 700, color: 'var(--t2)', marginBottom: '12px' }}>⚡ Đăng nhập Demo nhanh</div>
            {DEMOS.map((d, i) => (
              <div key={i} className="card card-hover" style={{ marginBottom: '10px', padding: '14px', cursor: 'pointer', border: `1px solid ${d.color}22` }}
                onClick={() => { setEmail(d.email); setPassword(d.password); doLogin(d.email, d.password) }}>
                <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '3px' }}>{d.label}</div>
                <div style={{ fontSize: '.74rem', color: 'var(--t2)' }}>{d.role}</div>
                <div style={{ fontSize: '.68rem', color: 'var(--t3)', fontFamily: 'var(--mono)', marginTop: '5px' }}>{d.email} / {d.password}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Features */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '28px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {['🧠 3-Tier Rubric', '📊 Concept Heatmap', '🚨 Early Warning System', '🤖 AI Detection', '📈 Progress Tracking'].map(f => (
            <span key={f} className="badge bdn">{f}</span>
          ))}
        </div>
      </div>
    </div>
  )
}
