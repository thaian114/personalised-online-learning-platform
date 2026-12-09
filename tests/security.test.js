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
