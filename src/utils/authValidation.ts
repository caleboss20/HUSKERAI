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
