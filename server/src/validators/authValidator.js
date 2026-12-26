import { AppError } from '../utils/errors.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export function validateRegisterInput(body) {
  const { name, email, password } = body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new AppError('Name must be at least 2 characters', 400, 'VALIDATION_ERROR');
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError('Valid email address is required', 400, 'VALIDATION_ERROR');
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters', 400, 'VALIDATION_ERROR');
  }

  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  };
}

export function validateLoginInput(body) {
  const { email, password } = body || {};

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError('Valid email address is required', 400, 'VALIDATION_ERROR');
  }
  if (!password || typeof password !== 'string') {
    throw new AppError('Password is required', 400, 'VALIDATION_ERROR');
  }

  return {
    email: email.trim().toLowerCase(),
    password,
  };
}
