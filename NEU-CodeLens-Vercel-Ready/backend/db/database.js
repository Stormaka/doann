import Database from 'better-sqlite3'
import { fileURLToPath } from 'url'
import path from 'path'
import bcrypt from 'bcryptjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Vercel Functions can only write runtime files under /tmp. This keeps the
// bundled source read-only and creates a fresh demo database per cold start.
const DB_PATH = process.env.DB_PATH || (process.env.VERCEL
  ? path.join('/tmp', 'skillslab.db')
  : path.join(__dirname, 'skillslab.db'))

let db

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    initSchema()
    runMigrations()
  }
  return db
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')),
      mssv TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS classrooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      lecturer_id INTEGER NOT NULL REFERENCES users(id),
      lang TEXT DEFAULT 'C++',
      semester TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id),
      classroom_id INTEGER NOT NULL REFERENCES classrooms(id),
      enrolled_at TEXT DEFAULT (datetime('now')),
      UNIQUE(student_id, classroom_id)
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      classroom_id INTEGER NOT NULL REFERENCES classrooms(id),
      title TEXT NOT NULL,
      description TEXT,
      lang TEXT DEFAULT 'C++',
      deadline TEXT,
      concepts_json TEXT DEFAULT '[]',
      sample_code TEXT DEFAULT '',
      weight_t1 INTEGER DEFAULT 40,
      weight_t2 INTEGER DEFAULT 35,
      weight_t3 INTEGER DEFAULT 25,
      status TEXT DEFAULT 'open' CHECK(status IN ('open','closed')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL REFERENCES assignments(id),
      student_id INTEGER NOT NULL REFERENCES users(id),
      code TEXT NOT NULL,
      attempt_number INTEGER DEFAULT 1,
      score_total INTEGER DEFAULT 0,
      score_t1 INTEGER DEFAULT 0,
      score_t2 INTEGER DEFAULT 0,
      score_t3 INTEGER DEFAULT 0,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','passed','failed','warning')),
      llm_feedback TEXT,
      ai_suspicion_flag INTEGER DEFAULT 0,
      ai_suspicion_confidence REAL DEFAULT 0,
      ai_suspicion_reason TEXT,
      misconceptions_json TEXT DEFAULT '[]',
      submitted_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id),
      classroom_id INTEGER NOT NULL REFERENCES classrooms(id),
      mastery_json TEXT DEFAULT '{}',
      overall_score INTEGER DEFAULT 0,
      profile_type TEXT DEFAULT 'on-track',
      risk_score REAL DEFAULT 0,
      trend TEXT DEFAULT 'stable',
      strengths_json TEXT DEFAULT '[]',
      improvements_json TEXT DEFAULT '[]',
      misconceptions_json TEXT DEFAULT '[]',
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(student_id, classroom_id)
    );
  `)
}

/** Safe migrations — add missing columns without breaking existing data */
function runMigrations() {
  const addCol = (table, col, def) => {
    try { db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`) } catch { /* already exists */ }
  }
  addCol('assignments', 'sample_code', 'TEXT DEFAULT ""')
  addCol('student_profiles', 'mastery_json', 'TEXT DEFAULT "{}"')
  addCol('assignments', 'test_cases_json', 'TEXT DEFAULT "[]"')
  addCol('submissions', 'analysis_json', 'TEXT DEFAULT "{}"')
  addCol('submissions', 'grader_mode', 'TEXT DEFAULT "rule-based"')
  addCol('submissions', 'tests_passed', 'INTEGER DEFAULT 0')
  addCol('submissions', 'tests_total', 'INTEGER DEFAULT 0')
  const usersSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get()?.sql || ''
  if (!usersSql.includes("'admin'")) {
    db.pragma('foreign_keys = OFF')
    db.transaction(() => {
      db.exec(`CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
        name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')),
        mssv TEXT, created_at TEXT DEFAULT (datetime('now'))
      ); INSERT INTO users_new SELECT * FROM users; DROP TABLE users; ALTER TABLE users_new RENAME TO users;`)
    })()
    db.pragma('foreign_keys = ON')
  }
  // Remove legacy mastery columns gracefully (SQLite doesn't support DROP COLUMN < v3.35, skip)
}

