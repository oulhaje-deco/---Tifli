import { VaccineEntry } from '../types/tifli';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateOffsetISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isoToLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTimeHM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const d = dateStr.length === 10 ? new Date(`${dateStr}T12:00:00`) : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const months = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر',
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function isSameDay(isoOrDate: string, targetDateYYYYMMDD: string): boolean {
  if (!isoOrDate) return false;
  if (isoOrDate.length === 10) return isoOrDate === targetDateYYYYMMDD;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return false;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === targetDateYYYYMMDD;
}

export function calculateAgeParts(birthDateStr: string, refDate?: Date | string): {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalDays: number;
  label: string;
} {
  if (!birthDateStr) {
    return { years: 0, months: 0, days: 0, totalMonths: 0, totalDays: 0, label: 'غير محدد' };
  }
  const birth = new Date(`${birthDateStr}T00:00:00`);
  const ref = refDate
    ? typeof refDate === 'string'
      ? new Date(refDate.length === 10 ? `${refDate}T12:00:00` : refDate)
      : refDate
    : new Date();

  if (Number.isNaN(birth.getTime()) || ref < birth) {
    return { years: 0, months: 0, days: 0, totalMonths: 0, totalDays: 0, label: 'مولود جديد' };
  }

  let years = ref.getFullYear() - birth.getFullYear();
  let months = ref.getMonth() - birth.getMonth();
  let days = ref.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(ref.getFullYear(), ref.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.floor((ref.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
  const totalMonths = Number((totalDays / 30.4375).toFixed(1));

  const parts: string[] = [];
  if (years > 0) {
    parts.push(years === 1 ? 'عام واحد' : years === 2 ? 'عامين' : `${years} سنين`);
  }
  if (months > 0) {
    parts.push(months === 1 ? 'شهر' : months === 2 ? 'شهرين' : `${months} شهور`);
  }
  if (days > 0 || parts.length === 0) {
    parts.push(days === 1 ? 'يوم' : days === 2 ? 'يومين' : days <= 10 ? `${days} أيام` : `${days} يوم`);
  }

  return {
    years,
    months,
    days,
    totalMonths,
    totalDays,
    label: parts.join(' و '),
  };
}

export function getVaccineExpectedDate(birthDateStr: string, v: VaccineEntry): string {
  const birth = new Date(`${birthDateStr}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return todayISO();
  const target = new Date(birth);
  if (typeof v.ageWeeks === 'number') {
    target.setDate(target.getDate() + v.ageWeeks * 7);
  } else if (typeof v.ageMonths === 'number') {
    target.setMonth(target.getMonth() + v.ageMonths);
  }
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(dateStr: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDaysRemainingDarija(days: number): string {
  if (days === 0) return 'اليوم';
  if (days === 1) return 'غدا';
  if (days === 2) return 'بعد يومين';
  if (days > 2 && days <= 10) return `باقي ${days} أيام`;
  if (days > 10) return `باقي ${days} يوم`;
  const abs = Math.abs(days);
  if (abs === 1) return 'فات البارح';
  if (abs === 2) return 'فات بيومين';
  if (abs <= 10) return `فات بـ ${abs} أيام`;
  return `فات بـ ${abs} يوم`;
}

export function hoursSince(iso: string): number {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, (Date.now() - t) / (1000 * 60 * 60));
}

export function formatDurationDarija(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} د`;
  if (m === 0) return `${h} س`;
  return `${h} س ${m} د`;
}

export function formatTimeAgoDarija(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'دابا';
  if (diffMin < 60) return `قبل ${diffMin} دقيقة`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  if (h < 24) {
    return m > 0 ? `قبل ${h} س و ${m} د` : `قبل ${h} ساعات`;
  }
  const d = Math.floor(h / 24);
  return d === 1 ? 'البارح' : `قبل ${d} أيام`;
}

export function fileToCompressedDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
