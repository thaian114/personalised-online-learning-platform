// Seed script for Prisma database
// Imports default courses, lessons, questions, and assignments matching src/data.js

import prisma from './db/prisma.js';
import { allLessons, getLessonContent } from '../course-content.js';
import { hashPassword } from './modules/users/users.service.js';
import {
  goals,
  initialCourses,
  initialUsers,
  getLessons,
  quizQuestions,
  placementQuestions,
  placementLevel,
  assignmentFor,
  initialSubmissions,
  createInitialState,
} from '../data.js';

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Seed Users
  for (const user of initialUsers) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        active: user.active ?? true,
        goal: user.goal || goals[0],
        dailyMinutes: user.dailyMinutes || 20,
        // Re-hash on every seed so old plaintext/default passwords are migrated.
        password: hashPassword('Demo@123'),
      },
      create: {
        id: user.id,
        email: user.email,
        name: user.name,
        password: hashPassword('Demo@123'),
        role: user.role,
        level: 'A1',
        goal: user.goal || goals[0],
        dailyMinutes: user.dailyMinutes || 20,
        active: user.active ?? true,
      },
    });
  }
  console.log('✅ Seeded users successfully');

  // Find instructor user to link courses
  const instructor = await prisma.user.findFirst({ where: { role: 'instructor' } });

  // 2. Seed Courses (without prerequisite first to avoid foreign key error)
  for (const c of initialCourses) {
    await prisma.course.upsert({
      where: { id: c.id },
      update: {
        title: c.title,
        description: c.description,
        level: c.level,
        category: c.category,
        hours: c.hours,
        lessonsCount: c.lessons,
        teacher: c.teacher,
        status: c.status,
        outcomes: JSON.stringify(c.outcomes || []),
        reason: c.reason || null,
        art: c.art || 'Book',
        color: c.color || 'indigo',
        teacherId: instructor ? instructor.id : null,
      },
      create: {
        id: c.id,
        title: c.title,
        description: c.description,
        level: c.level,
        category: c.category,
        hours: c.hours,
        lessonsCount: c.lessons,
        teacher: c.teacher,
        status: c.status,
        outcomes: JSON.stringify(c.outcomes || []),
        reason: c.reason || null,
        art: c.art || 'Book',
        color: c.color || 'indigo',
        teacherId: instructor ? instructor.id : null,
      },
    });
  }

  // 3. Link Prerequisites
  for (const c of initialCourses) {
    if (c.prerequisite) {
      await prisma.course.update({
        where: { id: c.id },
        data: { prerequisiteId: c.prerequisite },
      });
    }
  }
  console.log('✅ Seeded courses and prerequisites successfully');

  // 4. Seed Lessons for each course
  for (const c of initialCourses) {
    const lessonsList = getLessons(c);

    for (const l of lessonsList) {
      const title = l.title || `Lesson ${l.id}: Key Concepts`;
      const minutes = l.minutes || 15;
      const content = getLessonContent(c.id, l.id);
      const body = content
        ? [
            content.en,
            ...content.objectives,
            content.body,
            ...content.examples,
            'Practice: ' + content.practice,
            'Worksheet: ' + content.worksheet,
          ].join('\n\n')
        : `Prototype lesson: ${title}. Full teaching material is scheduled after the interim milestone.`;
      const summary =
        content?.summary || `Prototype outline for ${title}; not yet a complete teaching unit.`;
      await prisma.lesson.upsert({
        where: {
          courseId_id: {
            courseId: c.id,
            id: l.id,
          },
        },
        update: {
          title,
          minutes,
          orderIndex: l.id,
          body,
          summary,
        },
        create: {
          id: l.id,
          courseId: c.id,
          title,
          minutes,
          orderIndex: l.id,
          body,
          summary,
        },
      });
    }
  }
  console.log('✅ Seeded lessons successfully');

  // 5. Seed Questions (Quiz & Placement) with natural IDs
  await prisma.question.deleteMany({});
  for (let i = 0; i < quizQuestions.length; i++) {
    const q = quizQuestions[i];
    await prisma.question.upsert({
      where: {
        type_id: {
          type: 'lesson_quiz',
          id: q.id,
        },
      },
      update: {
        prompt: q.prompt,
        options: JSON.stringify(q.options),
        answer: q.answer,
        explanation: q.explanation,
        orderIndex: i + 1,
      },
      create: {
        id: q.id,
        type: 'lesson_quiz',
        prompt: q.prompt,
        options: JSON.stringify(q.options),
        answer: q.answer,
        explanation: q.explanation,
        orderIndex: i + 1,
      },
    });
  }

  for (let i = 0; i < placementQuestions.length; i++) {
    const q = placementQuestions[i];
    await prisma.question.upsert({
      where: {
        type_id: {
          type: 'placement',
          id: q.id,
        },
      },
      update: {
        prompt: q.prompt,
        options: JSON.stringify(q.options),
        answer: q.answer,
        explanation: q.explanation,
        orderIndex: i + 1,
      },
      create: {
        id: q.id,
        type: 'placement',
        prompt: q.prompt,
        options: JSON.stringify(q.options),
        answer: q.answer,
        explanation: q.explanation,
        orderIndex: i + 1,
      },
    });
  }
  // Lesson-specific quizzes for every lesson (course-content.js + course-library.js).
  for (const [key, content] of Object.entries(allLessons)) {
    const [courseId, lessonNumber] = key.split(':');
    const lessonId = Number(lessonNumber);
    for (const [i, q] of (content.questions || []).entries()) {
      await prisma.question.create({
        data: {
          id: `${courseId}-${lessonId}-${q.id}`,
          type: 'lesson_quiz',
          courseId,
          lessonId,
          prompt: q.prompt,
          options: JSON.stringify(q.options),
          answer: q.answer,
          explanation: q.explanation,
          orderIndex: i + 1,
        },
      });
    }
  }
  console.log('✅ Seeded quiz and placement questions successfully');

  // 6. Seed the end-of-course writing tasks: only the writing courses have one.
  for (const course of initialCourses) {
    const task = assignmentFor(course.id);
    if (!task) continue;
    const id = `asg-${course.id}`;
    const fields = { title: task.title, prompt: task.prompt, due: new Date(task.due + ':00+07:00') };
    await prisma.assignment.upsert({
      where: { id },
      update: fields,
      create: { id, courseId: course.id, ...fields },
    });
  }
  console.log('✅ Seeded writing assignments successfully');

  // 7. Seed Initial Submissions (all for the "Writing Clearly" task)
  for (const sub of initialSubmissions) {
    const fields = {
      assignmentId: `asg-${sub.courseId}`,
      courseId: sub.courseId,
      studentName: sub.name,
      title: sub.title,
      filename: sub.filename,
      text: sub.text,
      status: sub.status,
      score: typeof sub.score === 'number' ? sub.score : null,
      feedback: sub.feedback || null,
      submittedAt: new Date(sub.createdAt),
    };
    await prisma.submission.upsert({
      where: { id: sub.id },
      update: fields,
      create: { id: sub.id, userId: sub.userId, ...fields },
    });
  }
  // Older databases seeded a generic "My daily routine" task on Foundations; drop it once the
  // sample submissions above have moved away from it (real submissions keep it alive).
  await prisma.assignment.deleteMany({
    where: { id: 'asg-foundations-1', submissions: { none: {} } },
  });
  console.log('✅ Seeded initial submissions successfully');

  // 8. Seed Initial Notifications
  const initialState = createInitialState();
  for (const notif of initialState.notifications || []) {
    await prisma.notification.upsert({
      where: { id: notif.id },
      update: {
        userId: notif.userId,
        title: notif.title,
        body: notif.body,
        to: notif.to || '/dashboard',
        read: Boolean(notif.read),
      },
      create: {
        id: notif.id,
        userId: notif.userId,
        title: notif.title,
        body: notif.body,
        to: notif.to || '/dashboard',
        read: Boolean(notif.read),
      },
    });
  }
  console.log('✅ Seeded initial notifications successfully');

  // 9. Demo learner profiles for the advanced component (Direction 2).
  // Three students with different goals, levels, histories and skill profiles so the demo can show
  // recommendations and learning paths changing per learner.
  await seedDemoLearners();

  // 10. Discussions, reports and audit log (spec 4.5 / 4.6)
  await seedInteraction(initialState);

  // Learner counts come from real enrolments only (no hand-written numbers), for every course,
  // including courses instructors created after the first seed.
  for (const c of await prisma.course.findMany({ select: { id: true } })) {
    const learners = await prisma.enrollment.count({ where: { courseId: c.id } });
    await prisma.course.update({ where: { id: c.id }, data: { learners } });
  }
  console.log('✅ Synced course learner counts with enrolments');

  console.log('🎉 Seeding finished successfully!');
}

