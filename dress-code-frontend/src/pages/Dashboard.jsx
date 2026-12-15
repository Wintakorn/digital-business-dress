import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarDays,
  CalendarPlus,
  CheckCircle,
  Clock3,
  ClipboardList,
  Download,
  Eye,
  Loader2,
  Pencil,
  Printer,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getErrorMessage } from '../api/axios.js';

const COLORS = ['#2563eb', '#f97316', '#16a34a', '#9333ea', '#dc2626', '#0891b2'];

function formatNumber(value) {
  return Number(value || 0).toLocaleString('th-TH');
}

function formatThaiDate(date) {
  if (!date) return '-';
  return new Date(`${date}T12:00:00`).toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function MetricCard({ label, value, detail, icon: Icon, tone }) {
  return (
    <article className="card flex min-h-36 items-start gap-4 p-5 transition-shadow hover:shadow-md">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-2 text-2xl font-extrabold leading-tight text-slate-900">{value}</p>
        {detail && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">{detail}</p>}
      </div>
    </article>
  );
}

function LevelTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-lg">
      <p className="mb-2 font-bold text-slate-800">{label}</p>
      <p className="text-blue-700">สะสม: {formatNumber(row.count)} รายการ</p>
      <p className="text-orange-600">วันนี้: {formatNumber(row.today)} รายการ</p>
      <p className="mt-1 border-t border-slate-100 pt-1 text-slate-500">หักสะสม: {formatNumber(row.totalPoints)} คะแนน</p>
    </div>
  );
}

function ViolationTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-lg">
      <p className="max-w-56 font-semibold text-slate-800">{item.title}</p>
      <p className="mt-1 text-slate-600">{formatNumber(item.count)} ครั้ง ({item.percentage}%)</p>
    </div>
  );
}

