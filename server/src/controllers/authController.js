import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { validateLoginInput, validateRegisterInput } from '../validators/authValidator.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = validateRegisterInput(req.body);

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  const token = signToken(user);

  return sendSuccess(
    res,
    {
      token,
      user: user.toJSON(),
    },
    201
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = validateLoginInput(req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isValid = await user.comparePassword(password);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  return sendSuccess(res, {
    token,
    user: user.toJSON(),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user.toJSON() });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new AppError('Name must be at least 2 characters', 400, 'VALIDATION_ERROR');
  }

  req.user.name = name.trim();
  await req.user.save();

  return sendSuccess(res, { user: req.user.toJSON() });
});
