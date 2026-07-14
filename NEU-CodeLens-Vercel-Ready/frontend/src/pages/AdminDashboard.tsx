import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { admin } from '../api'
import { useAuth } from '../AuthContext'

export default function AdminDashboard() {
  const { logout } = useAuth(); const navigate = useNavigate()
  const [stats, setStats] = useState<any>({}); const [users, setUsers] = useState<any[]>([])
  const [validation,setValidation]=useState<any>(null)
  const load = () => Promise.all([admin.stats(), admin.users(),admin.researchValidation()]).then(([s,u,v]) => { setStats(s); setUsers(u);setValidation(v) })
  useEffect(() => { load().catch(() => {}) }, [])
  return <div style={{ minHeight:'100vh',background:'var(--bg0)',padding:24 }}><div style={{maxWidth:1100,margin:'0 auto'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24}}><h1>🛡️ Quản trị NEU-CodeLens</h1><button className="btn btn-ghost" onClick={()=>{logout();navigate('/login')}}>Đăng xuất</button></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:20}}>{[['Người dùng',stats.users],['Lớp học',stats.classrooms],['Bài tập',stats.assignments],['Bài nộp',stats.submissions]].map(x=><div className="card" key={x[0]}><div style={{color:'var(--t3)',fontSize:'.75rem'}}>{x[0]}</div><div style={{fontSize:'1.8rem',fontWeight:800}}>{x[1]||0}</div></div>)}</div>
    <div className="card"><h2 style={{fontSize:'1rem',marginBottom:14}}>Tài khoản và vai trò</h2>{users.map(u=><div key={u.id} style={{display:'grid',gridTemplateColumns:'1fr 1fr 180px',gap:12,padding:'10px 0',borderBottom:'1px solid var(--b1)',alignItems:'center'}}><b>{u.name}</b><span style={{color:'var(--t2)'}}>{u.email}</span><select className="input" value={u.role} disabled={u.role==='admin'} onChange={async e=>{await admin.setRole(u.id,e.target.value);load()}}><option value="student">student</option><option value="teacher">teacher</option><option value="admin">admin</option></select></div>)}</div>
    {validation&&<div className="card" style={{marginTop:20}}><h2 style={{fontSize:'1rem',marginBottom:6}}>Kiểm định Human–LLM độc lập — JorGPT</h2><p style={{color:'var(--t2)',fontSize:'.78rem',marginBottom:14}}>{validation.scope.responses} câu trả lời · {validation.scope.students} sinh viên ẩn danh · CC BY 4.0</p><div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:'.78rem'}}><thead><tr>{['Model','Pearson r','Kappa 4 mức','MAE','Trong ±1 điểm'].map(x=><th key={x} style={{textAlign:'left',padding:8,borderBottom:'1px solid var(--b1)'}}>{x}</th>)}</tr></thead><tbody>{validation.metrics.map((m:any)=><tr key={m.model}><td style={{padding:8}}><b>{m.model}</b></td><td>{m.pearson_r.toFixed(3)}</td><td>{m.cohen_kappa_4level.toFixed(3)}</td><td>{m.mae.toFixed(3)}</td><td>{(m.within_1_point*100).toFixed(1)}%</td></tr>)}</tbody></table></div></div>}
  </div></div>
}