function answersWith(wrongIds) {
  // Correct answer for every placement question except the listed ones.
  return Object.fromEntries(
    placementQuestions.map((q) => [
      q.id,
      wrongIds.includes(q.id) ? (q.answer + 1) % q.options.length : q.answer,
    ]),
  );
}

async function completeLessons(userId, courseId, count) {
  const lessons = await prisma.lesson.findMany({
    where: { courseId },
    orderBy: { orderIndex: 'asc' },
    take: count,
  });
  for (const l of lessons) {
    await prisma.lessonProgress.upsert({
      where: { userId_courseId_lessonId: { userId, courseId, lessonId: l.id } },
      update: {},
      create: { userId, courseId, lessonId: l.id },
    });
  }
}

async function seedDemoLearners() {
  const learners = [
    {
      id: 'minh-anh',
      email: 'minhanh@example.com',
      name: 'Minh Anh',
      goal: 'Củng cố nền tảng',
      level: 'A2',
      // A1 4/5, A2 3/5, B1 2/5, B2 2/5 → A2. Grammar is the weak skill (1/8).
      wrong: ['a1-1', 'a2-1', 'a2-2', 'b1-1', 'b1-2', 'b1-5', 'b2-1', 'b2-2', 'b2-4'],
      enrolled: { foundations: 3, everyday: 2, vocabulary: 2 },
    },
    {
      id: 'hoang-nam',
      email: 'hoangnam@example.com',
      name: 'Hoàng Nam',
      goal: 'Học tập và công việc',
      level: 'B1',
      // A1 4/5, A2 4/5, B1 3/5, B2 2/5 → B1. Reading is the weak skill (0/4).
      wrong: ['a1-4', 'a2-4', 'b1-3', 'b1-4', 'b2-1', 'b2-3', 'b2-4'],
      enrolled: { foundations: 'all', writing: 'all', workplace: 2 },
    },
    {
      id: 'lan-pham',
      email: 'lanpham@example.com',
      name: 'Lan Phạm',
      goal: 'Chuẩn bị thi cử',
      level: 'B2',
      // 4/5 in B1 and B2 → B2. Reading slightly weaker.
      wrong: ['b1-4', 'b2-4'],
      enrolled: { exam: 2 },
    },
  ];

  for (const l of learners) {
    await prisma.user.upsert({
      where: { email: l.email },
      update: { name: l.name, goal: l.goal, level: l.level, role: 'student', active: true },
      create: {
        id: l.id,
        email: l.email,
        name: l.name,
        password: hashPassword('Demo@123'),
        role: 'student',
        goal: l.goal,
        level: l.level,
        active: true,
      },
    });
    const user = await prisma.user.findUnique({ where: { email: l.email } });
    const answers = answersWith(l.wrong);
    const computed = placementLevel(answers).level;
    if (computed !== l.level) throw new Error(`Seed profile ${l.id}: expected ${l.level}, got ${computed}`);
    const correctCount = placementQuestions.length - l.wrong.length;
    const percentage = Math.round((correctCount / placementQuestions.length) * 100);
    await prisma.placementResult.upsert({
      where: { userId: user.id },
      update: { answers: JSON.stringify(answers), correctCount, percentage, score: correctCount / 2, level: l.level },
      create: {
        userId: user.id,
        answers: JSON.stringify(answers),
        correctCount,
        percentage,
        score: correctCount / 2,
        totalQuestions: placementQuestions.length,
        level: l.level,
      },
    });
    for (const [courseId, count] of Object.entries(l.enrolled)) {
      await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: user.id, courseId } },
        update: {},
        create: { userId: user.id, courseId },
      });
      await completeLessons(user.id, courseId, count === 'all' ? 1000 : count);
    }
  }
  console.log('✅ Seeded demo learner profiles (Minh Anh, Hoàng Nam, Lan Phạm)');
}

