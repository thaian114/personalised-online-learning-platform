// Password recovery without an email provider:
// 1. the user asks for help  → admins get a notification
// 2. an admin issues a code  → shown to the admin once, passed on to the user in person or by chat
// 3. the user enters email + code + new password
// The code is never returned to the person asking, otherwise knowing an email would be enough
// to take over the account.
import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';
import { notifyUsers } from '../../lib/audit.js';
import { hashPassword, verifyPassword } from './users.service.js';
import { isValidEmail, validateResetPayload } from './users.validation.js';

const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
// No 0/O, 1/I/L: the code is read and typed by people. 8 characters of 31 ≈ 39 bits.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

const normalizeEmail = (email) => email.trim().toLowerCase();
const normalizeCode = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

function newCode() {
  const chars = Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]);
  return chars.slice(0, 4).join('') + '-' + chars.slice(4).join('');
}

/** POST /api/auth/forgot-password. Callers must answer the same whether or not the email exists. */
export async function requestPasswordReset(data) {
  if (!isValidEmail(data?.email)) throw httpError(400, 'Vui lòng nhập địa chỉ email hợp lệ.');
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(data.email) } });
  if (!user) return;

  const to = `/admin/users?q=${encodeURIComponent(user.email)}`;
  // One unread request per account, so this public endpoint cannot flood the admins.
  const admins = await prisma.user.findMany({
    where: { role: 'admin', active: true, notifications: { none: { to, read: false } } },
    select: { id: true },
  });
  await notifyUsers(
    admins.map((admin) => admin.id),
    {
      title: 'Yêu cầu đặt lại mật khẩu',
      body: `${user.name} (${user.email}) quên mật khẩu. Hãy xác minh người yêu cầu trước khi cấp mã.`,
      to,
    },
  );
}

/** POST /api/admin/users/:id/reset-code. The plain code exists only in this return value. */
export async function issueResetCode(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw httpError(404, 'Không tìm thấy tài khoản người dùng.');

  const code = newCode();
  const record = {
    codeHash: hashPassword(normalizeCode(code)),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
    attempts: 0,
  };
  await prisma.passwordReset.upsert({
    where: { userId },
    update: record,
    create: { userId, ...record },
  });
  return { code, expiresAt: record.expiresAt, email: user.email };
}

/** POST /api/auth/reset-password */
export async function resetPassword(data) {
  const validation = validateResetPayload(data);
  if (!validation.isValid) throw httpError(400, validation.errors.join(' '));
  const invalid = () => httpError(400, 'Mã không đúng hoặc đã hết hạn. Hãy yêu cầu mã mới.');

  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(data.email) } });
  if (!user) throw invalid();

  // Count the attempt before checking it, so parallel guesses cannot exceed the limit.
  const counted = await prisma.passwordReset.updateMany({
    where: { userId: user.id, expiresAt: { gt: new Date() }, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count) throw invalid();

  const record = await prisma.passwordReset.findUnique({ where: { userId: user.id } });
  if (!record || !verifyPassword(normalizeCode(data.code), record.codeHash)) throw invalid();

  const password = hashPassword(data.password);
  await prisma.$transaction(async (tx) => {
    // Deleting this exact code is what claims it: a second parallel request deletes nothing.
    const claimed = await tx.passwordReset.deleteMany({
      where: { userId: user.id, codeHash: record.codeHash },
    });
    if (!claimed.count) throw invalid();
    await tx.user.update({
      where: { id: user.id },
      data: { password, passwordChangedAt: new Date() },
    });
  });
}
