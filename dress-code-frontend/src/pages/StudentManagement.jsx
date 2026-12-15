import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, Search, Upload, Users, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import PageHeader from '../components/PageHeader.jsx';

const LEVELS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'];
const PAGE_SIZE = 20;
const HEADER_ALIASES = {
  studentId: ['studentid', 'รหัสนักศึกษา', 'รหัส'],
  prefix: ['prefix', 'คำนำหน้า'],
  firstName: ['firstname', 'ชื่อ'],
  lastName: ['lastname', 'นามสกุล'],
  level: ['level', 'ระดับชั้น'],
  room: ['room', 'ห้อง'],
};

function parseCsv(source) {
  const text = source.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error('พบเครื่องหมายอัญประกาศใน CSV ที่ไม่ครบคู่');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  if (!rows.length) throw new Error('ไม่พบข้อมูลใน CSV');

  const normalize = (value) => value.toLowerCase().replace(/[\s_-]/g, '');
  const headerIndexes = {};
  rows[0].forEach((value, index) => {
    const normalized = normalize(value);
    Object.entries(HEADER_ALIASES).forEach(([key, aliases]) => {
      if (aliases.some((alias) => normalize(alias) === normalized)) headerIndexes[key] = index;
    });
  });

  const hasHeader = ['studentId', 'firstName', 'lastName', 'level', 'room'].every((key) => key in headerIndexes);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const students = dataRows.map((values) => {
    if (hasHeader) {
      return Object.fromEntries(
        Object.entries(headerIndexes).map(([key, index]) => [key, values[index] || ''])
      );
    }
    return {
      studentId: values[0] || '',
      prefix: values[1] || '',
      firstName: values[2] || '',
      lastName: values[3] || '',
      level: values[4] || '',
      room: values[5] || '',
    };
  });
  if (!students.length) throw new Error('CSV มีเฉพาะหัวตาราง ไม่มีข้อมูลนักศึกษา');
  return students;
}

function asCsvErrorMessage(err) {
  const errors = err.response?.data?.errors;
  if (Array.isArray(errors) && errors.length) {
    return errors.map((item) => `แถว ${item.row}: ${item.message}`).join(' • ');
  }
  return getErrorMessage(err);
}

