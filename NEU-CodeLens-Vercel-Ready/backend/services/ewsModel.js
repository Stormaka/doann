import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')

export function predictEws(rows){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.env.PYTHON_BIN||'python3',[path.join(root,'research/predict_website_ews.py')],{stdio:['pipe','pipe','pipe']})
    let out='',err=''; const timer=setTimeout(()=>child.kill('SIGKILL'),10000)
    child.stdout.on('data',d=>out+=d); child.stderr.on('data',d=>err+=d)
    child.on('error',reject); child.on('close',code=>{clearTimeout(timer); if(code!==0)return reject(new Error(err||`EWS exited ${code}`)); try{resolve(JSON.parse(out))}catch(e){reject(e)}})
    child.stdin.end(JSON.stringify(rows))
  })
}
