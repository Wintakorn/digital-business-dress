import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, User, Lock, Eye, EyeOff, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/axios.js';
import AlertBox from '../components/AlertBox.jsx';

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && user) return <Navigate to={from} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form.username.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'เข้าสู่ระบบไม่สำเร็จ'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 px-4 py-8 sm:px-6">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-200/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-indigo-200/50 blur-3xl" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-2xl shadow-slate-900/10 lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden min-h-[620px] flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-20 top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-8 top-36 h-48 w-48 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-blue-500/20 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                <GraduationCap className="h-6 w-6" />
              </span>
              <div>
                <p className="font-extrabold tracking-wide">DRESS CODE</p>
                <p className="text-xs text-blue-200">ระบบดูแลนักศึกษา</p>
              </div>
            </div>
            <div className="mt-24 max-w-md">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-100 ring-1 ring-white/10">
                <Sparkles className="h-3.5 w-3.5" /> DIGITAL BUSINESS TECHNOLOGY
              </span>
              <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight">
                ดูแลนักศึกษา
                <span className="block text-blue-300">ได้อย่างเป็นระบบ</span>
              </h1>
              <p className="mt-4 leading-relaxed text-blue-100/80">
                บันทึก ติดตาม และดูแลข้อมูลนักศึกษาในพื้นที่เดียว เพื่อให้คุณครูทำงานได้สะดวกและต่อเนื่อง
              </p>
            </div>
          </div>
          <div className="relative flex items-center gap-2 text-sm text-blue-100/80">
            <ShieldCheck className="h-4 w-4" />
            <span>ระบบสำหรับบุคลากรที่ได้รับอนุญาต</span>
          </div>
        </aside>

        <section className="flex min-h-[600px] flex-col justify-center px-6 py-10 sm:px-10 lg:px-12">
          <div className="mb-8 lg:hidden">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-900/15">
              <GraduationCap className="h-6 w-6" />
            </span>
            <p className="mt-4 text-xs font-bold tracking-[0.16em] text-blue-700">DIGITAL BUSINESS TECHNOLOGY</p>
          </div>

          <div>
            <p className="text-sm font-bold text-blue-700">ยินดีต้อนรับ</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">เข้าสู่ระบบ</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              ลงชื่อเข้าใช้เพื่อจัดการข้อมูลและติดตามนักศึกษา
            </p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            {error && <AlertBox type="error">{error}</AlertBox>}

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">ชื่อผู้ใช้</span>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  className="input pl-12"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="กรอกชื่อผู้ใช้"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">รหัสผ่าน</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPw ? 'text' : 'password'}
                  className="input px-12"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="กรอกรหัสผ่าน"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </label>

            <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full !min-h-12">
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-600">
            แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล
          </p>
        </section>
      </div>
    </div>
  );
}
