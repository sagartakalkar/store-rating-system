export type UserRole = 'admin' | 'user' | 'store_owner';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'System Administrator',
  user: 'Normal User',
  store_owner: 'Store Owner',
};

export const VALIDATION_RULES = {
  NAME_MIN: 20,
  NAME_MAX: 60,
  ADDRESS_MAX: 400,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 16,
  EMAIL_MAX: 254,
  RATING_MIN: 1,
  RATING_MAX: 5,
} as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UPPERCASE_REGEX = /[A-Z]/;
const SPECIAL_CHAR_REGEX = /[^A-Za-z0-9]/;

export function validateName(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Name is required.';
  const trimmed = raw.trim();
  if (trimmed.length < VALIDATION_RULES.NAME_MIN) {
    return `Name must be at least ${VALIDATION_RULES.NAME_MIN} characters (currently ${trimmed.length}).`;
  }
  if (trimmed.length > VALIDATION_RULES.NAME_MAX) {
    return `Name must not exceed ${VALIDATION_RULES.NAME_MAX} characters.`;
  }
  return null;
}

export function validateEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Email is required.';
  const trimmed = raw.trim();
  if (!trimmed) return 'Email is required.';
  if (trimmed.length > VALIDATION_RULES.EMAIL_MAX) {
    return `Email must not exceed ${VALIDATION_RULES.EMAIL_MAX} characters.`;
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validateAddress(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Address is required.';
  const trimmed = raw.trim();
  if (!trimmed) return 'Address is required.';
  if (trimmed.length > VALIDATION_RULES.ADDRESS_MAX) {
    return `Address must not exceed ${VALIDATION_RULES.ADDRESS_MAX} characters.`;
  }
  return null;
}

export function getPasswordChecks(password: string) {
  return {
    lengthValid:
      password.length >= VALIDATION_RULES.PASSWORD_MIN &&
      password.length <= VALIDATION_RULES.PASSWORD_MAX,
    hasUppercase: UPPERCASE_REGEX.test(password),
    hasSpecialChar: SPECIAL_CHAR_REGEX.test(password),
  };
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Password is required.';
  if (
    raw.length < VALIDATION_RULES.PASSWORD_MIN ||
    raw.length > VALIDATION_RULES.PASSWORD_MAX
  ) {
    return `Password must be between ${VALIDATION_RULES.PASSWORD_MIN} and ${VALIDATION_RULES.PASSWORD_MAX} characters.`;
  }
  if (!UPPERCASE_REGEX.test(raw)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!SPECIAL_CHAR_REGEX.test(raw)) {
    return 'Password must include at least one special character.';
  }
  return null;
}

export function validateRating(raw: unknown): string | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) {
    return 'Rating must be a whole number between 1 and 5.';
  }
  if (raw < VALIDATION_RULES.RATING_MIN || raw > VALIDATION_RULES.RATING_MAX) {
    return 'Rating must be between 1 and 5.';
  }
  return null;
}

export function isValidRole(raw: unknown): raw is UserRole {
  return raw === 'admin' || raw === 'user' || raw === 'store_owner';
}