export default function StudentManagement() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [csv, setCsv] = useState('');
  const [form, setForm] = useState({ studentId: '', prefix: '', firstName: '', lastName: '', level: 'ปวช.1', room: '' });
  const [editingStudent, setEditingStudent] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const formSectionRef = useRef(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/students', {
        params: { q: debouncedQuery.trim() || undefined, page, limit: PAGE_SIZE },
      });
      setStudents(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages || 1);
    } catch (err) {
      setFeedback({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, page]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const submitStudents = async (list, isEdit = false) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.post('/students/bulk', list);
      const { inserted, updated, failed } = res.data.summary;
      const errors = res.data.errors || [];
      setFeedback({
        type: failed ? 'warning' : 'success',
        text: `${isEdit ? 'บันทึกการแก้ไขแล้ว' : `รับข้อมูล ${res.data.summary.received} รายการ: เพิ่มใหม่ ${inserted}, อัปเดต ${updated}, ไม่สำเร็จ ${failed}`}${errors.length ? ` — ${errors.map((item) => `แถว ${item.row}: ${item.message}`).join(' • ')}` : ''}`,
      });
      setForm({ studentId: '', prefix: '', firstName: '', lastName: '', level: 'ปวช.1', room: '' });
      setEditingStudent(null);
      if (list.length > 1) setCsv('');
      await loadStudents();
    } catch (err) {
      setFeedback({ type: 'error', text: asCsvErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const addOne = (event) => {
    event.preventDefault();
    submitStudents([form], Boolean(editingStudent));
  };

  const editStudent = (student) => {
    setEditingStudent(student._id);
    setForm({
      studentId: student.studentId,
      prefix: student.prefix || '',
      firstName: student.firstName,
      lastName: student.lastName,
      level: student.level,
      room: student.room,
    });
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEditing = () => {
    setEditingStudent(null);
    setForm({ studentId: '', prefix: '', firstName: '', lastName: '', level: 'ปวช.1', room: '' });
  };

  const importCsv = () => {
    try {
      submitStudents(parseCsv(csv));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setCsv(await file.text());
      setFeedback({ type: 'success', text: `อ่านไฟล์ ${file.name} แล้ว ตรวจสอบข้อมูลก่อนกดนำเข้า` });
    } catch {
      setFeedback({ type: 'error', text: 'อ่านไฟล์ไม่ได้ กรุณาเลือกไฟล์ CSV ใหม่' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="จัดการข้อมูลนักศึกษา"
        description="ค้นหา เพิ่ม แก้ไข และนำเข้ารายชื่อนักศึกษา"
        icon={Users}
        eyebrow="จัดการข้อมูล"
      />

      {feedback && (
        <div role={feedback.type === 'error' ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${feedback.type === 'error' ? 'bg-red-50 text-red-700' : feedback.type === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-700'}`}>
          {feedback.text}
        </div>
      )}

      <section ref={formSectionRef} className="card scroll-mt-24 space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="font-bold text-slate-900">{editingStudent ? 'แก้ไขข้อมูลนักศึกษา' : 'เพิ่มนักศึกษารายบุคคล'}</h2>
          <p className="mt-1 text-xs text-slate-500">{editingStudent ? 'บันทึกแล้วคะแนนหักสะสมและประวัติความผิดจะไม่เปลี่ยน' : 'เพิ่มรายชื่อใหม่ หรือเลือกแก้ไขจากตารางด้านล่าง'}</p>
        </div>
        <form onSubmit={addOne} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-sm font-medium text-slate-600">รหัสนักศึกษา
            <input className="input mt-1" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required />
          </label>
          <label className="text-sm font-medium text-slate-600">คำนำหน้า
            <input className="input mt-1" value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value })} />
          </label>
          <label className="text-sm font-medium text-slate-600">ชื่อ
            <input className="input mt-1" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
          </label>
          <label className="text-sm font-medium text-slate-600">นามสกุล
            <input className="input mt-1" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
          </label>
          <label className="text-sm font-medium text-slate-600">ระดับชั้น
            <select className="input mt-1" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-600">ห้อง
            <input className="input mt-1" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="เช่น ปวช.1/1" required />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-3">
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingStudent ? 'บันทึกการแก้ไข' : 'เพิ่มนักศึกษา'}
            </button>
            {editingStudent && (
              <button type="button" className="btn-outline" onClick={cancelEditing} disabled={submitting}>
                <X className="h-4 w-4" /> ยกเลิก
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="font-bold text-slate-900">นำเข้ารายชื่อจาก CSV</h2>
          <p className="mt-1 text-xs text-slate-500">
            คอลัมน์: studentId,prefix,firstName,lastName,level,room — หรือใช้หัวตารางภาษาไทย รหัสนักศึกษา,คำนำหน้า,ชื่อ,นามสกุล,ระดับชั้น,ห้อง
          </p>
        </div>
        <label className="btn-outline w-fit cursor-pointer">
          <Upload className="h-4 w-4" /> เลือกไฟล์ CSV
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={readFile} />
        </label>
        <textarea
          className="input min-h-36 font-mono text-sm"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          placeholder={'studentId,prefix,firstName,lastName,level,room\n66001,นาย,สมชาย,ใจดี,ปวช.1,ปวช.1/1'}
        />
        <button type="button" className="btn-primary w-fit" onClick={importCsv} disabled={submitting || !csv.trim()}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          นำเข้าข้อมูล CSV
        </button>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div>
            <h2 className="font-bold text-slate-900">รายชื่อนักศึกษาทั้งหมด</h2>
            <p className="text-sm text-slate-500">พบ {total} คน</p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input py-2 pl-9" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="ค้นหารหัสหรือชื่อ" />
          </label>
        </div>
        {students.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">รหัสนักศึกษา</th>
                  <th className="px-4 py-3 font-semibold">ชื่อ-นามสกุล</th>
                  <th className="px-4 py-3 font-semibold">ระดับชั้น</th>
                  <th className="px-4 py-3 font-semibold">ห้อง</th>
                  <th className="px-4 py-3 text-right font-semibold">คะแนนหักสะสม</th>
                  <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((student) => (
                  <tr key={student._id}>
                    <td className="px-4 py-3">{student.studentId}</td>
                    <td className="px-4 py-3">{student.prefix}{student.firstName} {student.lastName}</td>
                    <td className="px-4 py-3">{student.level}</td>
                    <td className="px-4 py-3">{student.room}</td>
                    <td className="px-4 py-3 text-right">{student.totalDeductedPoints}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-blue-700 hover:bg-blue-50" onClick={() => editStudent(student)}>
                        <Pencil className="h-4 w-4" /> แก้ไข
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-slate-500">{loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบนักศึกษา'}</p>
        )}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <button className="btn-outline !min-h-9 !px-3 !py-1.5 text-sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>ก่อนหน้า</button>
          <span className="text-sm text-slate-500">หน้า {page} / {pages}</span>
          <button className="btn-outline !min-h-9 !px-3 !py-1.5 text-sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>ถัดไป</button>
        </div>
      </section>
    </div>
  );
}
