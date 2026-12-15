import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Loader2, Camera, ImagePlus, Trash2, Check, Save, X, ChevronRight } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { VIOLATION_TYPES } from '../constants/violations.js';
import { todayKey } from '../utils/date.js';
import compressImage from '../utils/compressImage.js';
import StudentCard from '../components/StudentCard.jsx';
import AlertBox from '../components/AlertBox.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function QuickRecord() {
  // ---- ค้นหานักศึกษา ----
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const reqId = useRef(0);

  // ---- นักศึกษาที่เลือก ----
  const [student, setStudent] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(false);
  const [todayRecord, setTodayRecord] = useState(null); // ถ้ามี = วันนี้ถูกบันทึกไปแล้ว

  // ---- ฟอร์ม ----
  const [selected, setSelected] = useState([]); // รหัสความผิดที่เลือก
  const [note, setNote] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [processingImg, setProcessingImg] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStream, setCameraStream] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);

  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const searchRef = useRef(null);
  const videoRef = useRef(null);
  const cameraRequestRef = useRef(0);

  const totalPoints = useMemo(
    () => VIOLATION_TYPES.filter((v) => selected.includes(v.code)).reduce((s, v) => s + v.points, 0),
    [selected]
  );

  // ค้นหาแบบ real-time (debounce 300ms, ทิ้งผลของ request เก่า)
  useEffect(() => {
    const q = query.trim();
    if (student) return;
    if (!q) {
      setResults([]);
      setSearched(false);
      setSearching(false);
      return;
    }
    setSearching(true);
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/students', { params: { q, limit: 8 } });
        if (id !== reqId.current) return;
        setResults(res.data.data);
        setSearched(true);
      } catch (err) {
        if (id !== reqId.current) return;
        setResults([]);
        showAlert('error', 'ค้นหาไม่สำเร็จ', getErrorMessage(err));
      } finally {
        if (id === reqId.current) setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, student]);

  // ล้าง URL ตัวอย่างรูปเมื่อเปลี่ยน/ออกจากหน้า
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => {
    if (!cameraStream || !videoRef.current) return undefined;
    const video = videoRef.current;
    video.srcObject = cameraStream;
    video.play().catch(() => setCameraError('เปิดภาพจากกล้องไม่สำเร็จ กรุณาเลือกใช้กล้องของอุปกรณ์แทน'));
    return () => {
      video.pause();
      video.srcObject = null;
    };
  }, [cameraStream]);
  useEffect(
    () => () => cameraStream?.getTracks().forEach((track) => track.stop()),
    [cameraStream]
  );
  useEffect(() => () => {
    cameraRequestRef.current += 1;
  }, []);

  const showAlert = (type, title, message) => {
    setAlert({ type, title, message });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setSelected([]);
    setNote('');
    setImage(null);
    setPreview(null);
  };

  const clearStudent = () => {
    setStudent(null);
    setTodayRecord(null);
    setQuery('');
    setResults([]);
    setSearched(false);
    resetForm();
    window.setTimeout(() => searchRef.current?.focus(), 0);
  };

  // เลือกนักศึกษา → โหลดประวัติ เพื่อเช็กว่าวันนี้ถูกบันทึกแล้วหรือยัง
  const pickStudent = async (s) => {
    setAlert(null);
    setStudent(s);
    setResults([]);
    setLoadingStudent(true);
    setTodayRecord(null);
    try {
      const res = await api.get(`/students/${encodeURIComponent(s.studentId)}`);
      const { student: fresh, violationHistory } = res.data.data;
      setStudent(fresh);
      const rec = violationHistory.find((r) => r.dateKey === todayKey());
      setTodayRecord(rec || null);
      if (rec) {
        showAlert(
          'warning',
          'นักศึกษาคนนี้ถูกบันทึกไปแล้วในวันนี้',
          `${fresh.firstName} ${fresh.lastName} ถูกบันทึกแล้ว ${rec.violations.length} รายการ (หัก ${rec.totalPoints} คะแนน) ระบบอนุญาตให้บันทึกได้วันละ 1 ครั้งต่อคน`
        );
      }
    } catch (err) {
      showAlert('error', 'โหลดข้อมูลนักศึกษาไม่สำเร็จ', getErrorMessage(err));
    } finally {
      setLoadingStudent(false);
    }
  };

  const toggleViolation = (code) =>
    setSelected((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));

  const processImage = async (file) => {
    setProcessingImg(true);
    try {
      const processed = await compressImage(file);
      setImage(processed);
      setPreview(URL.createObjectURL(processed));
    } catch (err) {
      showAlert('error', 'เตรียมรูปไม่สำเร็จ', err.message || 'กรุณาลองเลือกรูปอื่น');
    } finally {
      setProcessingImg(false);
    }
  };

  const onPickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // เลือกไฟล์เดิมซ้ำได้
    if (file) await processImage(file);
  };

  const openCamera = async () => {
    const requestId = cameraRequestRef.current + 1;
    cameraRequestRef.current = requestId;
    setCameraError('');
    setCameraOpen(true);
    setCameraLoading(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        window.isSecureContext
          ? 'เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องสด สามารถใช้ปุ่ม “เปิดกล้องของอุปกรณ์” แทนได้'
          : 'การเปิดกล้องสดต้องใช้ HTTPS หรือ localhost สามารถใช้ปุ่ม “เปิดกล้องของอุปกรณ์” แทนได้'
      );
      setCameraLoading(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
      });
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      setCameraStream(stream);
    } catch (err) {
      if (requestId !== cameraRequestRef.current) return;
      const messages = {
        NotAllowedError: 'ไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาเปิดสิทธิ์กล้องให้เว็บไซต์ หรือใช้กล้องของอุปกรณ์แทน',
        NotFoundError: 'ไม่พบกล้องในอุปกรณ์นี้ สามารถเลือกรูปจากแกลเลอรีแทนได้',
        NotReadableError: 'กล้องกำลังถูกใช้งานโดยแอปอื่น กรุณาปิดแอปนั้นแล้วลองอีกครั้ง',
      };
      setCameraError(
        messages[err.name] ||
          (window.isSecureContext
            ? 'เปิดกล้องไม่สำเร็จ กรุณาตรวจสอบสิทธิ์กล้องหรือใช้กล้องของอุปกรณ์แทน'
            : 'การเปิดกล้องสดต้องใช้ HTTPS หรือ localhost กรุณาใช้กล้องของอุปกรณ์แทน')
      );
    } finally {
      if (requestId === cameraRequestRef.current) setCameraLoading(false);
    }
  };

  const closeCamera = () => {
    cameraRequestRef.current += 1;
    cameraStream?.getTracks().forEach((track) => track.stop());
    setCameraStream(null);
    setCameraOpen(false);
    setCameraLoading(false);
  };

  const takePhoto = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('กล้องยังไม่พร้อม กรุณารอสักครู่แล้วลองใหม่');
      return;
    }
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('เตรียมรูปจากกล้องไม่สำเร็จ กรุณาลองใหม่');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    try {
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error('สร้างไฟล์รูปไม่สำเร็จ กรุณาลองอีกครั้ง'))),
          'image/jpeg',
          0.88
        );
      });
      await processImage(new File([blob], `evidence-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      closeCamera();
    } catch (err) {
      setCameraError(err.message || 'บันทึกรูปจากกล้องไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  };

  const openDeviceCamera = () => {
    closeCamera();
    cameraRef.current?.click();
  };

  const removeImage = () => {
    setImage(null);
    setPreview(null);
  };

  const canSubmit = student && !todayRecord && selected.length > 0 && !submitting && !loadingStudent;

  const onSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setAlert(null);
    try {
      const violations = VIOLATION_TYPES.filter((v) => selected.includes(v.code));
      const fd = new FormData();
      fd.append('studentId', student.studentId);
      fd.append('violations', JSON.stringify(violations));
      if (note.trim()) fd.append('note', note.trim());
      if (image) fd.append('evidenceImage', image);

      const res = await api.post('/violations', fd); // axios ใส่ multipart boundary ให้อัตโนมัติ
      const { student: s } = res.data;
      showAlert(
        'success',
        'บันทึกสำเร็จ',
        `${s.fullName} (${s.studentId}) ถูกหัก ${res.data.data.totalPoints} คะแนน • คะแนนที่ถูกหักสะสม ${s.totalDeductedPoints} คะแนน`
      );
      clearStudent();
    } catch (err) {
      if (err.response?.status === 409) {
        setTodayRecord({ totalPoints: 0, violations: [] });
        showAlert('warning', 'นักศึกษาคนนี้ถูกบันทึกไปแล้วในวันนี้', getErrorMessage(err));
      } else {
        showAlert('error', 'บันทึกไม่สำเร็จ', getErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-4">
      <PageHeader
        title="บันทึกความผิด"
        description="ค้นหานักศึกษา เลือกรายการที่พบ แล้วบันทึกข้อมูล"
        icon={Camera}
        eyebrow="บันทึกประจำวัน"
      />

      {alert && (
        <AlertBox type={alert.type} title={alert.title} onClose={() => setAlert(null)}>
          {alert.message}
        </AlertBox>
      )}

      {/* 1) ค้นหา / การ์ดนักศึกษา */}
      {!student ? (
        <section className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              className="input py-4 pl-12 pr-12 text-lg"
              placeholder="พิมพ์รหัสนักศึกษา หรือชื่อ"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length) {
                  e.preventDefault();
                  pickStudent(results[0]);
                } else if (e.key === 'Escape' && query) {
                  setQuery('');
                  setResults([]);
                  setSearched(false);
                }
              }}
              autoFocus
              autoComplete="off"
              inputMode="search"
            />
            {searching && (
              <Loader2 className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-blue-600" />
            )}
          </div>

          {results.length > 0 && (
            <ul className="card divide-y divide-slate-100 overflow-hidden">
              {results.map((s) => (
                <li key={s._id}>
                  <button
                    onClick={() => pickStudent(s)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-blue-50 active:bg-blue-100"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">
                        {s.prefix}
                        {s.firstName} {s.lastName}
                      </p>
                      <p className="text-sm text-slate-500">
                        {s.studentId} • {s.room}
                      </p>
                    </div>
                    <span className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                      {s.totalDeductedPoints} คะแนน
                    </span>
                    <ChevronRight className="h-5 w-5 text-slate-300" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {searched && !searching && results.length === 0 && (
            <p className="card p-6 text-center text-slate-500">ไม่พบนักศึกษาที่ตรงกับ “{query.trim()}”</p>
          )}
        </section>
      ) : (
        <StudentCard student={student} onClear={clearStudent} />
      )}

      {student && loadingStudent && (
        <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> กำลังตรวจสอบประวัติวันนี้...
        </p>
      )}

      {/* 2) ฟอร์มบันทึก */}
      {student && !todayRecord && !loadingStudent && (
        <>
          <section className="space-y-3">
            <h2 className="font-bold text-slate-800">รายการความผิด (เลือกได้หลายข้อ)</h2>
            <div className="space-y-2.5">
              {VIOLATION_TYPES.map((v) => {
                const on = selected.includes(v.code);
                return (
                  <button
                    key={v.code}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleViolation(v.code)}
                    className={`flex min-h-[68px] w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.99] ${
                      on ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 ${
                        on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {on && <Check className="h-5 w-5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-blue-700">{v.code}</span>
                      <span className="block font-medium leading-snug text-slate-800">{v.title}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-bold ${
                        on ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      -{v.points}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-bold text-slate-800">
              รูปหลักฐาน <span className="text-sm font-normal text-slate-400">(ไม่บังคับ)</span>
            </h2>

            <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onPickImage} hidden />
            <input ref={galleryRef} type="file" accept="image/*" onChange={onPickImage} hidden />

            {preview ? (
              <div className="card overflow-hidden">
                <img src={preview} alt="ตัวอย่างรูปหลักฐาน" className="max-h-80 w-full bg-slate-100 object-contain" />
                <div className="flex items-center justify-between gap-2 p-3">
                  <span className="truncate text-sm text-slate-500">{(image.size / 1024).toFixed(0)} KB</span>
                  <button onClick={removeImage} className="btn-outline !border-red-200 !text-red-600 hover:!bg-red-50">
                    <Trash2 className="h-4 w-4" /> ลบรูป
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={openCamera}
                  disabled={processingImg || cameraLoading}
                  className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 font-medium text-blue-700 active:bg-blue-100"
                >
                  {processingImg || cameraLoading ? <Loader2 className="h-7 w-7 animate-spin" /> : <Camera className="h-7 w-7" />}
                  ถ่ายรูป
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  disabled={processingImg}
                  className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white font-medium text-slate-600 active:bg-slate-100"
                >
                  <ImagePlus className="h-7 w-7" />
                  เลือกจากแกลเลอรี
                </button>
              </div>
            )}
          </section>

          <section className="space-y-2">
            <label htmlFor="note" className="font-bold text-slate-800">
              หมายเหตุ <span className="text-sm font-normal text-slate-400">(ไม่บังคับ)</span>
            </label>
            <textarea
              id="note"
              rows={3}
              className="input resize-none"
              placeholder="เช่น ผมสีน้ำตาลอ่อน, ไม่สวมเข็มขัด..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
            />
          </section>

          {/* แถบบันทึกติดด้านล่าง */}
          <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="min-w-[88px]">
                <p className="text-xs text-slate-500">หักรวม</p>
                <p className="text-2xl font-extrabold leading-none text-blue-800">
                  {totalPoints} <span className="text-sm font-semibold">คะแนน</span>
                </p>
              </div>
              <button onClick={onSubmit} disabled={!canSubmit} className="btn-primary flex-1 !py-3.5 text-base">
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                {submitting ? 'กำลังบันทึก...' : selected.length ? 'บันทึกความผิด' : 'เลือกรายการความผิด'}
              </button>
            </div>
          </div>
        </>
      )}

      {student && todayRecord && !loadingStudent && (
        <button onClick={clearStudent} className="btn-primary w-full">
          <X className="h-5 w-5" /> ค้นหานักศึกษาคนอื่น
        </button>
      )}

      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-title"
          onClick={closeCamera}
        >
          <section className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
              <div>
                <h2 id="camera-title" className="font-bold text-slate-900">ถ่ายรูปหลักฐาน</h2>
                <p className="text-xs text-slate-500">หันกล้องหลังเข้าหาหลักฐาน แล้วกดถ่ายรูป</p>
              </div>
              <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={closeCamera} aria-label="ปิดกล้อง">
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="relative flex aspect-[4/3] items-center justify-center bg-black">
              {cameraStream && <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-contain" />}
              {cameraLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black text-white">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm">กำลังเปิดกล้อง...</p>
                </div>
              )}
              {cameraError && !cameraLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 px-6 text-center text-white">
                  <Camera className="h-9 w-9 text-blue-300" />
                  <p className="max-w-md text-sm leading-relaxed">{cameraError}</p>
                  <button type="button" className="btn-primary !min-h-10 !py-2" onClick={openDeviceCamera}>
                    <Camera className="h-4 w-4" /> เปิดกล้องของอุปกรณ์
                  </button>
                </div>
              )}
            </div>

            <footer className="flex flex-wrap justify-end gap-2 p-4">
              <button type="button" className="btn-outline" onClick={openDeviceCamera}>
                <ImagePlus className="h-4 w-4" /> กล้อง/รูปจากอุปกรณ์
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={takePhoto}
                disabled={!cameraStream || cameraLoading || processingImg}
              >
                {processingImg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {processingImg ? 'กำลังเตรียมรูป...' : 'ถ่ายรูป'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
