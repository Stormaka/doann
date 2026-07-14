import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

function run(command, args, { cwd, input = '', timeout = 5000 } = {}) {
  return new Promise(resolve => {
    const child = spawn(command, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = '', timedOut = false
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL') }, timeout)
    child.stdout.on('data', d => { if (stdout.length < 64_000) stdout += d })
    child.stderr.on('data', d => { if (stderr.length < 64_000) stderr += d })
    child.on('error', e => { clearTimeout(timer); resolve({ ok: false, code: -1, stdout, stderr: e.message, timedOut }) })
    child.on('close', code => { clearTimeout(timer); resolve({ ok: code === 0 && !timedOut, code, stdout, stderr, timedOut }) })
    child.stdin.end(input)
  })
}

const normalize = value => String(value ?? '').replace(/\r/g, '').trim().replace(/[ \t]+$/gm, '')
const b64 = value => Buffer.from(String(value ?? ''), 'utf8').toString('base64')

function buildCompilerOnlyResult(compile, testCases, notice) {
  return {
    available: true,
    compiled: true,
    compile_error: '',
    warnings: compile.stderr.slice(0, 4000),
    passed: 0,
    total: 0,
    tests: [],
    execution_mode: 'compiler-only',
    notice,
    fallback_reason: notice,
  }
}

async function runJudge0(code, testCases) {
  const base = String(process.env.JUDGE0_URL || '').replace(/\/$/, '')
  if (!base) throw new Error('JUDGE0_URL chưa được cấu hình')
  const headers = { 'content-type': 'application/json' }
  if (process.env.JUDGE0_API_KEY) headers['X-Auth-Token'] = process.env.JUDGE0_API_KEY
  const tests=[]
  for(let i=0;i<Math.min(testCases.length,30);i++){
    const tc=testCases[i]||{}
    const response=await fetch(`${base}/submissions?base64_encoded=true&wait=true`,{method:'POST',headers,body:JSON.stringify({source_code:b64(code),language_id:Number(process.env.JUDGE0_CPP_LANGUAGE_ID||54),stdin:b64(tc.input),expected_output:b64(tc.expected),cpu_time_limit:2,wall_time_limit:5,memory_limit:128000})})
    if(!response.ok) throw new Error(`Judge0 HTTP ${response.status}`)
    const r=await response.json(); const status=Number(r.status?.id)
    tests.push({index:i+1,name:tc.name||`Test ${i+1}`,passed:status===3,expected:normalize(tc.expected),actual:normalize(r.stdout?Buffer.from(r.stdout,'base64').toString('utf8'):''),timed_out:[5,6].includes(status),runtime_error:r.stderr?Buffer.from(r.stderr,'base64').toString('utf8').slice(0,1000):'',status:r.status?.description})
  }
  const compileError=tests.find(t=>t.status==='Compilation Error')
  return {available:true,compiled:!compileError,compile_error:compileError?.runtime_error||'',warnings:'',passed:tests.filter(t=>t.passed).length,total:tests.length,tests,execution_mode:'judge0'}
}

export async function runCppAssessment(code, testCases = []) {
  const dir = await mkdtemp(path.join(tmpdir(), 'neu-codelens-'))
  try {
    await writeFile(path.join(dir, 'main.cpp'), code, 'utf8')
    const compile = await run('g++', ['-std=c++17', '-O0', '-Wall', '-Wextra', '-pedantic', 'main.cpp', '-o', 'solution'], { cwd: dir, timeout: 10_000 })
    if (!compile.ok) return { available: true, compiled: false, compile_error: compile.stderr.slice(0, 8000), warnings: '', passed: 0, total: testCases.length, tests: [] }

    if (testCases.length && process.env.ENABLE_LOCAL_SANDBOX !== 'true') {
      return buildCompilerOnlyResult(compile, testCases, 'JUDGE0_URL chưa cấu hình và ENABLE_LOCAL_SANDBOX=false, nên hệ thống chỉ biên dịch (compiler-only) thay vì chạy test tự động.')
    }
    const tests = []
    for (let i = 0; i < Math.min(testCases.length, 30); i++) {
      const tc = testCases[i] || {}
      const args = [
        '--unshare-all', '--die-with-parent', '--new-session',
        '--ro-bind', '/usr', '/usr', '--ro-bind', '/lib', '/lib',
        '--ro-bind-try', '/lib64', '/lib64', '--proc', '/proc', '--dev', '/dev',
        '--bind', dir, '/work', '--chdir', '/work', '--tmpfs', '/tmp',
        '/work/solution'
      ]
      const result = await run('bwrap', args, { input: String(tc.input ?? ''), timeout: Number(tc.timeout_ms) || 2000 })
      const actual = normalize(result.stdout)
      const expected = normalize(tc.expected)
      tests.push({ index: i + 1, name: tc.name || `Test ${i + 1}`, passed: result.ok && actual === expected, expected, actual, timed_out: result.timedOut, runtime_error: result.ok ? '' : result.stderr.slice(0, 1000) })
    }
    return { available: true, compiled: true, compile_error: '', warnings: compile.stderr.slice(0, 4000), passed: tests.filter(t => t.passed).length, total: tests.length, tests, execution_mode: 'bubblewrap' }
  } catch (error) {
    return { available: false, compiled: false, compile_error: `Test Runner unavailable: ${error.message}`, warnings: '', passed: 0, total: testCases.length, tests: [] }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export async function assessExecution(code, assignment) {
  let testCases = []
  try { testCases = JSON.parse(assignment.test_cases_json || '[]') } catch {}
  const lang = String(assignment.lang || '').toLowerCase()
  if (lang.includes('c++') || lang === 'cpp') {
    if (process.env.JUDGE0_URL && testCases.length) {
      try {
        return await runJudge0(code, testCases)
      } catch (error) {
        const fallback = await runCppAssessment(code, testCases)
        return {
          ...fallback,
          notice: `Judge0 không khả dụng nên hệ thống hạ xuống compiler-only: ${error.message}`,
          fallback_reason: error.message,
          execution_mode: fallback.execution_mode || 'compiler-only',
        }
      }
    }
    return runCppAssessment(code, testCases)
  }
  return { available: false, compiled: null, compile_error: `Chưa hỗ trợ Test Runner cho ${assignment.lang}`, warnings: '', passed: 0, total: testCases.length, tests: [] }
}