function getDefaultAppointmentTime() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toLocalDateTimeInput(value) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatAppointmentDate(value) {
  return new Date(value).toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const FOLLOW_UP_STATUS = {
  SCHEDULED: { label: 'นัดหมายแล้ว', className: 'bg-blue-50 text-blue-700' },
  COMPLETED: { label: 'พบผู้ปกครองแล้ว', className: 'bg-green-50 text-green-700' },
  CANCELLED: { label: 'ยกเลิก', className: 'bg-slate-100 text-slate-600' },
};

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [followUps, setFollowUps] = useState([]);
  const [followUpsError, setFollowUpsError] = useState('');
  const [activeRisk, setActiveRisk] = useState(null);
  const [studentHistory, setStudentHistory] = useState([]);
  const [activeFollowUp, setActiveFollowUp] = useState(null);
  const [meetingForm, setMeetingForm] = useState({ scheduledAt: getDefaultAppointmentTime(), parentName: '', parentPhone: '', reason: '' });
  const [meetingLoading, setMeetingLoading] = useState(false);
  const [meetingSaving, setMeetingSaving] = useState(false);
  const [meetingError, setMeetingError] = useState('');
  const [meetingStatusUpdating, setMeetingStatusUpdating] = useState('');
  const [editingAppointment, setEditingAppointment] = useState(false);
  const [showAppointmentPreview, setShowAppointmentPreview] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const appointmentPreviewRef = useRef(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/summary');
      setSummary(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFollowUps = useCallback(async () => {
    setFollowUpsError('');
    try {
      const res = await api.get('/follow-ups');
      setFollowUps(res.data.data);
    } catch (err) {
      setFollowUpsError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadSummary();
    loadFollowUps();
  }, [loadFollowUps, loadSummary]);

  const openRiskDetails = async (student) => {
    setActiveRisk(student);
    setActiveFollowUp(null);
    setStudentHistory([]);
    setMeetingError('');
    setEditingAppointment(false);
    setShowAppointmentPreview(false);
    setMeetingForm({
      scheduledAt: getDefaultAppointmentTime(),
      parentName: '',
      parentPhone: '',
      reason: `ติดตามคะแนนหักสะสม ${student.totalDeductedPoints} คะแนน`,
    });
    setMeetingLoading(true);
    try {
      const [studentRes, followUpRes] = await Promise.all([
        api.get(`/students/${encodeURIComponent(student.studentId)}`),
        api.get('/follow-ups', { params: { studentId: student.studentId } }),
      ]);
      setStudentHistory(studentRes.data.data.violationHistory || []);
      setActiveFollowUp(followUpRes.data.data.find((item) => item.status === 'SCHEDULED') || null);
    } catch (err) {
      setMeetingError(getErrorMessage(err));
    } finally {
      setMeetingLoading(false);
    }
  };

  const scheduleMeeting = async (event) => {
    event.preventDefault();
    if (!activeRisk) return;
    setMeetingSaving(true);
    setMeetingError('');
    try {
      const res = await api.post('/follow-ups', {
        studentId: activeRisk.studentId,
        scheduledAt: new Date(meetingForm.scheduledAt).toISOString(),
        parentName: meetingForm.parentName,
        parentPhone: meetingForm.parentPhone,
        reason: meetingForm.reason,
      });
      setActiveFollowUp(res.data.data);
      setFollowUps((current) => [...current, res.data.data].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)));
      setEditingAppointment(false);
      setShowAppointmentPreview(true);
    } catch (err) {
      setMeetingError(getErrorMessage(err));
    } finally {
      setMeetingSaving(false);
    }
  };

  const editAppointment = (followUp) => {
    setActiveFollowUp(followUp);
    setMeetingForm({
      scheduledAt: toLocalDateTimeInput(followUp.scheduledAt),
      parentName: followUp.parentName || '',
      parentPhone: followUp.parentPhone || '',
      reason: followUp.reason || '',
    });
    setEditingAppointment(true);
    setShowAppointmentPreview(false);
    setMeetingError('');
  };

  const saveAppointmentEdit = async (event) => {
    event.preventDefault();
    if (!activeFollowUp) return;
    setMeetingSaving(true);
    setMeetingError('');
    try {
      const res = await api.put(`/follow-ups/${activeFollowUp._id}`, {
        scheduledAt: new Date(meetingForm.scheduledAt).toISOString(),
        parentName: meetingForm.parentName,
        parentPhone: meetingForm.parentPhone,
        reason: meetingForm.reason,
      });
      setActiveFollowUp(res.data.data);
      setFollowUps((current) => current.map((item) => item._id === activeFollowUp._id ? res.data.data : item));
      setEditingAppointment(false);
      setShowAppointmentPreview(true);
    } catch (err) {
      setMeetingError(getErrorMessage(err));
    } finally {
      setMeetingSaving(false);
    }
  };

  const downloadAppointmentPdf = async () => {
    if (!appointmentPreviewRef.current || !activeRisk) return;
    setPdfGenerating(true);
    setMeetingError('');
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      if (document.fonts?.ready) await document.fonts.ready;

      const canvas = await html2canvas(appointmentPreviewRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: appointmentPreviewRef.current.scrollWidth,
      });
      if (!canvas.width || !canvas.height) throw new Error('ไม่สามารถสร้างภาพใบนัดได้ กรุณาลองอีกครั้ง');

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = 190;
      const pageHeight = 277;
      const sourcePageHeight = Math.floor((canvas.width * pageHeight) / pageWidth);
      let offsetY = 0;
      let page = 0;

      while (offsetY < canvas.height) {
        const sliceHeight = Math.min(sourcePageHeight, canvas.height - offsetY);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;
        const context = pageCanvas.getContext('2d');
        if (!context) throw new Error('เบราว์เซอร์ไม่สามารถจัดหน้า PDF ได้');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        context.drawImage(canvas, 0, offsetY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

        if (page > 0) pdf.addPage();
        const imageHeight = (sliceHeight / canvas.width) * pageWidth;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', 10, 10, pageWidth, imageHeight, undefined, 'FAST');
        offsetY += sliceHeight;
        page += 1;
      }

      const safeStudentId = String(activeRisk.studentId).replace(/[^a-zA-Z0-9_-]/g, '-');
      pdf.save(`parent-meeting-${safeStudentId}.pdf`);
    } catch (err) {
      setMeetingError(err.message || 'ดาวน์โหลด PDF ไม่สำเร็จ กรุณาลองพิมพ์หรือดาวน์โหลดอีกครั้ง');
    } finally {
      setPdfGenerating(false);
    }
  };

  const updateMeetingStatus = async (followUp, status) => {
    setMeetingStatusUpdating(followUp._id);
    setFollowUpsError('');
    try {
      const res = await api.patch(`/follow-ups/${followUp._id}/status`, { status });
      setFollowUps((current) => current.map((item) => item._id === followUp._id ? res.data.data : item));
      if (activeFollowUp?._id === followUp._id) setActiveFollowUp(res.data.data);
    } catch (err) {
      setFollowUpsError(getErrorMessage(err));
    } finally {
      setMeetingStatusUpdating('');
    }
  };

  const chartData = useMemo(
    () =>
      (summary?.byLevel || []).map((row, index) => ({
        ...row,
        today: summary?.byLevelToday?.[index]?.count || 0,
      })),
    [summary]
  );
  const pieData = useMemo(() => {
    const violations = summary?.topViolations || [];
    const total = violations.reduce((sum, item) => sum + item.count, 0);
    return violations.map((item) => ({
      ...item,
      percentage: total ? Math.round((item.count / total) * 100) : 0,
    }));
  }, [summary]);

  const totalRecords = chartData.reduce((sum, row) => sum + row.count, 0);
  const totalPoints = chartData.reduce((sum, row) => sum + row.totalPoints, 0);
  const pieTotal = pieData.reduce((sum, item) => sum + item.count, 0);
  const mostFrequent = pieData[0];
  const riskStudents = summary?.studentsOverThreshold || [];
  const threshold = summary?.pointThreshold ?? 30;
  const upcomingFollowUps = followUps
    .filter((item) => item.status === 'SCHEDULED' && new Date(item.scheduledAt) >= new Date())
    .slice(0, 6);

  if (loading && !summary) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-blue-700">
        <Loader2 className="h-9 w-9 animate-spin" />
        <p className="text-sm text-slate-500">กำลังเตรียมข้อมูลสรุป...</p>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-3 text-lg font-bold text-slate-900">โหลด Dashboard ไม่สำเร็จ</h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button type="button" className="btn-primary mt-5" onClick={loadSummary}>
          <RefreshCw className="h-4 w-4" /> ลองอีกครั้ง
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-6 text-slate-900 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              <CalendarDays className="h-4 w-4" /> ภาพรวมระบบ
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-blue-950 sm:text-3xl">แดชบอร์ดสรุปผล</h1>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">{formatThaiDate(summary?.date)}</p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 disabled:opacity-70"
            onClick={loadSummary}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'กำลังอัปเดต' : 'อัปเดตข้อมูล'}
          </button>
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="บันทึกความผิดวันนี้"
          value={`${formatNumber(summary?.todayViolationCount)} รายการ`}
          detail="จำนวนนักศึกษาที่ถูกบันทึกวันนี้"
          icon={ClipboardList}
          tone="bg-blue-50 text-blue-700"
        />
        <MetricCard
          label="นักศึกษาที่เคยทำผิด"
          value={`${formatNumber(summary?.totalOffenders)} คน`}
          detail={`จากประวัติทั้งหมด ${formatNumber(totalRecords)} รายการ`}
          icon={Users}
          tone="bg-indigo-50 text-indigo-700"
        />
        <MetricCard
          label="ประเภทความผิดที่พบบ่อย"
          value={mostFrequent ? `${formatNumber(mostFrequent.count)} ครั้ง` : 'ยังไม่มีข้อมูล'}
          detail={mostFrequent ? `${mostFrequent.code} · ${mostFrequent.title}` : 'จะแสดงเมื่อมีการบันทึก'}
          icon={Award}
          tone="bg-amber-50 text-amber-700"
        />
        <MetricCard
          label="นักศึกษากลุ่มเสี่ยง"
          value={`${formatNumber(riskStudents.length)} คน`}
          detail={`คะแนนหักสะสมเกิน ${formatNumber(threshold)} คะแนน`}
          icon={AlertTriangle}
          tone="bg-red-50 text-red-700"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <article className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">การบันทึกแยกตามระดับชั้น</h2>
              <p className="mt-1 text-sm text-slate-500">เปรียบเทียบยอดสะสมกับวันนี้</p>
            </div>
            <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">หน่วย: รายการ</span>
          </div>
          <div className="mt-5 h-72">
            {totalRecords ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }} barGap={5}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="level" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<LevelTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="count" name="ยอดสะสม" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={38} />
                  <Bar dataKey="today" name="วันนี้" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-2xl bg-slate-50 text-center">
                <ClipboardList className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-500">ยังไม่มีประวัติการบันทึก</p>
              </div>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
            <div>
              <p className="text-xs text-slate-500">รายการสะสม</p>
              <p className="mt-1 font-bold text-slate-900">{formatNumber(totalRecords)} <span className="text-xs font-normal text-slate-500">รายการ</span></p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">คะแนนหักสะสม</p>
              <p className="mt-1 font-bold text-slate-900">{formatNumber(totalPoints)} <span className="text-xs font-normal text-slate-500">คะแนน</span></p>
            </div>
          </div>
        </article>

        <article className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">สัดส่วนประเภทความผิด</h2>
              <p className="mt-1 text-sm text-slate-500">นับจำนวนรายการความผิดสะสม</p>
            </div>
            <span className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700">
              รวม {formatNumber(pieTotal)} ครั้ง
            </span>
          </div>
          {pieData.length ? (
            <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row">
              <div className="h-64 w-full sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="title"
                      cx="50%"
                      cy="50%"
                      innerRadius={66}
                      outerRadius={98}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {pieData.map((item, index) => (
                        <Cell key={item.code} fill={COLORS[index % COLORS.length]} />
                      ))}
                      <Label
                        value={`${formatNumber(pieTotal)} ครั้ง`}
                        position="center"
                        style={{ fill: '#0f172a', fontSize: '16px', fontWeight: 700 }}
                      />
                    </Pie>
                    <Tooltip content={<ViolationTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full space-y-3 sm:flex-1">
                {pieData.map((item, index) => (
                  <li key={item.code} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-slate-700">{item.title}</p>
                      <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500">
                        <span>{formatNumber(item.count)} ครั้ง</span>
                        <span className="font-semibold text-slate-700">{item.percentage}%</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-5 flex h-64 flex-col items-center justify-center rounded-2xl bg-slate-50 text-center">
              <Award className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-500">ยังไม่มีข้อมูลประเภทความผิด</p>
            </div>
          )}
        </article>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ติดตามนักศึกษากลุ่มเสี่ยง</h2>
              <p className="mt-1 text-sm text-slate-500">คะแนนหักเกิน {formatNumber(threshold)} คะแนน · เรียงจากคะแนนสูงสุด</p>
            </div>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1.5 text-sm font-bold text-red-700">{formatNumber(riskStudents.length)} คน</span>
        </div>
        {riskStudents.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">นักศึกษา</th>
                  <th className="px-5 py-3 font-semibold">ระดับ / ห้อง</th>
                  <th className="px-5 py-3 font-semibold">คะแนนหักสะสม</th>
                  <th className="px-5 py-3 text-right font-semibold">เกินเกณฑ์</th>
                  <th className="px-5 py-3 text-right font-semibold">ติดตาม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {riskStudents.map((student, index) => (
                  <tr key={student._id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-800">{student.prefix}{student.firstName} {student.lastName}</p>
                          <p className="mt-0.5 text-xs text-slate-500">รหัส {student.studentId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-medium text-slate-700">{student.level}</span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-slate-600">{student.room}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-slate-900">{formatNumber(student.totalDeductedPoints)}</span>
                      <span className="ml-1 text-xs text-slate-500">คะแนน</span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">
                        +{formatNumber(student.totalDeductedPoints - threshold)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                        onClick={() => openRiskDetails(student)}
                      >
                        <CalendarPlus className="h-4 w-4" /> นัดผู้ปกครอง
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-600">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <p className="mt-3 font-semibold text-slate-800">ยังไม่มีนักศึกษาที่เกินเกณฑ์</p>
            <p className="mt-1 text-sm text-slate-500">ไม่พบผู้ที่มีคะแนนหักสะสมเกิน {formatNumber(threshold)} คะแนน</p>
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">นัดพบผู้ปกครองที่กำลังจะถึง</h2>
            <p className="mt-1 text-sm text-slate-500">จัดการนัดหมายสำหรับนักศึกษากลุ่มเสี่ยง</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700">{upcomingFollowUps.length} นัด</span>
        </div>
        {followUpsError && <p role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{followUpsError}</p>}
        {upcomingFollowUps.length ? (
          <div className="divide-y divide-slate-100">
            {upcomingFollowUps.map((followUp) => (
              <article key={followUp._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Clock3 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800">
                      {followUp.student?.prefix}{followUp.student?.firstName} {followUp.student?.lastName}
                      <span className="ml-2 text-xs font-normal text-slate-500">{followUp.student?.studentId} · {followUp.student?.room}</span>
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{formatAppointmentDate(followUp.scheduledAt)} · {followUp.reason}</p>
                    {followUp.parentName && <p className="mt-1 text-xs text-slate-500">ผู้ปกครอง: {followUp.parentName}{followUp.parentPhone ? ` · ${followUp.parentPhone}` : ''}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    onClick={() => openRiskDetails(followUp.student)}
                  >
                    <Pencil className="h-4 w-4" /> ดู/แก้ไข
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
                    disabled={meetingStatusUpdating === followUp._id}
                    onClick={() => updateMeetingStatus(followUp, 'COMPLETED')}
                  >
                    <CheckCircle className="h-4 w-4" /> พบแล้ว
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    disabled={meetingStatusUpdating === followUp._id}
                    onClick={() => updateMeetingStatus(followUp, 'CANCELLED')}
                  >
                    <X className="h-4 w-4" /> ยกเลิก
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="px-6 py-8 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">ยังไม่มีนัดหมายที่กำลังจะถึง</p>
          </div>
        )}
      </section>

      {activeRisk && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="follow-up-title"
          onClick={() => setActiveRisk(null)}
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 id="follow-up-title" className="text-lg font-bold text-slate-900">ติดตามและนัดพบผู้ปกครอง</h2>
                <p className="mt-1 text-sm text-slate-500">{activeRisk.prefix}{activeRisk.firstName} {activeRisk.lastName} · {activeRisk.studentId} · {activeRisk.room}</p>
              </div>
              <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => setActiveRisk(null)} aria-label="ปิด">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-red-50 p-4">
                  <p className="text-xs font-medium text-red-700">คะแนนหักสะสม</p>
                  <p className="mt-1 text-2xl font-extrabold text-red-800">{formatNumber(activeRisk.totalDeductedPoints)} คะแนน</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">เกณฑ์ติดตาม</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-800">เกิน {formatNumber(threshold)} คะแนน</p>
                </div>
              </div>

              {meetingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{meetingError}</p>}

              {meetingLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" /> กำลังโหลดประวัติและนัดหมาย...
                </div>
              ) : (
                <>
                  {activeFollowUp?.status === 'SCHEDULED' && !editingAppointment ? (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${FOLLOW_UP_STATUS.SCHEDULED.className}`}>
                            {FOLLOW_UP_STATUS.SCHEDULED.label}
                          </span>
                          <p className="mt-2 font-semibold text-slate-800">{formatAppointmentDate(activeFollowUp.scheduledAt)}</p>
                          <p className="mt-1 text-sm text-slate-600">{activeFollowUp.reason}</p>
                          {(activeFollowUp.parentName || activeFollowUp.parentPhone) && (
                            <p className="mt-2 text-xs text-slate-500">{activeFollowUp.parentName} {activeFollowUp.parentPhone && `· ${activeFollowUp.parentPhone}`}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className="btn-outline !min-h-10" onClick={() => setShowAppointmentPreview((visible) => !visible)}>
                            <Eye className="h-4 w-4" /> {showAppointmentPreview ? 'ซ่อนตัวอย่าง' : 'ตัวอย่างใบนัด'}
                          </button>
                          <button type="button" className="btn-outline !min-h-10" onClick={() => editAppointment(activeFollowUp)}>
                            <Pencil className="h-4 w-4" /> แก้ไขนัด
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form className="space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={editingAppointment ? saveAppointmentEdit : scheduleMeeting}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-800">{editingAppointment ? 'แก้ไขนัดหมาย' : 'สร้างนัดหมายใหม่'}</h3>
                        <button type="button" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50" onClick={() => setShowAppointmentPreview((visible) => !visible)}>
                          <Eye className="h-4 w-4" /> {showAppointmentPreview ? 'ซ่อนตัวอย่าง' : 'ดูตัวอย่างใบนัด'}
                        </button>
                      </div>
                      <label className="block text-sm font-medium text-slate-600">
                        วันและเวลานัด <span className="text-red-600">*</span>
                        <input
                          type="datetime-local"
                          className="input mt-1"
                          min={getDefaultAppointmentTime().slice(0, 10) + 'T00:00'}
                          value={meetingForm.scheduledAt}
                          onChange={(event) => setMeetingForm({ ...meetingForm, scheduledAt: event.target.value })}
                          required
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-medium text-slate-600">
                          ชื่อผู้ปกครอง
                          <input className="input mt-1" value={meetingForm.parentName} onChange={(event) => setMeetingForm({ ...meetingForm, parentName: event.target.value })} maxLength={120} />
                        </label>
                        <label className="text-sm font-medium text-slate-600">
                          เบอร์ติดต่อ
                          <input type="tel" className="input mt-1" value={meetingForm.parentPhone} onChange={(event) => setMeetingForm({ ...meetingForm, parentPhone: event.target.value })} maxLength={30} />
                        </label>
                      </div>
                      <label className="block text-sm font-medium text-slate-600">
                        เหตุผล / รายละเอียด <span className="text-red-600">*</span>
                        <textarea className="input mt-1 resize-y" rows={2} value={meetingForm.reason} onChange={(event) => setMeetingForm({ ...meetingForm, reason: event.target.value })} maxLength={500} required />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={meetingSaving}>
                          {meetingSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingAppointment ? <CheckCircle className="h-4 w-4" /> : <CalendarPlus className="h-4 w-4" />}
                          {meetingSaving ? 'กำลังบันทึกนัดหมาย...' : editingAppointment ? 'บันทึกการแก้ไข' : 'บันทึกนัดหมาย'}
                        </button>
                        {editingAppointment && (
                          <button type="button" className="btn-outline" onClick={() => setEditingAppointment(false)} disabled={meetingSaving}>
                            ยกเลิก
                          </button>
                        )}
                      </div>
                    </form>
                  )}

                  {showAppointmentPreview && (
                    <section className="space-y-2" aria-label="ตัวอย่างใบนัดผู้ปกครอง">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-slate-800">ตัวอย่างใบนัดผู้ปกครอง</h3>
                          <p className="text-xs text-slate-500">ตรวจสอบรายละเอียดก่อนพิมพ์ หรือเลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className="btn-outline !min-h-10 !px-3 !py-2 text-sm" onClick={() => window.print()}>
                            <Printer className="h-4 w-4" /> พิมพ์
                          </button>
                          <button
                            type="button"
                            className="btn-primary !min-h-10 !px-3 !py-2 text-sm"
                            onClick={downloadAppointmentPdf}
                            disabled={pdfGenerating}
                          >
                            {pdfGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                            {pdfGenerating ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
                          </button>
                        </div>
                      </div>
                      <article ref={appointmentPreviewRef} className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm sm:p-8">
                        <header className="border-b-2 border-slate-800 pb-4 text-center">
                          <p className="text-xs text-slate-500">แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล</p>
                          <h4 className="mt-2 text-xl font-bold text-slate-900">ใบนัดพบผู้ปกครอง</h4>
                          <p className="mt-1 text-xs text-slate-500">วันที่พิมพ์ {new Date().toLocaleDateString('th-TH')}</p>
                        </header>
                        <div className="mt-5 space-y-3 text-sm leading-relaxed text-slate-800">
                          <p>เรียน ผู้ปกครองของ <strong>{activeRisk.prefix}{activeRisk.firstName} {activeRisk.lastName}</strong></p>
                          <p>รหัสนักศึกษา <strong>{activeRisk.studentId}</strong> · ระดับ/ห้อง <strong>{activeRisk.level} / {activeRisk.room}</strong></p>
                          <p>คะแนนหักสะสม <strong>{formatNumber(activeRisk.totalDeductedPoints)} คะแนน</strong> (เกณฑ์ติดตามเกิน {formatNumber(threshold)} คะแนน)</p>
                          <p>กำหนดนัด <strong>{formatAppointmentDate(editingAppointment || !activeFollowUp ? meetingForm.scheduledAt : activeFollowUp.scheduledAt)}</strong></p>
                          {(editingAppointment || !activeFollowUp ? meetingForm.parentName : activeFollowUp.parentName) && (
                            <p>ชื่อผู้ปกครอง <strong>{editingAppointment || !activeFollowUp ? meetingForm.parentName : activeFollowUp.parentName}</strong></p>
                          )}
                          {(editingAppointment || !activeFollowUp ? meetingForm.parentPhone : activeFollowUp.parentPhone) && (
                            <p>เบอร์ติดต่อ <strong>{editingAppointment || !activeFollowUp ? meetingForm.parentPhone : activeFollowUp.parentPhone}</strong></p>
                          )}
                          <p>เรื่องที่ขอหารือ <strong>{editingAppointment || !activeFollowUp ? meetingForm.reason : activeFollowUp.reason}</strong></p>
                        </div>
                        <div className="mt-5 border-t border-slate-200 pt-4">
                          <h5 className="font-bold text-slate-800">ประวัติความผิดล่าสุด</h5>
                          {studentHistory.slice(0, 3).map((record) => (
                            <p key={record._id} className="mt-2 border-b border-slate-100 pb-2 text-xs leading-relaxed text-slate-600">
                              {record.dateKey} · {record.violations.map((item) => item.title).join(', ')} · หัก {formatNumber(record.totalPoints)} คะแนน
                            </p>
                          ))}
                          {!studentHistory.length && <p className="mt-2 text-xs text-slate-500">ไม่พบประวัติความผิด</p>}
                        </div>
                        <footer className="mt-10 grid grid-cols-2 gap-6 text-center text-xs text-slate-700">
                          <p>ลงชื่อ ..........................................<br />ผู้ปกครอง</p>
                          <p>ลงชื่อ ..........................................<br />ครูที่ปรึกษา / ผู้ประสานงาน</p>
                        </footer>
                      </article>
                    </section>
                  )}

                  <div>
                    <h3 className="mb-2 font-bold text-slate-800">ประวัติความผิดล่าสุด</h3>
                    {studentHistory.length ? (
                      <ul className="space-y-2">
                        {studentHistory.slice(0, 5).map((record) => (
                          <li key={record._id} className="rounded-lg bg-slate-50 px-3 py-2.5">
                            <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                              <span>{record.dateKey}</span>
                              <span className="font-semibold text-red-700">หัก {formatNumber(record.totalPoints)} คะแนน</span>
                            </div>
                            <p className="mt-1 text-sm text-slate-700">{record.violations.map((item) => item.title).join(', ')}</p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">ไม่พบประวัติความผิด</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {activeRisk && showAppointmentPreview && (
        <article className="printable-report">
          <header className="border-b-2 border-slate-800 pb-4 text-center">
            <p className="text-sm">แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล</p>
            <h1 className="mt-2 text-2xl font-bold">ใบนัดพบผู้ปกครอง</h1>
            <p className="mt-1 text-sm">วันที่พิมพ์ {new Date().toLocaleDateString('th-TH')}</p>
          </header>
          <section className="mt-6 space-y-3 text-sm">
            <p><strong>เรียน:</strong> ผู้ปกครองของ {activeRisk.prefix}{activeRisk.firstName} {activeRisk.lastName}</p>
            <p><strong>รหัสนักศึกษา:</strong> {activeRisk.studentId} <strong className="ml-4">ระดับ/ห้อง:</strong> {activeRisk.level} / {activeRisk.room}</p>
            <p><strong>คะแนนหักสะสม:</strong> {formatNumber(activeRisk.totalDeductedPoints)} คะแนน (เกณฑ์ติดตามเกิน {formatNumber(threshold)} คะแนน)</p>
            <p><strong>กำหนดนัด:</strong> {formatAppointmentDate(editingAppointment || !activeFollowUp ? meetingForm.scheduledAt : activeFollowUp.scheduledAt)}</p>
            {(editingAppointment || !activeFollowUp ? meetingForm.parentName : activeFollowUp.parentName) && (
              <p><strong>ชื่อผู้ปกครอง:</strong> {editingAppointment || !activeFollowUp ? meetingForm.parentName : activeFollowUp.parentName}</p>
            )}
            {(editingAppointment || !activeFollowUp ? meetingForm.parentPhone : activeFollowUp.parentPhone) && (
              <p><strong>เบอร์ติดต่อ:</strong> {editingAppointment || !activeFollowUp ? meetingForm.parentPhone : activeFollowUp.parentPhone}</p>
            )}
            <p><strong>เรื่องที่ขอหารือ:</strong> {editingAppointment || !activeFollowUp ? meetingForm.reason : activeFollowUp.reason}</p>
          </section>
          <section className="mt-6">
            <h2 className="border-b border-slate-400 pb-2 font-bold">ประวัติความผิดล่าสุด</h2>
            {studentHistory.slice(0, 5).map((record) => (
              <div key={record._id} className="border-b border-slate-200 py-2 text-sm">
                <p><strong>{record.dateKey}</strong> · {record.violations.map((item) => item.title).join(', ')} · หัก {formatNumber(record.totalPoints)} คะแนน</p>
                {record.note && <p className="mt-1 text-xs text-slate-600">หมายเหตุ: {record.note}</p>}
              </div>
            ))}
          </section>
          <footer className="mt-12 grid grid-cols-2 gap-10 text-center text-sm">
            <p>ลงชื่อ ................................................<br />ผู้ปกครอง</p>
            <p>ลงชื่อ ................................................<br />ครูที่ปรึกษา / ผู้ประสานงาน</p>
          </footer>
        </article>
      )}
    </div>
  );
}
