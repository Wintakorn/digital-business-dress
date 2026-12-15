import { Construction } from 'lucide-react';

export default function ComingSoon({ title }) {
  return (
    <div className="card mt-6 p-10 text-center">
      <Construction className="mx-auto h-12 w-12 text-blue-300" />
      <h1 className="mt-3 text-xl font-bold text-slate-800">{title}</h1>
      <p className="mt-1 text-slate-500">หน้านี้อยู่ระหว่างการพัฒนา</p>
    </div>
  );
}