const SAMPLE_CODES = {
  cpp_area: `#include <iostream>
#include <cmath>
using namespace std;

int main() {
    double r;
    cout << "Nhap ban kinh r: ";
    cin >> r;
    double S = M_PI * r * r;
    cout << "Dien tich hinh tron: " << S << endl;
    return 0;
}`,
  cpp_grade: `#include <iostream>
using namespace std;

string xepLoai(double diem) {
    if (diem >= 8.0) return "Gioi";
    else if (diem >= 6.5) return "Kha";
    else if (diem >= 5.0) return "Trung binh";
    else return "Yeu";
}

int main() {
    double d;
    cout << "Nhap diem: ";
    cin >> d;
    cout << "Hoc luc: " << xepLoai(d) << endl;
    return 0;
}`,
  cpp_loop: `#include <iostream>
using namespace std;

int main() {
    int n;
    cout << "Nhap so hang n: ";
    cin >> n;
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= i; j++) {
            cout << "* ";
        }
        cout << endl;
    }
    return 0;
}`,
  cpp_array: `#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    int a[100];
    for (int i = 0; i < n; i++) cin >> a[i];
    int maxVal = a[0], minVal = a[0];
    for (int i = 1; i < n; i++) {
        if (a[i] > maxVal) maxVal = a[i];
        if (a[i] < minVal) minVal = a[i];
    }
    cout << "Max: " << maxVal << endl;
    cout << "Min: " << minVal << endl;
    return 0;
}`,
  cpp_factorial: `#include <iostream>
using namespace std;

long long giaiThua(int n) {
    if (n == 0 || n == 1) return 1;
    return n * giaiThua(n - 1);
}

int main() {
    int n;
    cout << "Nhap n: ";
    cin >> n;
    cout << n << "! = " << giaiThua(n) << endl;
    return 0;
}`,
  cpp_sort: `#include <iostream>
using namespace std;

void nhapMang(int a[], int n) {
    for (int i = 0; i < n; i++) cin >> a[i];
}

void sapXepTang(int a[], int n) {
    for (int i = 0; i < n - 1; i++)
        for (int j = i + 1; j < n; j++)
            if (a[i] > a[j]) {
                int t = a[i]; a[i] = a[j]; a[j] = t;
            }
}

void inMang(int a[], int n) {
    for (int i = 0; i < n; i++) cout << a[i] << " ";
    cout << endl;
}

int main() {
    int n, a[100];
    cout << "Nhap n: "; cin >> n;
    nhapMang(a, n);
    sapXepTang(a, n);
    cout << "Mang sau sap xep: ";
    inMang(a, n);
    return 0;
}`
}

