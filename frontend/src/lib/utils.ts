import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateIt(iso: string): string {
  // Accepts yyyy-mm-dd or dd-mm-yyyy
  let d: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) d = new Date(iso);
  else {
    const m = iso.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!m) return iso;
    d = new Date(`${m[3]}-${m[2]}-${m[1]}`);
  }
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function daysSince(iso: string): number {
  let d: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) d = new Date(iso);
  else {
    const m = iso.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!m) return -1;
    d = new Date(`${m[3]}-${m[2]}-${m[1]}`);
  }
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / 86400000);
}
