// Password recovery: the learner asks, an admin issues a one-time code, the learner sets a new password.
import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/backend/app.js';
import prisma from '../src/backend/db/prisma.js';

const PASSWORD = 'Original@123';
const NEW_PASSWORD = 'Recovered@456';
let server;
let baseUrl;
let adminToken;
let counter = 0;

async function call(method, path, body, token) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

async function newLearner() {
  const email = `reset.${Date.now()}.${++counter}@example.com`;
  const { json } = await call('POST', '/auth/register', {
    name: 'Reset Learner',
    email,
    password: PASSWORD,
    confirm: PASSWORD,
  });
  return { id: json.user.id, email, token: json.token };
}

const issueCode = (id, token = adminToken) =>
  call('POST', `/admin/users/${id}/reset-code`, {}, token);
const reset = (email, code, password = NEW_PASSWORD, confirm = password) =>
  call('POST', '/auth/reset-password', { email, code, password, confirm });
const login = (email, password) => call('POST', '/auth/login', { email, password });

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  adminToken = (await call('POST', '/auth/demo', { role: 'admin' })).json.token;
});

test.after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'reset.' } } });
  await prisma.notification.deleteMany({ where: { to: { contains: 'reset.' } } });
  server.close();
  await prisma.$disconnect();
});

test('a code issued by an admin lets the learner replace a forgotten password', async () => {
  const user = await newLearner();
  const issued = await issueCode(user.id);
  assert.equal(issued.status, 201);

  // Codes are typed by hand, so case and surrounding spaces are forgiven.
  const done = await reset(user.email, ` ${issued.json.data.code.toLowerCase()} `);
  assert.equal(done.status, 200);
  assert.equal((await login(user.email, NEW_PASSWORD)).status, 200);
  assert.equal((await login(user.email, PASSWORD)).status, 401);
});

test('a code works only once', async () => {
  const user = await newLearner();
  const { code } = (await issueCode(user.id)).json.data;
  assert.equal((await reset(user.email, code)).status, 200);
  assert.equal((await reset(user.email, code, 'Another@789')).status, 400);
  assert.equal((await login(user.email, NEW_PASSWORD)).status, 200);
});

test('an expired code is rejected', async () => {
  const user = await newLearner();
  const { code } = (await issueCode(user.id)).json.data;
  await prisma.passwordReset.update({
    where: { userId: user.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  assert.equal((await reset(user.email, code)).status, 400);
  assert.equal((await login(user.email, PASSWORD)).status, 200);
});

test('five wrong guesses burn the code', async () => {
  const user = await newLearner();
  const { code } = (await issueCode(user.id)).json.data;
  for (let i = 0; i < 5; i++) assert.equal((await reset(user.email, 'WRONG-CODE')).status, 400);
  assert.equal((await reset(user.email, code)).status, 400);
});

test('issuing a new code replaces the previous one', async () => {
  const user = await newLearner();
  const first = (await issueCode(user.id)).json.data.code;
  const second = (await issueCode(user.id)).json.data.code;
  assert.equal((await reset(user.email, first)).status, 400);
  assert.equal((await reset(user.email, second)).status, 200);
});

test('a code cannot be used for another account', async () => {
  const owner = await newLearner();
  const other = await newLearner();
  const { code } = (await issueCode(owner.id)).json.data;
  await issueCode(other.id);
  assert.equal((await reset(other.email, code)).status, 400);
  assert.equal((await login(other.email, PASSWORD)).status, 200);
});

test('an invalid new password does not consume the code', async () => {
  const user = await newLearner();
  const { code } = (await issueCode(user.id)).json.data;
  assert.equal((await reset(user.email, code, 'short')).status, 400);
  assert.equal((await reset(user.email, code, NEW_PASSWORD, 'Different@456')).status, 400);
  assert.equal((await reset(user.email, code)).status, 200);
});

test('resetting the password signs out sessions opened before it', async () => {
  const user = await newLearner();
  const { code } = (await issueCode(user.id)).json.data;
  // Token times have one-second resolution.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await reset(user.email, code);
  assert.equal((await call('GET', '/auth/me', null, user.token)).status, 401);
  const fresh = (await login(user.email, NEW_PASSWORD)).json.token;
  assert.equal((await call('GET', '/auth/me', null, fresh)).status, 200);
});

test('only admins can issue codes, and the code itself is never stored or audited', async () => {
  const user = await newLearner();
  const instructor = (await call('POST', '/auth/demo', { role: 'instructor' })).json.token;
  assert.equal((await issueCode(user.id, null)).status, 401);
  assert.equal((await issueCode(user.id, user.token)).status, 403);
  assert.equal((await issueCode(user.id, instructor)).status, 403);
  assert.equal((await issueCode('no-such-user')).status, 404);

  const { code } = (await issueCode(user.id)).json.data;
  const stored = await prisma.passwordReset.findUnique({ where: { userId: user.id } });
  assert.ok(!JSON.stringify(stored).includes(code));
  const audit = await prisma.auditLog.findFirst({ where: { target: { contains: user.email } } });
  assert.ok(audit, 'issuing a code must be audited');
  assert.ok(!JSON.stringify(audit).includes(code));
});

test('asking for help notifies admins once and never reveals whether the email exists', async () => {
  const user = await newLearner();
  const known = await call('POST', '/auth/forgot-password', { email: user.email.toUpperCase() });
  await call('POST', '/auth/forgot-password', { email: user.email });
  const unknown = await call('POST', '/auth/forgot-password', { email: 'nobody@example.com' });

  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(known.json, unknown.json);
  const notes = await prisma.notification.findMany({
    where: { userId: 'admin', to: { contains: encodeURIComponent(user.email) } },
  });
  assert.equal(notes.length, 1);
  assert.equal((await call('POST', '/auth/forgot-password', { email: 'not-an-email' })).status, 400);
});
