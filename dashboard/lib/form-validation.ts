const CONTROL_CHAR_RE = /[\p{Cc}\p{Cf}]/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MFA_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;
const BOT_TOKEN_RE = /^[0-9]+:[A-Za-z0-9_-]+$/;
const MODEL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function hasControlChars(value: string): boolean {
  return CONTROL_CHAR_RE.test(value);
}

export function validateEmail(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Enter an email address.";
  if (value.length > 254 || hasControlChars(value) || !EMAIL_RE.test(value)) {
    return "Enter a valid email address (max 254 characters).";
  }
  return null;
}

export function validateUsername(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Enter a username.";
  const length = Array.from(value).length;
  if (length > 128 || hasControlChars(value)) {
    return "Username must be 1 to 128 characters without control characters.";
  }
  return null;
}

export function validatePassword(
  raw: string,
  requireStrength = false,
): string | null {
  if (!raw) return "Enter a password.";
  if (raw.length > 1024) return "Password must be at most 1024 characters.";
  if (requireStrength && raw.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}

export function validatePasswordMatch(
  password: string,
  repeat: string,
): string | null {
  if (password !== repeat) return "Passwords do not match.";
  return null;
}

export function validateMfaCode(raw: string): string | null {
  const value = raw.trim();
  if (!MFA_CODE_RE.test(value)) {
    return "Enter a 4 to 32 character verification or backup code.";
  }
  return null;
}

export function validateTenantName(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Enter an organization name.";
  const length = Array.from(value).length;
  if (length > 128 || hasControlChars(value)) {
    return "Organization name must be 1 to 128 characters without control characters.";
  }
  return null;
}

export function validateBotRegistrationInput(
  name: string,
  token: string,
): string | null {
  const trimmedName = name.trim();
  if (
    !trimmedName ||
    Array.from(trimmedName).length > 128 ||
    hasControlChars(trimmedName) ||
    !token ||
    token.length > 256 ||
    !BOT_TOKEN_RE.test(token)
  ) {
    return "Enter a name and a valid bot token.";
  }
  return null;
}

export function validateModelIdentifier(raw: string): string | null {
  if (!MODEL_ID_RE.test(raw)) {
    return "Choose a valid model identifier of at most 128 characters.";
  }
  return null;
}
