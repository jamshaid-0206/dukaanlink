import crypto from 'crypto';

export const generateSecureToken = (bytes = 32): string => {
  return crypto.randomBytes(bytes).toString('hex');
};

export const generateNumericCode = (digits = 6): string => {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits - 1;
  return String(crypto.randomInt(min, max + 1));
};

export const sha256 = (value: string): string => {
  return crypto.createHash('sha256').update(value).digest('hex');
};
