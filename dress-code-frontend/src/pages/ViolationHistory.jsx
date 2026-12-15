import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, Eye, History, Loader2, Pencil, Save, Search, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { VIOLATION_TYPES } from '../constants/violations.js';
import PageHeader from '../components/PageHeader.jsx';

const LEVELS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'];
const STATUSES = [
  { value: 'PENDING', label: 'รอดำเนินการ' },
  { value: 'ACKNOWLEDGED', label: 'รับทราบ/ตักเตือนแล้ว' },
  { value: 'RESOLVED', label: 'ปรับปรุงตัวแล้ว' },
];
const PAGE_SIZE = 20;

const statusClass = {
  PENDING: 'bg-amber-100 text-amber-800',
  ACKNOWLEDGED: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
};

function getImageUrl(imagePath) {
  if (!imagePath) return '';
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  const origin = /^https?:\/\//i.test(apiUrl) ? new URL(apiUrl).origin : window.location.origin;
  return new URL(imagePath, origin).href;
}

function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(records) {
  const rows = [
    ['วันที่', 'รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'ระดับชั้น', 'ห้อง', 'ประเภทความผิด', 'คะแนน', 'สถานะ', 'หมายเหตุ', 'ผู้บันทึก'],
    ...records.map((record) => [
      record.dateKey,
      record.student?.studentId,
      `${record.student?.prefix || ''}${record.student?.firstName || ''} ${record.student?.lastName || ''}`.trim(),
      record.student?.level,
      record.student?.room,
      (record.violations || []).map((item) => `${item.code} ${item.title}`).join('; '),
      record.totalPoints,
      STATUSES.find((item) => item.value === record.status)?.label || record.status,
      record.note,
      record.recordedBy?.fullName,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `violation-report-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function ViolationHistory({ title }) {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ q: '', date: '', level: '', room: '', status: '' });
  const [studentQuery, setStudentQuery] = useState('');
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState('');
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [image, setImage] = useState(null);
  const [studentDetails, setStudentDetails] = useState(null);
  const [studentDetailsLoading, setStudentDetailsLoading] = useState(false);
  const [studentDetailsError, setStudentDetailsError] = useState('');
  const [editingRecordId, setEditingRecordId] = useState('');
  const [editViolations, setEditViolations] = useState([]);
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const params = useMemo(() => {
    const result = { page, limit: PAGE_SIZE };
    Object.entries(filters).forEach(([key, value]) => {
      if (value) result[key] = value;
    });
    return result;
  }, [filters, page]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/violations', { params });
      setRecords(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages || 1);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => current.q === studentQuery ? current : { ...current, q: studentQuery });
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [studentQuery]);

  useEffect(() => {
    let active = true;
    const loadRooms = async () => {
      setRoomsLoading(true);
      setRoomsError('');
      try {
        const firstPage = await api.get('/students', { params: { page: 1, limit: 100 } });
        const students = [...firstPage.data.data];
        for (let currentPage = 2; currentPage <= firstPage.data.pages; currentPage += 1) {
          const res = await api.get('/students', { params: { page: currentPage, limit: 100 } });
          students.push(...res.data.data);
        }
        if (active) {
          const uniqueRooms = new Map(
            students
              .filter((student) => student.room && student.level)
              .map((student) => [`${student.level}:${student.room}`, { level: student.level, room: student.room }])
          );
          setRooms([...uniqueRooms.values()].sort((a, b) => a.room.localeCompare(b.room, 'th')));
        }
      } catch (err) {
        if (active) setRoomsError(getErrorMessage(err));
      } finally {
        if (active) setRoomsLoading(false);
      }
    };
    loadRooms();
    return () => {
      active = false;
    };
  }, []);

  const visibleRooms = rooms.filter((room) => !filters.level || room.level === filters.level);

  const changeFilter = (key, value) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === 'level' ? { room: '' } : {}),
    }));
    setPage(1);
  };

  const updateStatus = async (record, status) => {
    setUpdatingId(record._id);
    setNotice('');
    setError('');
    try {
      await api.patch(`/violations/${record._id}/status`, { status });
      setNotice('อัปเดตสถานะเรียบร้อยแล้ว');
      await loadRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingId('');
    }
  };

  const openStudentDetails = async (student) => {
    setStudentDetails(null);
    setStudentDetailsError('');
    setStudentDetailsLoading(true);
    setEditingRecordId('');
    try {
      const res = await api.get(`/students/${encodeURIComponent(student.studentId)}`);
      setStudentDetails(res.data.data);
    } catch (err) {
      setStudentDetailsError(getErrorMessage(err));
    } finally {
      setStudentDetailsLoading(false);
    }
  };

  const startEditingRecord = (record) => {
    setEditingRecordId(record._id);
    setEditViolations(record.violations.map((item) => ({
      code: item.code,
      title: item.title,
      points: item.points,
    })));
    setEditNote(record.note || '');
    setStudentDetailsError('');
  };

  const toggleEditViolation = (item) => {
    setEditViolations((current) =>
      current.some((selected) => selected.code === item.code)
        ? current.filter((selected) => selected.code !== item.code)
        : [...current, item]
    );
  };

  const saveViolationEdit = async (record) => {
    if (!editViolations.length) {
      setStudentDetailsError('เลือกรายการความผิดอย่างน้อย 1 รายการ');
      return;
    }
    setSavingEdit(true);
    setStudentDetailsError('');
    try {
      await api.patch(`/violations/${record._id}`, { violations: editViolations, note: editNote });
      const res = await api.get(`/students/${encodeURIComponent(studentDetails.student.studentId)}`);
      setStudentDetails(res.data.data);
      setEditingRecordId('');
      setNotice('แก้ไขรายการความผิดและคะแนนสะสมเรียบร้อยแล้ว');
      await loadRecords();
    } catch (err) {
      setStudentDetailsError(getErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const exportReport = async () => {
    setExporting(true);
    setError('');
    try {
      const first = await api.get('/violations', { params: { ...params, page: 1, limit: 100 } });
      const allRecords = [...first.data.data];
      for (let currentPage = 2; currentPage <= first.data.pages; currentPage += 1) {
        const res = await api.get('/violations', {
          params: { ...params, page: currentPage, limit: 100 },
        });
        allRecords.push(...res.data.data);
      }
      downloadCsv(allRecords);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={title || 'ประวัติการบันทึก'}
        description="ค้นหา ตรวจสอบ และติดตามรายการบันทึกความผิด"
        icon={History}
        eyebrow="ข้อมูลและการติดตาม"
        action={(
          <button type="button" className="btn-outline !min-h-11 !px-3 text-sm sm:!px-4" onClick={exportReport} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="hidden sm:inline">Export CSV / Excel</span>
            <span className="sm:hidden">Export</span>
          </button>
        )}
      />

      {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {roomsError && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">โหลดรายชื่อห้องไม่สำเร็จ: {roomsError}</div>}
      {notice && <div role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</div>}

      <section className="card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <label className="text-sm font-medium text-slate-600">
          ค้นหานักศึกษา
          <span className="relative mt-1 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input py-2 pl-9"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="รหัส ชื่อ หรือนามสกุล"
            />
          </span>
        </label>
        <label className="text-sm font-medium text-slate-600">
          วันที่
          <input type="date" className="input mt-1" value={filters.date} onChange={(e) => changeFilter('date', e.target.value)} />
        </label>
        <label className="text-sm font-medium text-slate-600">
          ระดับชั้น
          <select className="input mt-1" value={filters.level} onChange={(e) => changeFilter('level', e.target.value)}>
            <option value="">ทุกระดับชั้น</option>
            {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-600">
          ห้อง
          <select className="input mt-1" value={filters.room} onChange={(e) => changeFilter('room', e.target.value)} disabled={roomsLoading}>
            <option value="">{roomsLoading ? 'กำลังโหลดห้อง...' : 'ทุกห้อง'}</option>
            {visibleRooms.map(({ level, room }) => <option key={`${level}:${room}`} value={room}>{room}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-600">
          สถานะ
          <select className="input mt-1" value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}>
            <option value="">ทุกสถานะ</option>
            {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select>
        </label>
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 text-sm text-slate-500">
          <span>พบ {total} รายการ</span>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-blue-700" />}
        </div>
        {records.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">วันที่</th>
                  <th className="px-4 py-3 font-semibold">นักศึกษา</th>
                  <th className="px-4 py-3 font-semibold">ความผิด</th>
                  <th className="px-4 py-3 font-semibold">สถานะ</th>
                  <th className="px-4 py-3 font-semibold">หลักฐาน</th>
                  <th className="px-4 py-3 font-semibold">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((record) => (
                  <tr key={record._id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3">{record.dateKey}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left font-semibold text-blue-800 hover:underline focus:outline-none focus:ring-2 focus:ring-blue-400"
                        onClick={() => openStudentDetails(record.student)}
                      >
                        {record.student?.prefix}{record.student?.firstName} {record.student?.lastName}
                      </button>
                      <p className="text-xs text-slate-500">
                        {record.student?.studentId} · {record.student?.level}/{record.student?.room}
                        <button
                          type="button"
                          className="ml-2 inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                          onClick={() => openStudentDetails(record.student)}
                        >
                          <Eye className="h-3 w-3" /> รายละเอียด
                        </button>
                      </p>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      {(record.violations || []).map((item) => (
                        <p key={`${record._id}-${item.code}`}>{item.code} {item.title} <span className="text-slate-500">(-{item.points})</span></p>
                      ))}
                      {record.note && <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {record.note}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[record.status] || 'bg-slate-100 text-slate-700'}`}>
                        {STATUSES.find((item) => item.value === record.status)?.label || record.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {record.evidenceImage ? (
                        <button className="inline-flex items-center gap-1 text-blue-700 hover:underline" onClick={() => setImage(getImageUrl(record.evidenceImage))}>
                          ดูรูป <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      ) : <span className="text-slate-400">ไม่มี</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1.5">
                        {(user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-left text-xs font-semibold text-indigo-700 hover:underline"
                            onClick={() => openStudentDetails(record.student)}
                          >
                            <Eye className="h-3.5 w-3.5" /> ดูรายละเอียด / แก้ไข
                          </button>
                        )}
                        {user?.role === 'TEACHER' && (
                          <>
                          <button
                            className="text-left text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
                            disabled={updatingId === record._id || record.status === 'ACKNOWLEDGED'}
                            onClick={() => updateStatus(record, 'ACKNOWLEDGED')}
                          >
                            รับทราบ/ตักเตือนแล้ว
                          </button>
                          <button
                            className="text-left text-xs font-semibold text-green-700 hover:underline disabled:opacity-50"
                            disabled={updatingId === record._id || record.status === 'RESOLVED'}
                            onClick={() => updateStatus(record, 'RESOLVED')}
                          >
                            ปรับปรุงตัวแล้ว
                          </button>
                          </>
                        )}
                        {user?.role === 'ADMIN' && (
                          <span className="text-xs text-slate-400">{record.recordedBy?.fullName || '-'}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-slate-500">{loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการตามตัวกรอง'}</p>
        )}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <button className="btn-outline !min-h-9 !px-3 !py-1.5 text-sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>ก่อนหน้า</button>
          <span className="text-sm text-slate-500">หน้า {page} / {pages}</span>
          <button className="btn-outline !min-h-9 !px-3 !py-1.5 text-sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>ถัดไป</button>
        </div>
      </section>

      {studentDetailsLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="status">
          <div className="flex items-center gap-3 rounded-xl bg-white px-5 py-4 text-slate-700 shadow-xl">
            <Loader2 className="h-5 w-5 animate-spin text-blue-700" /> กำลังโหลดรายละเอียดนักศึกษา...
          </div>
        </div>
      )}

      {studentDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-details-title"
          onClick={() => { setStudentDetails(null); setEditingRecordId(''); }}
        >
          <section className="my-auto max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 id="student-details-title" className="text-lg font-bold text-slate-900">รายละเอียดนักศึกษา</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {studentDetails.student.prefix}{studentDetails.student.firstName} {studentDetails.student.lastName}
                  {' · '}{studentDetails.student.studentId}
                </p>
              </div>
              <button
                type="button"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                onClick={() => { setStudentDetails(null); setEditingRecordId(''); }}
                aria-label="ปิดรายละเอียด"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="max-h-[calc(92vh-76px)] space-y-5 overflow-y-auto p-5 sm:p-6">
              {studentDetailsError && (
                <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{studentDetailsError}</div>
              )}
              <section className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">ระดับ / ห้อง</p>
                  <p className="mt-1 font-bold text-slate-800">{studentDetails.student.level} · {studentDetails.student.room}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">คะแนนหักสะสม</p>
                  <p className="mt-1 font-bold text-red-700">{studentDetails.student.totalDeductedPoints} คะแนน</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">จำนวนประวัติความผิด</p>
                  <p className="mt-1 font-bold text-slate-800">{studentDetails.violationHistory.length} รายการ</p>
                </div>
              </section>

              <section>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">ประวัติและรายละเอียดความผิด</h3>
                    <p className="mt-1 text-xs text-slate-500">ผู้มีสิทธิ์ Admin/Teacher สามารถแก้ประเภทความผิดและหมายเหตุ คะแนนสะสมจะคำนวณปรับให้อัตโนมัติ</p>
                  </div>
                </div>

                {studentDetails.violationHistory.length ? (
                  <div className="space-y-3">
                    {studentDetails.violationHistory.map((record) => {
                      const editing = editingRecordId === record._id;
                      const points = (editing ? editViolations : record.violations).reduce((sum, item) => sum + Number(item.points), 0);
                      const options = [...new Map(
                        [...VIOLATION_TYPES, ...record.violations].map((item) => [item.code, item])
                      ).values()];

                      return (
                        <article key={record._id} className="rounded-xl border border-slate-200 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-slate-800">{record.dateKey}</p>
                              <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[record.status] || 'bg-slate-100 text-slate-700'}`}>
                                {STATUSES.find((status) => status.value === record.status)?.label || record.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-lg bg-red-50 px-3 py-1.5 text-sm font-bold text-red-700">หัก {points} คะแนน</span>
                              {record.evidenceImage && (
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
                                  onClick={() => setImage(getImageUrl(record.evidenceImage))}
                                >
                                  <ExternalLink className="h-4 w-4" /> หลักฐาน
                                </button>
                              )}
                            </div>
                          </div>

                          {editing ? (
                            <div className="mt-4 space-y-3">
                              <fieldset>
                                <legend className="mb-2 text-sm font-semibold text-slate-700">เลือกรายการความผิด</legend>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {options.map((item) => {
                                    const checked = editViolations.some((selected) => selected.code === item.code);
                                    return (
                                      <label key={item.code} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${checked ? 'border-blue-300 bg-blue-50' : 'border-slate-200'}`}>
                                        <input
                                          type="checkbox"
                                          className="mt-0.5 h-4 w-4 accent-blue-700"
                                          checked={checked}
                                          onChange={() => toggleEditViolation(item)}
                                        />
                                        <span className="min-w-0 flex-1 text-slate-700">{item.title}</span>
                                        <span className="shrink-0 text-xs font-semibold text-slate-500">{item.points} คะแนน</span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </fieldset>
                              <label className="block text-sm font-medium text-slate-600">
                                หมายเหตุ
                                <textarea className="input mt-1 resize-y" rows={2} maxLength={300} value={editNote} onChange={(event) => setEditNote(event.target.value)} />
                              </label>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="btn-primary !min-h-10 !px-3 !py-2 text-sm"
                                  disabled={savingEdit}
                                  onClick={() => saveViolationEdit(record)}
                                >
                                  {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                  บันทึกการแก้ไข
                                </button>
                                <button type="button" className="btn-outline !min-h-10 !px-3 !py-2 text-sm" disabled={savingEdit} onClick={() => setEditingRecordId('')}>
                                  ยกเลิก
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <ul className="mt-3 space-y-1">
                                {record.violations.map((item) => (
                                  <li key={`${record._id}-${item.code}`} className="text-sm text-slate-700">
                                    {item.code} · {item.title} <span className="text-slate-500">(-{item.points} คะแนน)</span>
                                  </li>
                                ))}
                              </ul>
                              {record.note && <p className="mt-2 text-sm text-slate-500">หมายเหตุ: {record.note}</p>}
                              {(user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
                                <button
                                  type="button"
                                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                  onClick={() => startEditingRecord(record)}
                                >
                                  <Pencil className="h-4 w-4" /> แก้ไขรายการความผิด
                                </button>
                              )}
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">ยังไม่มีประวัติความผิดของนักศึกษาคนนี้</p>
                )}
              </section>
            </div>
          </section>
        </div>
      )}

      {image && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="รูปหลักฐาน" onClick={() => setImage(null)}>
          <div className="relative max-h-full max-w-5xl" onClick={(event) => event.stopPropagation()}>
            <button className="absolute -right-3 -top-3 rounded-full bg-white p-2 text-slate-700 shadow" onClick={() => setImage(null)} aria-label="ปิดรูป">
              <X className="h-5 w-5" />
            </button>
            <img src={image} alt="รูปหลักฐานการทำผิด" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