async function seedInteraction(initialState) {
  for (const d of initialState.discussions || []) {
    await prisma.discussion.upsert({
      where: { id: d.id },
      update: {},
      create: {
        id: d.id,
        courseId: d.courseId,
        lessonId: d.lessonId,
        userId: d.userId,
        text: d.text,
        reply: d.reply || null,
        replyBy: d.reply ? 'Linh Trần' : null,
        repliedAt: d.reply ? new Date() : null,
      },
    });
  }
  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  const byName = new Map(users.map((u) => [u.name, u.id]));
  for (const r of initialState.reports || []) {
    const reporterId = byName.get(r.reporter) || 'minh-anh';
    await prisma.report.upsert({
      where: { id: r.id },
      update: {},
      create: {
        id: r.id,
        title: r.title,
        context: r.context,
        content: r.content,
        reporterId,
        status: r.status,
        note: r.note || '',
        createdAt: new Date(r.createdAt),
      },
    });
  }
  for (const log of initialState.logs || []) {
    await prisma.auditLog.upsert({
      where: { id: log.id },
      update: {},
      create: {
        id: log.id,
        actorId: 'admin',
        actor: log.actor,
        action: log.action,
        target: log.target,
        createdAt: new Date(log.createdAt),
      },
    });
  }
  console.log('✅ Seeded discussions, reports and audit log');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });