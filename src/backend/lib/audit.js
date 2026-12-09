// Server-side audit trail and notification helpers.
// Actor and timestamp always come from the authenticated request, never from the client body.
import prisma from '../db/prisma.js';

export async function writeAudit(user, action, target) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: user?.id || null,
        actor: user?.name || user?.email || user?.id || 'system',
        action: String(action).slice(0, 200),
        target: String(target).slice(0, 200),
      },
    });
  } catch (error) {
    // Auditing must never break the main action; log for operators instead.
    console.error('[audit] failed to write log:', error.message);
  }
}

export async function notifyUsers(userIds, { title, body, to = '/dashboard' }) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, title, body, to })),
  });
}

export async function notifyEnrolledStudents(courseId, message) {
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    select: { userId: true },
  });
  await notifyUsers(
    enrollments.map((e) => e.userId),
    message,
  );
}
