import type {
  LoginEvent,
  LoginEventType,
  SafeUser,
  UserAccount,
  UserRole,
} from '../types';
import {
  addLoginEvent,
  getAllUsers,
  getUserByEmail,
  getUserById,
  saveUser,
} from './database';

export const MIN_PASSWORD_LENGTH = 8;
const SESSION_KEY = 'datapilot_session_user_v1';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function toSafeUser(user: UserAccount): SafeUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    loginCount: user.loginCount,
  };
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return 'Please enter your email address.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address (e.g., name@gmail.com).';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Please enter a password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  return null;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}:datapilot`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function simplifyUserAgent(): string {
  const ua = navigator.userAgent || 'Unknown browser';
  if (/Edg\//.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//.test(ua)) return 'Google Chrome';
  if (/Firefox\//.test(ua)) return 'Mozilla Firefox';
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'Apple Safari';
  return ua.slice(0, 60);
}

function buildLoginEvent(
  eventType: LoginEventType,
  email: string,
  role: UserRole | 'unknown',
  userId: string | null,
  note?: string
): LoginEvent {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userId,
    email: email.trim().toLowerCase(),
    role,
    eventType,
    timestamp: new Date().toISOString(),
    userAgent: simplifyUserAgent(),
    note,
  };
}

function persistSession(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(SESSION_KEY, userId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export async function restoreSession(): Promise<SafeUser | null> {
  try {
    const userId = localStorage.getItem(SESSION_KEY);
    if (!userId) return null;
    const user = await getUserById(userId);
    return user ? toSafeUser(user) : null;
  } catch {
    return null;
  }
}

export async function hasAdminAccount(): Promise<boolean> {
  const users = await getAllUsers();
  return users.some((u) => u.role === 'admin');
}

export async function getAdminEmailIfExists(): Promise<string | null> {
  const users = await getAllUsers();
  return users.find((u) => u.role === 'admin')?.email ?? null;
}

export async function setupAdminAccount(
  email: string,
  password: string,
  displayName?: string
): Promise<SafeUser> {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const passErr = validatePassword(password);
  if (passErr) throw new Error(passErr);

  const alreadyHasAdmin = await hasAdminAccount();
  if (alreadyHasAdmin) {
    throw new Error('An Admin account is already configured for this browser workspace.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('This email is already registered as a regular user. Use a different email for Admin.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();

  const adminUser: UserAccount = {
    id: `usr_admin_${Date.now()}`,
    email: normalizedEmail,
    displayName: displayName?.trim() || 'Administrator',
    role: 'admin',
    passwordHash,
    salt,
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
  };

  await saveUser(adminUser);
  await addLoginEvent(
    buildLoginEvent('admin_setup', normalizedEmail, 'admin', adminUser.id, 'Initial Admin account created')
  );
  persistSession(adminUser.id);
  return toSafeUser(adminUser);
}

export async function registerUser(
  email: string,
  password: string,
  displayName?: string
): Promise<SafeUser> {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const passErr = validatePassword(password);
  if (passErr) throw new Error(passErr);

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('An account with this email already exists. Please sign in instead.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();

  const newUser: UserAccount = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    email: normalizedEmail,
    displayName: displayName?.trim() || normalizedEmail.split('@')[0],
    role: 'user',
    passwordHash,
    salt,
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
  };

  await saveUser(newUser);
  await addLoginEvent(buildLoginEvent('signup', normalizedEmail, 'user', newUser.id, 'New user registered'));
  persistSession(newUser.id);
  return toSafeUser(newUser);
}

export async function loginUser(email: string, password: string): Promise<SafeUser> {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const passErr = validatePassword(password);
  if (passErr) throw new Error(passErr);

  const normalizedEmail = email.trim().toLowerCase();
  const user = await getUserByEmail(normalizedEmail);

  if (!user) {
    await addLoginEvent(
      buildLoginEvent('login_failed', normalizedEmail, 'unknown', null, 'Account not found')
    );
    throw new Error('Invalid email or password.');
  }

  const candidateHash = await hashPassword(password, user.salt);
  if (candidateHash !== user.passwordHash) {
    await addLoginEvent(
      buildLoginEvent('login_failed', normalizedEmail, user.role, user.id, 'Incorrect password')
    );
    throw new Error('Invalid email or password.');
  }

  const updated: UserAccount = {
    ...user,
    lastLoginAt: new Date().toISOString(),
    loginCount: user.loginCount + 1,
  };
  await saveUser(updated);
  await addLoginEvent(
    buildLoginEvent('login_success', normalizedEmail, user.role, user.id, 'Signed in successfully')
  );
  persistSession(updated.id);
  return toSafeUser(updated);
}

export async function logoutUser(user: SafeUser): Promise<void> {
  await addLoginEvent(
    buildLoginEvent('logout', user.email, user.role, user.id, 'Signed out')
  );
  persistSession(null);
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const passErr = validatePassword(newPassword);
  if (passErr) throw new Error(passErr);

  const user = await getUserById(userId);
  if (!user) throw new Error('Account not found.');

  const currentHash = await hashPassword(currentPassword, user.salt);
  if (currentHash !== user.passwordHash) {
    throw new Error('Current password is incorrect.');
  }

  const nextSalt = generateSalt();
  const nextHash = await hashPassword(newPassword, nextSalt);
  await saveUser({ ...user, salt: nextSalt, passwordHash: nextHash });
}
