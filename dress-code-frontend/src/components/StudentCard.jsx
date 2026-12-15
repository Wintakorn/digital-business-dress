import { UserRound, RefreshCw, AlertTriangle } from 'lucide-react';
import { POINT_THRESHOLD } from '../constants/violations.js';

export default function StudentCard({ student, onClear }) {
  const over = student.totalDeductedPoints > POINT_THRESHOLD;
  const fullName = `${student.prefix || ''}${student.firstName} ${student.lastName}`;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:gap-4 sm:p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-800 ring-1 ring-blue-200/70 sm:h-14 sm:w-14">
          <UserRound className="h-7 w-7 sm:h-8 sm:w-8" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-extrabold text-slate-900 sm:text-lg">{fullName}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 sm:text-sm">
            <span>รหัส {student.studentId}</span>
            <span aria-hidden="true">·</span>
            <span>{student.level} / ห้อง {student.room}</span>
          </div>
        </div>
        <div
          className={`ml-auto shrink-0 rounded-xl px-3 py-2 text-center ring-1 ${
            over ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'
          } ${over ? 'ring-red-100' : 'ring-blue-100'}`}
        >
          <p className="text-xl font-extrabold leading-none sm:text-2xl">{student.totalDeductedPoints}</p>
          <p className="mt-1 text-[10px] font-semibold sm:text-[11px]">คะแนนสะสม</p>
        </div>
      </div>

      {over && (
        <div className="flex items-center gap-2 border-t border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-700">
          <AlertTriangle className="h-4 w-4" /> คะแนนสะสมเกิน {POINT_THRESHOLD} คะแนน
        </div>
      )}

      <button
        onClick={onClear}
        className="flex min-h-11 w-full items-center justify-center gap-2 border-t border-slate-100 bg-slate-50/60 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
      >
        <RefreshCw className="h-4 w-4" /> เปลี่ยนนักศึกษา
      </button>
    </div>
  );
}
