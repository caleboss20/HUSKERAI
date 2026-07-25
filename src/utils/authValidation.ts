export type FieldError = string | null;

export function validateFullName(value: string): FieldError {
  const name = value.trim();
  if (!name) return 'Full name is required';
  if (name.length < 2) return 'Name must be at least 2 characters';
  if (!/^[a-zA-Z][a-zA-Z\s'.-]*$/.test(name)) {
    return 'Enter a valid name';
  }
  return null;
}

export function validateEmail(value: string): FieldError {
  const email = value.trim();
  if (!email) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid email address';
  }
  return null;
}

export function validatePassword(value: string, { min = 6 } = {}): FieldError {
  if (!value) return 'Password is required';
  if (value.length < min) return `Password must be at least ${min} characters`;
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Use letters and at least one number';
  }
  return null;
}

export function isLoginValid(fullName: string, password: string) {
  return !validateFullName(fullName) && !validatePassword(password, { min: 6 });
}

export function isRegisterValid(
  fullName: string,
  email: string,
  password: string,
) {
  return (
    !validateFullName(fullName) &&
    !validateEmail(email) &&
    !validatePassword(password, { min: 8 })
  );
}

/** Ghana mobile: 0XXXXXXXXX or +233XXXXXXXXX / 233XXXXXXXXX */
export function normalizeGhanaPhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, '').trim();
  if (digits.startsWith('+233')) return `0${digits.slice(4)}`;
  if (digits.startsWith('233') && digits.length >= 12) return `0${digits.slice(3)}`;
  return digits;
}

export function validateGhanaPhone(value: string): FieldError {
  const raw = value.trim();
  if (!raw) return 'Phone number is required';
  const normalized = normalizeGhanaPhone(raw);
  if (!/^0\d{9}$/.test(normalized)) {
    return 'Use a valid Ghana number (e.g. 0244123456)';
  }
  if (!/^0(2|5)\d{8}$/.test(normalized)) {
    return 'Number should start with 02 or 05';
  }
  return null;
}

export function validateOptionalWhatsApp(value: string): FieldError {
  if (!value.trim()) return null;
  return validateGhanaPhone(value);
}

/** Ghana Card PIN format: GHA-XXXXXXXXX-X */
export function validateGhanaCardNumber(value: string): FieldError {
  const pin = value.trim().toUpperCase().replace(/\s+/g, '');
  if (!pin) return 'Ghana Card number is required';
  if (!/^GHA-\d{9}-\d$/.test(pin)) {
    return 'Format: GHA-123456789-0';
  }
  return null;
}

export function validateRequiredText(
  value: string,
  label: string,
  { min = 2 }: { min?: number } = {},
): FieldError {
  const text = value.trim();
  if (!text) return `${label} is required`;
  if (text.length < min) return `${label} looks too short`;
  return null;
}

export function validateRegion(value: string): FieldError {
  if (!value.trim()) return 'Select your region';
  return null;
}

export function validateGhanaCardUpload(uri: string | null): FieldError {
  if (!uri) return 'Upload a clear photo of your Ghana Card';
  return null;
}

export function validatePositiveNumber(
  value: string,
  label: string,
  { optional = false }: { optional?: boolean } = {},
): FieldError {
  const text = value.trim();
  if (!text) return optional ? null : `${label} is required`;
  const num = Number(text.replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return `Enter a valid ${label.toLowerCase()}`;
  return null;
}
