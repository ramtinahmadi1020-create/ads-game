import { Link } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';

export default function Terms() {
  return (
    <div className="min-h-screen px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <Link to="/" className="btn-ghost mb-6">
          <Unicons.UilArrowRight size={18} /> بازگشت
        </Link>

        <div className="card">
          <h1 className="text-2xl font-bold">قوانین و شرایط برداشت</h1>
          <p className="mt-3 text-slate-300 leading-relaxed">
            این صفحه در حال حاضر یک نسخه نمایشی است. در ادامه موارد کلیدی آورده شده است:
          </p>

          <ul className="mt-5 space-y-3 text-slate-300 list-disc pr-5">
            <li>پاداش تماشای هر ویدیو تبلیغاتی ۵۰ تومان است و تنها پس از تماشای کامل ویدیو اعمال می‌شود.</li>
            <li>حداقل مبلغ قابل برداشت ۵۰٬۰۰۰ تومان است.</li>
            <li>درخواست برداشت پس از ثبت، در وضعیت «در انتظار» قرار می‌گیرد و پس از تأیید مدیریت تأیید یا رد می‌شود.</li>
            <li>در صورت رد درخواست، مبلغ کسرشده به کیف پول شما بازگردانده می‌شود.</li>
            <li>شماره کارت باید ۱۶ رقم و متعلق به شما باشد.</li>
            <li>اعمال سرویس‌های ضدتقلب سمت سرور شامل محدودیت زمانی و سقف روزانه برای دریافت پاداش است.</li>
          </ul>

          <div className="mt-6 text-xs text-slate-500">
            با استفاده از سرویس، این قوانین را پذیرفته‌اید. (نسخه نمایشی — برای متن کامل حقوقی جایگزین کنید.)
          </div>
        </div>
      </div>
    </div>
  );
}
