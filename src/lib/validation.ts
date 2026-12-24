export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const PHONE_RE = /^9\d{8}$/;

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, '').replace(/^244/, '').slice(0, 9);
}

export function validatePhone(value: string): ValidationResult {
  const digits = normalizePhone(value);
  if (!digits) return { valid: false, error: 'Informe o número de telefone.' };
  if (!PHONE_RE.test(digits)) {
    return {
      valid: false,
      error: 'Número inválido. Use 9 dígitos, começando por 9 (ex.: 922343453).',
    };
  }
  return { valid: true };
}

export function validateFullName(value: string): ValidationResult {
  const clean = value.trim();
  if (clean.length < 3) {
    return { valid: false, error: 'Informe o nome completo (mínimo 3 caracteres).' };
  }
  if (clean.length > 120) {
    return { valid: false, error: 'O nome é demasiado longo.' };
  }
  if (!/^[\p{L}][\p{L}\s'.-]*$/u.test(clean)) {
    return { valid: false, error: 'O nome contém caracteres inválidos.' };
  }
  return { valid: true };
}

export function validatePassword(value: string): ValidationResult {
  if (value.length < 8) {
    return { valid: false, error: 'A palavra-passe deve ter pelo menos 8 caracteres.' };
  }
  if (!/[A-Za-zÀ-ÿ]/.test(value) || !/\d/.test(value)) {
    return {
      valid: false,
      error: 'Combine pelo menos uma letra e um número na palavra-passe.',
    };
  }
  return { valid: true };
}

export function validatePasswordsMatch(a: string, b: string): ValidationResult {
  if (a !== b) return { valid: false, error: 'As palavras-passe não coincidem.' };
  return { valid: true };
}

export function validateAmount(
  value: number,
  min: number,
  options?: { max?: number; label?: string },
): ValidationResult {
  if (!Number.isFinite(value)) {
    return { valid: false, error: 'Informe um valor válido.' };
  }
  if (!Number.isInteger(value)) {
    return { valid: false, error: 'O valor deve ser em Kwanza inteiro.' };
  }
  if (value < min) {
    return {
      valid: false,
      error: `O valor mínimo é ${min.toLocaleString('pt-PT')} Kz.`,
    };
  }
  if (options?.max !== undefined && value > options.max) {
    return {
      valid: false,
      error: `O valor máximo é ${options.max.toLocaleString('pt-PT')} Kz.`,
    };
  }
  return { valid: true };
}

export function validateReferralCode(value: string): ValidationResult {
  const clean = value.trim().toUpperCase();
  if (!clean) return { valid: true };
  if (!/^[A-Z0-9]{4,12}$/.test(clean)) {
    return { valid: false, error: 'Código de referência inválido.' };
  }
  return { valid: true };
}

export function validateDestination(
  method: string,
  value: string,
): ValidationResult {
  const clean = value.trim();
  if (clean.length < 5) {
    return { valid: false, error: 'Informe os dados de recebimento.' };
  }
  if (method === 'iban') {
    if (clean.replace(/\s/g, '').length < 15) {
      return { valid: false, error: 'IBAN inválido.' };
    }
    return { valid: true };
  }
  return validatePhone(clean);
}

export function passwordStrength(value: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  const labels = ['Muito fraca', 'Fraca', 'Razoável', 'Forte', 'Excelente'];
  return { score: score as 0 | 1 | 2 | 3 | 4, label: labels[score] };
}
