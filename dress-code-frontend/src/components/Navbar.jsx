import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { GraduationCap, Menu, X, LogOut, ClipboardPen, History, LayoutDashboard, Users, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../constants/violations.js';

// เมนูทั้งหมด พร้อมระบุ Role ที่มองเห็น
const MENU = [
  { to: '/', label: 'บันทึกด่วน', icon: ClipboardPen, roles: ['ADMIN', 'TEACHER', 'STAFF'], end: true },
  { to: '/history', label: 'ประวัติ', icon: History, roles: ['ADMIN', 'TEACHER', 'STAFF'] },
  { to: '/dashboard', label: 'แดชบอร์ด', icon: LayoutDashboard, roles: ['ADMIN', 'TEACHER'] },
  { to: '/advisor', label: 'ครูที่ปรึกษา', icon: UserCheck, roles: ['TEACHER'] },
  { to: '/students', label: 'จัดการนักศึกษา', icon: Users, roles: ['ADMIN'] },
];

const linkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
    isActive ? 'bg-blue-50 text-blue-800 shadow-sm ring-1 ring-blue-100' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // เปลี่ยนหน้าแล้วปิดเมนูมือถือ
  useEffect(() => setOpen(false), [location.pathname]);

  const items = MENU.filter((m) => m.roles.includes(user?.role));

  const initials = (user?.fullName || 'ผู้ใช้').trim().slice(0, 1);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 text-slate-900 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-600 text-white shadow-md shadow-blue-900/15">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">Dress Code</p>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">ระบบดูแลนักศึกษา · เทคโนโลยีธุรกิจดิจิทัล</p>
          </div>
        </div>

        {/* เมนูบนจอใหญ่ */}
        <nav className="hidden items-center gap-1 rounded-2xl bg-slate-50 p-1 xl:flex">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass}>
              <Icon className="h-4 w-4" /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700 ring-1 ring-indigo-100">
              {initials}
            </span>
            <div className="max-w-36 leading-tight">
              <p className="truncate text-sm font-bold text-slate-800">{user?.fullName}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{ROLE_LABELS[user?.role]}</p>
            </div>
          </div>
          <button onClick={logout} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-red-50 hover:text-red-700" title="ออกจากระบบ" aria-label="ออกจากระบบ">
            <LogOut className="h-5 w-5" />
          </button>
        </div>

        {/* ปุ่ม Hamburger บนมือถือ */}
        <button
          className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 xl:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="เมนู"
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* เมนูมือถือ */}
      {open && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 shadow-lg xl:hidden">
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">{initials}</span>
            <div>
              <p className="font-bold text-slate-800">{user?.fullName}</p>
              <p className="text-sm text-slate-500">
                {ROLE_LABELS[user?.role]}
                {user?.assignedRoom ? ` • ห้อง ${user.assignedRoom}` : ''}
              </p>
            </div>
          </div>
          <nav className="grid gap-1 sm:grid-cols-2">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                <Icon className="h-5 w-5" /> <span>{label}</span>
              </NavLink>
            ))}
            <button
              onClick={logout}
              className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 sm:col-span-2"
            >
              <LogOut className="h-4 w-4" /> ออกจากระบบ
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