function ensureFifteenWeekCurriculum(d) {
  const classroom = d.prepare('SELECT id FROM classrooms ORDER BY id LIMIT 1').get()
  if (!classroom) return
  const extras = [
    ['Buổi 7: Chuỗi ký tự', 'Nhập một dòng và đếm số ký tự chữ cái.', ['String Manipulation','Loops'], [{ input: 'NEU CodeLens\n', expected: '11' }]],
    ['Buổi 8: Con trỏ căn bản', 'Nhập hai số nguyên, hoán đổi bằng hàm sử dụng tham chiếu hoặc con trỏ và in hai giá trị sau đổi.', ['Pointers','References','Functions'], [{ input: '3 8\n', expected: '8 3' }]],
    ['Buổi 9: Struct sinh viên', 'Nhập họ tên một từ và điểm, lưu bằng struct Student rồi in tên và điểm.', ['Data Structures','I/O'], [{ input: 'An 8.5\n', expected: 'An 8.5' }]],
    ['Buổi 10: Vector', 'Nhập n số nguyên bằng vector và in tổng.', ['Arrays','Loops','Data Structures'], [{ input: '5\n1 2 3 4 5\n', expected: '15' }]],
    ['Buổi 11: Tìm kiếm nhị phân', 'Nhập mảng tăng dần và giá trị x, in chỉ số của x hoặc -1.', ['Arrays','Loops','Conditionals'], [{ input: '5\n1 3 5 7 9\n7\n', expected: '3' }, { input: '3\n2 4 6\n5\n', expected: '-1' }]],
    ['Buổi 12: Sắp xếp nâng cao', 'Nhập mảng và in mảng tăng dần.', ['Arrays','Loops','Sorting Algorithm'], [{ input: '5\n5 1 4 2 3\n', expected: '1 2 3 4 5' }]],
    ['Buổi 13: Lập trình hướng đối tượng', 'Tạo lớp Rectangle, nhập chiều dài và rộng, in diện tích.', ['OOP','Functions','Arithmetic'], [{ input: '4 5\n', expected: '20' }]],
    ['Buổi 14: Xử lý dữ liệu', 'Nhập n số, thống kê bao nhiêu số dương và in kết quả.', ['Loops','Conditionals','I/O'], [{ input: '5\n-1 2 0 4 6\n', expected: '3' }]],
    ['Buổi 15: Bài tổng hợp', 'Quản lý danh sách điểm: nhập n điểm, in điểm trung bình với 2 chữ số thập phân và điểm lớn nhất.', ['Functions','Arrays','Loops','Arithmetic'], [{ input: '4\n6 8 7 9\n', expected: '7.50 9' }]],
  ]
  const count = d.prepare('SELECT COUNT(*) as c FROM assignments WHERE classroom_id=?').get(classroom.id).c
  if (count >= 15) return
  const insert = d.prepare(`INSERT INTO assignments
    (classroom_id,title,description,lang,deadline,concepts_json,sample_code,test_cases_json,weight_t1,weight_t2,weight_t3,status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
  extras.slice(Math.max(0, count - 6)).forEach((a, index) => insert.run(
    classroom.id, a[0], a[1], 'C++', `2026-${String(7 + Math.floor(index / 4)).padStart(2, '0')}-${String(7 + (index % 4) * 7).padStart(2, '0')}T23:59:00`,
    JSON.stringify(a[2]), '', JSON.stringify(a[3]), 40, 35, 25, 'open'
  ))
}

function ensureAdmin(d) {
  if (d.prepare("SELECT 1 FROM users WHERE role='admin' LIMIT 1").get()) return
  d.prepare('INSERT INTO users (email,password_hash,name,role,mssv) VALUES (?,?,?,?,NULL)').run(
    'admin@neu.edu.vn', bcrypt.hashSync(process.env.ADMIN_SEED_PASSWORD || 'admin123', 10), 'Quản trị NEU-CodeLens', 'admin'
  )
}

export async function seedDatabase() {
  const d = getDb()
  const existing = d.prepare('SELECT COUNT(*) as c FROM users').get()
  if (existing.c > 0) {
    ensureAdmin(d)
    // Update sample_code if not set yet (re-seed sample codes safely)
    const asgnList = d.prepare('SELECT id FROM assignments ORDER BY id').all()
    const sampleKeys = Object.values(SAMPLE_CODES)
    asgnList.forEach((a, i) => {
      const cur = d.prepare('SELECT sample_code FROM assignments WHERE id=?').get(a.id)
      if (!cur?.sample_code) {
        d.prepare('UPDATE assignments SET sample_code=? WHERE id=?').run(sampleKeys[i] || '', a.id)
      }
    })
    ensureFifteenWeekCurriculum(d)
    return console.log('✅ Database already seeded. Sample codes updated.')
  }

  console.log('🌱 Seeding database...')
  const hashPw = (p) => bcrypt.hashSync(p, 10)
  const insertUser = d.prepare('INSERT INTO users (email,password_hash,name,role,mssv) VALUES (?,?,?,?,?)')

  insertUser.run('admin@neu.edu.vn', hashPw(process.env.ADMIN_SEED_PASSWORD || 'admin123'), 'Quản trị NEU-CodeLens', 'admin', null)
  const teacherId = insertUser.run('teacher@neu.edu.vn', hashPw('teacher123'), 'TS. Nguyễn Minh Đức', 'teacher', null).lastInsertRowid
  const sv1 = insertUser.run('an@neu.edu.vn', hashPw('student123'), 'Nguyễn Văn An', 'student', '11201234').lastInsertRowid
  const sv2 = insertUser.run('tuan@neu.edu.vn', hashPw('student123'), 'Lê Minh Tuấn', 'student', '11204567').lastInsertRowid
  const sv3 = insertUser.run('binh@neu.edu.vn', hashPw('student123'), 'Trần Thị Bình', 'student', '11202345').lastInsertRowid
  const sv4 = insertUser.run('son@neu.edu.vn', hashPw('student123'), 'Phạm Hồng Sơn', 'student', '11203456').lastInsertRowid

  const cid = d.prepare('INSERT INTO classrooms (name,description,lecturer_id,lang,semester) VALUES (?,?,?,?,?)').run(
    'LTCB-2026A', 'Lập trình Căn bản C++ — Khoá học dành cho sinh viên Kinh tế năm 1', teacherId, 'C++', 'HK1 2026'
  ).lastInsertRowid

  ;[sv1, sv2, sv3, sv4].forEach(sid =>
    d.prepare('INSERT OR IGNORE INTO enrollments (student_id,classroom_id) VALUES (?,?)').run(sid, cid)
  )

  const insertAsgn = d.prepare('INSERT INTO assignments (classroom_id,title,description,lang,deadline,concepts_json,sample_code,test_cases_json,weight_t1,weight_t2,weight_t3,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')

  const asgnData = [
    { title: 'Buổi 1: Biến & Nhập xuất', desc: 'Viết chương trình tính diện tích hình tròn. Nhập bán kính r từ bàn phím, xuất S = π×r².', cons: '["Variables","I/O","Arithmetic"]', sc: SAMPLE_CODES.cpp_area, tests: [], st: 'closed' },
    { title: 'Buổi 2: Câu lệnh Rẽ nhánh', desc: 'Phân loại học lực: Giỏi (≥8), Khá (≥6.5), TB (≥5), Yếu (<5). Dùng if-else if chain.', cons: '["Conditionals","Boolean Logic","Functions"]', sc: SAMPLE_CODES.cpp_grade, st: 'closed' },
    { title: 'Buổi 3: Vòng lặp', desc: 'In hình tam giác sao vuông n hàng bằng vòng lặp for lồng nhau.', cons: '["Loops","Nested Loops","Pattern Printing"]', sc: SAMPLE_CODES.cpp_loop, st: 'closed' },
    { title: 'Buổi 4: Mảng/Danh sách', desc: 'Nhập mảng n phần tử, tìm giá trị Max và Min.', cons: '["Arrays","Loops","Linear Search"]', sc: SAMPLE_CODES.cpp_array, st: 'closed' },
    { title: 'Buổi 5: Hàm', desc: 'Viết hàm đệ quy tính giai thừa n! (kiểu long long).', cons: '["Functions","Recursion","Base Case"]', sc: SAMPLE_CODES.cpp_factorial, st: 'closed' },
    { title: 'Buổi 6: Tổng hợp & Ôn tập', desc: 'Tự viết hàm sắp xếp mảng tăng dần (không dùng sort()), kết hợp hàm + mảng + vòng lặp.', cons: '["Functions","Arrays","Loops","Sorting Algorithm"]', sc: SAMPLE_CODES.cpp_sort, st: 'open' },
  ]

  const aids = asgnData.map(a =>
    insertAsgn.run(cid, a.title, a.desc, 'C++', '2026-06-14T23:59', a.cons, a.sc, JSON.stringify(a.tests || []), 40, 35, 25, a.st).lastInsertRowid
  )

  ensureFifteenWeekCurriculum(d)

  const insertSub = d.prepare(`INSERT INTO submissions
    (assignment_id,student_id,code,attempt_number,score_total,score_t1,score_t2,score_t3,
     status,llm_feedback,ai_suspicion_flag,ai_suspicion_confidence,ai_suspicion_reason,misconceptions_json,submitted_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)

  const subData = [
    { sid: sv1, sessions: [
      { t1:38,t2:33,t3:24,st:'passed',at:1,fb:'Bài làm xuất sắc. Code sạch, đặt tên biến rõ ràng.', code:SAMPLE_CODES.cpp_area, d:'2026-06-01T08:30:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:36,t2:31,t3:23,st:'passed',at:2,fb:'Logic rẽ nhánh chính xác. Dùng hàm phân loại rất tốt.',code:SAMPLE_CODES.cpp_grade,d:'2026-06-03T09:15:00Z',mis:'[]',aiF:0,aiC:0.06,aiR:'' },
      { t1:37,t2:31,t3:24,st:'passed',at:1,fb:'Vòng lặp lồng nhau chuẩn xác.',code:SAMPLE_CODES.cpp_loop,d:'2026-06-05T08:45:00Z',mis:'[]',aiF:0,aiC:0.04,aiR:'' },
      { t1:36,t2:31,t3:23,st:'passed',at:1,fb:'Duyệt mảng chính xác. Khởi tạo maxVal=a[0] là cách tốt.',code:SAMPLE_CODES.cpp_array,d:'2026-06-08T10:00:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:38,t2:32,t3:24,st:'passed',at:2,fb:'Hàm đệ quy chuẩn, base case chính xác.',code:SAMPLE_CODES.cpp_factorial,d:'2026-06-10T14:20:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:39,t2:33,t3:24,st:'passed',at:1,fb:'Bài tổng hợp xuất sắc!',code:SAMPLE_CODES.cpp_sort,d:'2026-06-12T09:00:00Z',mis:'[]',aiF:0,aiC:0.04,aiR:'' },
    ]},
    { sid: sv2, sessions: [
      { t1:28,t2:25,t3:22,st:'passed',at:2,fb:'Đúng nhưng thiếu prompt.', code:'#include <iostream>\nusing namespace std;\nint main(){\n    int a,b; cin>>a>>b;\n    cout<<a*b;\n    return 0;\n}',d:'2026-06-01T09:12:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:22,t2:20,t3:18,st:'passed',at:5,fb:'Dùng nhiều if độc lập thay vì if-else chain.', code:'#include <iostream>\nusing namespace std;\nint main(){\n    double d; cin>>d;\n    if(d>=8) cout<<"GIOI";\n    if(d>=6.5) cout<<"KHA";\n    if(d>=5) cout<<"TB";\n    else cout<<"YEU";\n    return 0;\n}',d:'2026-06-03T10:45:00Z',mis:'["Dùng nhiều if độc lập thay vì if-else chain"]',aiF:0,aiC:0.08,aiR:'' },
      { t1:12,t2:12,t3:11,st:'failed',at:18,fb:'Vòng lặp while thiếu i++ → lặp vô hạn.', code:'#include <iostream>\nusing namespace std;\nint main(){\n    int n; cin>>n;\n    int i=1,tong=0;\n    while(i<=n){\n        tong+=i;\n    }\n    cout<<tong;\n}',d:'2026-06-06T15:30:00Z',mis:'["Infinite Loop — quên cập nhật biến điều kiện"]',aiF:0,aiC:0.06,aiR:'' },
      { t1:5,t2:3,t3:2,st:'pending',at:6,fb:'Buffer overflow: khai báo a[10] không đủ.', code:'#include <iostream>\nusing namespace std;\nint main(){\n    int n; cin>>n;\n    int a[10];\n    for(int i=0;i<=n;i++) cin>>a[i];\n}',d:'2026-06-09T09:30:00Z',mis:'["Off-by-one","Buffer overflow"]',aiF:0,aiC:0.07,aiR:'' },
      { t1:0,t2:0,t3:0,st:'pending',at:0,fb:'Chưa nộp bài.', code:'',d:'',mis:'["Chưa nộp bài"]',aiF:0,aiC:0,aiR:'' },
      { t1:0,t2:0,t3:0,st:'pending',at:0,fb:'Chưa tham gia buổi tổng hợp.', code:'',d:'',mis:'["Chưa nộp bài"]',aiF:0,aiC:0,aiR:'' },
    ]},
    { sid: sv3, sessions: [
      { t1:36,t2:31,t3:23,st:'passed',at:1,fb:'Code đúng, có prompt nhập liệu.',code:'#include <iostream>\nusing namespace std;\nint main(){\n    double d,r;\n    cout<<"Dai: "; cin>>d;\n    cout<<"Rong: "; cin>>r;\n    cout<<"S = "<<d*r;\n}',d:'2026-06-01T08:45:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:34,t2:29,t3:22,st:'passed',at:1,fb:'if-else đúng và rõ ràng.', code:'#include <iostream>\nusing namespace std;\nint main(){\n    int n; cin>>n;\n    if(n%2==0) cout<<n<<" chan";\n    else cout<<n<<" le";\n}',d:'2026-06-03T09:20:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:30,t2:26,t3:19,st:'passed',at:3,fb:'Hiểu vòng lặp đơn tốt.',code:'#include <iostream>\nusing namespace std;\nint main(){\n    for(int i=1;i<=10;i++)\n        cout<<"2 x "<<i<<" = "<<2*i<<endl;\n}',d:'2026-06-05T09:10:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:28,t2:23,t3:19,st:'passed',at:4,fb:'Lần 4 đã fix off-by-one.',code:'#include <iostream>\nusing namespace std;\nint main(){\n    int n; cin>>n;\n    int a[100];\n    for(int i=0;i<n;i++) cin>>a[i];\n    int s=0;\n    for(int i=0;i<n;i++) s+=a[i];\n    cout<<s;\n}',d:'2026-06-08T11:15:00Z',mis:'["Off-by-one: i<=n thay vì i<n"]',aiF:0,aiC:0.05,aiR:'' },
      { t1:29,t2:24,t3:19,st:'passed',at:2,fb:'Hàm đúng với số mũ dương.',code:'#include <iostream>\nusing namespace std;\ndouble tinhMu(double x,int n){\n    double r=1;\n    for(int i=0;i<n;i++) r*=x;\n    return r;\n}\nint main(){\n    cout<<tinhMu(2,5);\n}',d:'2026-06-10T15:10:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
      { t1:32,t2:27,t3:21,st:'passed',at:2,fb:'Bài tổng hợp tốt.',code:'#include <iostream>\nusing namespace std;\nvoid nhap(int a[],int n){for(int i=0;i<n;i++) cin>>a[i];}\nint tong(int a[],int n){int s=0;for(int i=0;i<n;i++) s+=a[i];return s;}\nint main(){\n    int n,a[100]; cin>>n;\n    nhap(a,n); cout<<tong(a,n);\n}',d:'2026-06-12T10:00:00Z',mis:'[]',aiF:0,aiC:0.05,aiR:'' },
    ]},
    { sid: sv4, sessions: [
      { t1:36,t2:31,t3:23,st:'passed',at:1,fb:'Code đúng.',code:SAMPLE_CODES.cpp_area,d:'2026-06-01T08:50:00Z',mis:'[]',aiF:0,aiC:0.08,aiR:'' },
      { t1:34,t2:29,t3:22,st:'passed',at:2,fb:'Nhất quán.',code:SAMPLE_CODES.cpp_grade,d:'2026-06-03T09:32:00Z',mis:'[]',aiF:0,aiC:0.07,aiR:'' },
      { t1:32,t2:27,t3:21,st:'warning',at:1,fb:'⚠️ Code dùng vector+lambda+auto vượt xa trình độ.', code:'#include <vector>\n#include <algorithm>\nvoid printSorted(std::vector<int>& v){\n    std::sort(v.begin(),v.end(),[](int a,int b){return a<b;});\n    for(const auto& x:v) std::cout<<x<<" ";\n}',d:'2026-06-06T19:30:00Z',mis:'["Dùng vector+lambda+auto C++11 chưa học"]',aiF:1,aiC:0.88,aiR:'vector+lambda+auto chưa học' },
      { t1:30,t2:25,t3:20,st:'warning',at:1,fb:'⚠️ Binary search với overflow optimization.', code:'int binarySearch(int arr[],int l,int r,int x){\n    while(l<=r){\n        int m=l+(r-l)/2;\n        if(arr[m]==x) return m;\n        if(arr[m]<x) l=m+1;\n        else r=m-1;\n    }\n    return -1;\n}',d:'2026-06-09T22:15:00Z',mis:'["Binary search với overflow optimization"]',aiF:1,aiC:0.92,aiR:'Binary search optimization bất thường' },
      { t1:32,t2:27,t3:21,st:'warning',at:1,fb:'⚠️ isPrime nhảy bước 6 quá phức tạp.', code:'bool isPrime(int n){\n    if(n<=1) return false;\n    if(n<=3) return true;\n    if(n%2==0||n%3==0) return false;\n    for(int i=5;i*i<=n;i+=6)\n        if(n%i==0||n%(i+2)==0) return false;\n    return true;\n}',d:'2026-06-11T08:00:00Z',mis:'["isPrime O(sqrt(N)) bước 6 bất thường"]',aiF:1,aiC:0.90,aiR:'Sieve-optimized isPrime' },
      { t1:34,t2:29,t3:22,st:'passed',at:1,fb:'Buổi cuối phong cách đơn giản hơn.',code:SAMPLE_CODES.cpp_sort,d:'2026-06-13T09:30:00Z',mis:'[]',aiF:0,aiC:0.35,aiR:'' },
    ]},
  ]

  subData.forEach(({ sid, sessions }) => {
    sessions.forEach((sess, i) => {
      if (sess.code || sess.at > 0) {
        insertSub.run(
          aids[i], sid, sess.code || '', sess.at || 0,
          sess.t1 + sess.t2 + sess.t3, sess.t1, sess.t2, sess.t3,
          sess.st, sess.fb, sess.aiF, sess.aiC, sess.aiR, sess.mis,
          sess.d || new Date().toISOString()
        )
      }
    })
  })

  // Student profiles — mastery_json dynamic
  const insertProfile = d.prepare(`INSERT OR REPLACE INTO student_profiles
    (student_id,classroom_id,mastery_json,overall_score,profile_type,risk_score,trend,
     strengths_json,improvements_json,misconceptions_json)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)

  insertProfile.run(sv1, cid, JSON.stringify({ Variables:95, 'I/O':92, Conditionals:90, 'Boolean Logic':88, Loops:92, 'Nested Loops':90, Arrays:90, Functions:94, Recursion:92, 'Base Case':91, 'Sorting Algorithm':90 }),
    92, 'advanced', 0.05, 'stable',
    '["Đặt tên biến chuẩn convention","Logic rẽ nhánh tối ưu","Hàm đệ quy chuẩn"]', '["Thêm comment","Thử bài phức tạp hơn"]', '[]')

  insertProfile.run(sv2, cid, JSON.stringify({ Variables:75, 'I/O':70, Conditionals:60, 'Boolean Logic':55, Loops:35, 'Nested Loops':20, Arrays:10, Functions:0, Recursion:0, 'Base Case':0, 'Sorting Algorithm':0 }),
    48, 'at-risk', 0.84, 'declining',
    '["Nỗ lực thử nhiều lần","Hiểu cơ bản về biến"]', '["Ôn lại vòng lặp NGAY","Chưa học Arrays/Functions"]',
    '["Infinite Loop","Off-by-one","Dùng nhiều if độc lập"]')

  insertProfile.run(sv3, cid, JSON.stringify({ Variables:90, 'I/O':88, Conditionals:85, 'Boolean Logic':82, Loops:75, 'Nested Loops':70, Arrays:70, Functions:72, Recursion:68, 'Base Case':70, 'Sorting Algorithm':72 }),
    78, 'on-track', 0.22, 'improving',
    '["Tiến bộ đều đặn","if-else đúng"]', '["Off-by-one vẫn xuất hiện"]', '["Off-by-one: i<=n"]')

  insertProfile.run(sv4, cid, JSON.stringify({ Variables:90, 'I/O':88, Conditionals:85, 'Boolean Logic':82, Loops:80, 'Nested Loops':78, Arrays:85, Functions:70, Recursion:65, 'Base Case':68, 'Sorting Algorithm':72 }),
    82, 'ai-warning', 0.45, 'stable',
    '["Điểm số cao"]', '["Cần phỏng vấn trực tiếp"]',
    '["AI-generated: vector+lambda buổi 3","AI-generated: Binary search buổi 4"]')

  console.log('✅ Seeding complete! 4 students, 1 classroom, 6 assignments with sample code & dynamic concepts.')
}
