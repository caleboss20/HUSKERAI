import { Linking } from 'react-native';

export function openPhone(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return;
  void Linking.openURL(`tel:${cleaned}`);
}

export function openWhatsApp(phone: string, prefill?: string) {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return;
  const intl = digits.startsWith('0') ? `233${digits.slice(1)}` : digits;
  const base = `https://wa.me/${intl}`;
  const url = prefill?.trim()
    ? `${base}?text=${encodeURIComponent(prefill.trim())}`
    : base;
  void Linking.openURL(url);
}
