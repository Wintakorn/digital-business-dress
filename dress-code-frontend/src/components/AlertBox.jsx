import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const STYLES = {
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: CheckCircle2, color: 'text-emerald-600' },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-900', icon: AlertTriangle, color: 'text-amber-600' },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: XCircle, color: 'text-red-600' },
  info: { box: 'border-blue-200 bg-blue-50 text-blue-900', icon: Info, color: 'text-blue-600' },
};

export default function AlertBox({ type = 'info', title, children, onClose }) {
  const s = STYLES[type];
  const Icon = s.icon;
  return (
    <div role="alert" className={`flex gap-3 rounded-2xl border p-4 ${s.box}`}>
      <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${s.color}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className="text-sm leading-relaxed">{children}</div>}
      </div>
      {onClose && (
        <button onClick={onClose} className="h-fit rounded-lg p-1 opacity-60 hover:opacity-100" aria-label="ปิด">
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
