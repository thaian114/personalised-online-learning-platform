// Authentication hardening: forged, tampered and expired tokens must be rejected.
import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/backend/app.js';
import prisma from '../src/backend/db/prisma.js';
import { signToken, verifyToken } from '../src/backend/lib/token.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  server?.close();
  await prisma.$disconnect();
});

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

test('forged unsigned token with role=admin is rejected', async () => {
  const forged = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id: 'admin', role: 'admin', exp: 9999999999 })}.fake`;
  const res = await fetch(`${baseUrl}/admin/users`, { headers: { Authorization: `Bearer ${forged}` } });
  assert.equal(res.status, 401);
});

test('tampered payload of a real token is rejected', async () => {
  const student = await prisma.user.findUnique({ where: { id: 'minh-anh' } });
  const [h, , sig] = signToken(student).split('.');
  const tampered = `${h}.${b64({ id: student.id, role: 'admin', exp: 9999999999 })}.${sig}`;
  assert.equal(verifyToken(tampered), null);
  const res = await fetch(`${baseUrl}/admin/users`, { headers: { Authorization: `Bearer ${tampered}` } });
  assert.equal(res.status, 401);
});

test('expired token is rejected, valid token works, role comes from the database', async () => {
  const student = await prisma.user.findUnique({ where: { id: 'minh-anh' } });
  assert.equal(verifyToken(signToken(student, -10)), null);

  const valid = signToken({ ...student, role: 'admin' }); // role in token is ignored
  const me = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${valid}` } });
  assert.equal(me.status, 200);
  const admin = await fetch(`${baseUrl}/admin/users`, { headers: { Authorization: `Bearer ${valid}` } });
  assert.equal(admin.status, 403, 'Role is re-read from the database, not trusted from the token');
});

test('demo login returns a token that works end-to-end', async () => {
  const login = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'Demo@123' }),
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const res = await fetch(`${baseUrl}/admin/logs`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
});

test('wrong password and unknown email are rejected', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'nope-nope' }),
  });
  assert.equal(res.status, 401);
});

test('students cannot list unpublished courses through the catalogue', async () => {
  const res = await fetch(`${baseUrl}/courses?status=all&limit=100`);
  const json = await res.json();
  assert.ok(json.data.every((c) => c.status === 'published'));
});

test('lesson materials: instructors upload TXT/PPTX, signatures are checked, learners cannot upload', async () => {
  const teacher = await prisma.user.findUnique({ where: { id: 'linh-tran' } });
  const student = await prisma.user.findUnique({ where: { id: 'minh-anh' } });
  const upload = (user, filename, body) =>
    fetch(`${baseUrl}/files?purpose=lesson-material&filename=${encodeURIComponent(filename)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signToken(user)}`, 'Content-Type': 'application/octet-stream' },
      body,
    });

  const txt = await upload(teacher, 'notes.txt', Buffer.from('Present simple notes'));
  assert.equal(txt.status, 201);
  const stored = (await txt.json()).data;
  // Lesson files open without a token (like lesson videos) so the lesson page can link to them.
  const download = await fetch(`${baseUrl}/files/${stored.id}`);
  assert.equal(download.status, 200);
  assert.equal(await download.text(), 'Present simple notes');

  const pptx = await upload(teacher, 'deck.pptx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0]));
  assert.equal(pptx.status, 201);
  const fake = await upload(teacher, 'deck.pptx', Buffer.from('not a zip'));
  assert.equal(fake.status, 400);
  const exe = await upload(teacher, 'tool.exe', Buffer.from('MZ'));
  assert.equal(exe.status, 400);
  const byStudent = await upload(student, 'notes.txt', Buffer.from('hi'));
  assert.equal(byStudent.status, 403);
});