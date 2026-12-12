import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Avatar,
  BackLink,
  Badge,
  Brand,
  Button,
  Card,
  Choice,
  Empty,
  Field,
  Heading,
  Icon,
  Notice,
  SoundToggle,
} from '../components';
import { goals, notificationsFor, roleHome, roles } from '../data';
import { auth, notificationsApi, profileApi } from '../api';
import { useFormError, useStore } from '../store';
import { FormError } from '../feedback';

function AuthStory() {
  return (
    <aside className="auth-story">
      <strong>luma english</strong>
      <div className="auth-story-content">
        <h1>
          Học đúng hướng.
          <br />
          Tiến bộ mỗi ngày.
        </h1>
        <p>
          Mục tiêu của bạn. Nhịp độ của bạn.
          <br />
          Một lộ trình dành riêng cho bạn.
        </p>
        <ol>
          {['Chọn mục tiêu', 'Khám phá trình độ', 'Bắt đầu lộ trình'].map((text, index) => (
            <li key={text}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {text}
            </li>
          ))}
        </ol>
      </div>
      <small>DATH 261 · Personalized English learning</small>
    </aside>
  );
}

// Login / register / demo login all go through the backend; the token is stored by the Store.
export function Auth({ register = false }) {
  const { login, register: registerAccount, demoLogin, notify } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useFormError();
  const [pending, setPending] = useState(false);
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  async function run(action, after) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const session = await action();
      after(session);
    } catch (err) {
      setError(err.message || 'Không thể đăng nhập.');
    } finally {
      setPending(false);
    }
  }
  function demo(role) {
    run(
      () => demoLogin(role),
      (session) => navigate(roleHome[session.role]),
    );
  }
  function submit(event) {
    event.preventDefault();
    if (register) {
      if (!form.name.trim()) return setError('Vui lòng nhập họ và tên.');
      if (form.password.length < 8) return setError('Mật khẩu cần ít nhất 8 ký tự.');
      if (form.password !== form.confirm) return setError('Mật khẩu nhập lại chưa khớp.');
      run(
        () =>
          registerAccount({
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
            confirm: form.confirm,
          }),
        () => {
          navigate('/onboarding/goal');
          notify('Tạo tài khoản thành công. Hãy chọn mục tiêu của bạn.');
        },
      );
    } else {
      run(
        () => login(form.email.trim().toLowerCase(), form.password),
        (session) => {
          navigate(roleHome[session.role]);
          notify('Đăng nhập thành công. Chào mừng bạn trở lại!');
        },
      );
    }
  }
  return (
    <div className="auth-layout">
      <AuthStory />
      <main className="auth-area">
        <Card className="auth-card">
          <div className="auth-brand-row">
            <Brand />
            <SoundToggle />
          </div>
          <Heading
            title={register ? 'Bắt đầu hành trình' : 'Chào mừng trở lại'}
            description={
              register
                ? 'Tạo hồ sơ để xây dựng lộ trình của riêng bạn.'
                : 'Đăng nhập để tiếp tục học cùng Luma.'
            }
          />
          <form onSubmit={submit} className="stack">
            {register && (
              <Field
                label="Họ và tên"
                autoComplete="name"
                required
                maxLength="80"
                value={form.name}
                onChange={set('name')}
              />
            )}
            <Field
              label="Địa chỉ email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              placeholder="minhanh@example.com"
              onChange={set('email')}
            />
            <Field
              label="Mật khẩu"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 8 : undefined}
              value={form.password}
              onChange={set('password')}
              help={
                register
                  ? 'Ít nhất 8 ký tự. Mật khẩu được băm (scrypt) trước khi lưu.'
                  : 'Tài khoản mẫu: minhanh@example.com · Demo@123'
              }
            />
            {register && (
              <Field
                label="Nhập lại mật khẩu"
                type="password"
                autoComplete="new-password"
                required
                value={form.confirm}
                onChange={set('confirm')}
              />
            )}
            {!register && (
              <Link className="text-link small" to="/forgot-password">
                Quên mật khẩu?
              </Link>
            )}
            <FormError error={error} />
            <Button type="submit" className="full" disabled={pending}>
              {pending ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}
            </Button>
          </form>
          <p className="small">
            {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <Link className="text-link" to={register ? '/login' : '/register'}>
              {register ? 'Đăng nhập' : 'Tạo tài khoản'}
            </Link>
          </p>
          {!register && (
            <div className="demo-accounts">
              <div className="divider-label">Khám phá với tài khoản mẫu</div>
              <div className="demo-buttons">
                {Object.entries(roles).map(([role, label]) => (
                  <Button
                    key={role}
                    variant="secondary"
                    disabled={pending}
                    onClick={() => demo(role)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <small>
                Học viên mẫu khác (cùng mật khẩu Demo@123): hoangnam@example.com,
                lanpham@example.com.
              </small>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

// Recovery without email: admins are notified, verify the person and hand over a one-time code.
export function ForgotPassword() {
  const { notify } = useStore();
  const navigate = useNavigate();
  const [hasCode, setHasCode] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ email: '', code: '', password: '', confirm: '' });
  const [error, setError] = useFormError();
  const [pending, setPending] = useState(false);
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    if (hasCode && form.password !== form.confirm)
      return setError('Mật khẩu nhập lại chưa khớp.');
    setPending(true);
    setError('');
    try {
      if (hasCode) {
        await auth.resetPassword(form);
        navigate('/login');
        notify('Đã đặt mật khẩu mới. Hãy đăng nhập lại.');
      } else {
        await auth.forgotPassword(form.email);
        setSent(true);
        setHasCode(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="auth-layout">
      <AuthStory />
      <main className="auth-area">
        <Card className="auth-card">
          <div className="auth-brand-row">
            <Brand />
            <SoundToggle />
          </div>
          <Heading
            title={hasCode ? 'Đặt mật khẩu mới' : 'Quên mật khẩu'}
            description={
              hasCode
                ? 'Nhập mã do quản trị viên cấp. Mã dùng một lần và có hạn 15 phút.'
                : 'Gửi yêu cầu, quản trị viên sẽ xác minh và cấp cho bạn một mã đặt lại.'
            }
          />
          {sent && (
            <Notice title="Đã gửi yêu cầu">
              Nếu email này có tài khoản, quản trị viên đã nhận được thông báo. Hãy liên hệ để nhận
              mã.
            </Notice>
          )}
          <form onSubmit={submit} className="stack">
            <Field
              label="Địa chỉ email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={set('email')}
            />
            {hasCode && (
              <>
                <Field
                  label="Mã đặt lại"
                  autoComplete="one-time-code"
                  required
                  placeholder="ABCD-2345"
                  value={form.code}
                  onChange={set('code')}
                />
                <Field
                  label="Mật khẩu mới"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  help="Ít nhất 8 ký tự."
                  value={form.password}
                  onChange={set('password')}
                />
                <Field
                  label="Nhập lại mật khẩu mới"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={form.confirm}
                  onChange={set('confirm')}
                />
              </>
            )}
            <FormError error={error} />
            <Button type="submit" className="full" disabled={pending}>
              {pending ? 'Đang xử lý…' : hasCode ? 'Đặt mật khẩu mới' : 'Gửi yêu cầu'}
            </Button>
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setError('');
                setSent(false);
                setHasCode(!hasCode);
              }}
            >
              {hasCode ? 'Gửi lại yêu cầu' : 'Tôi đã có mã'}
            </Button>
          </form>
          <p className="small">
            <Link className="text-link" to="/login">
              Quay lại đăng nhập
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}

export function Profile() {
  const { state, update, notify, logout } = useStore();
  const navigate = useNavigate();
  const student = state.session.role === 'student';
  const [name, setName] = useState(student ? state.profile.name : state.session.name);
  const [email, setEmail] = useState(student ? state.profile.email : state.session.email);
  const [dailyMinutes, setDailyMinutes] = useState(state.profile.dailyMinutes);
  const [pending, setPending] = useState(false);
  async function save(event) {
    event.preventDefault();
    if (!name.trim() || pending) return;
    setPending(true);
    try {
      const result = await profileApi.update({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        ...(student ? { dailyMinutes: Number(dailyMinutes) } : {}),
      });
      const profile = result?.profile || result;
      update((previous) => ({
        session: { ...previous.session, name: profile.name, email: profile.email },
        profile: { ...previous.profile, ...profile },
      }));
      notify('Đã lưu thông tin cá nhân.');
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Heading title="Hồ sơ cá nhân" description="Quản lý thông tin và mục tiêu học tập của bạn." />
      <div className="two-column">
        <Card>
          <div className="profile-identity">
            <Avatar name={name || 'Bạn'} />
            <div>
              <h2>{name || 'Hồ sơ của bạn'}</h2>
              <Badge>{roles[state.session.role]}</Badge>
            </div>
          </div>
          <form className="stack" onSubmit={save}>
            <Field
              label="Họ và tên"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength="80"
              required
            />
            <Field
              label="Địa chỉ email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              required
            />
            {student && (
              <Field
                label="Thời gian học mỗi ngày"
                as="select"
                value={dailyMinutes}
                onChange={(event) => setDailyMinutes(event.target.value)}
              >
                {[10, 20, 30, 45, 60].map((value) => (
                  <option key={value} value={value}>
                    {value} phút
                  </option>
                ))}
              </Field>
            )}
            <Button type="submit" disabled={pending}>
              Lưu thay đổi
            </Button>
          </form>
        </Card>
        <div className="stack">
          {student && (
            <Card>
              <Icon name="route" />
              <h2>Mục tiêu học tập</h2>
              <h3>{state.profile.goal}</h3>
              <p>
                Trình độ hiện tại: <strong>{state.profile.level || 'A1'}</strong>. Mục tiêu và
                trình độ được dùng để đề xuất lộ trình học của bạn.
              </p>
              <Button to="/onboarding/goal" variant="secondary">
                Cập nhật mục tiêu
              </Button>
              <Button
                to="/placement"
                variant="ghost"
                onClick={() => update({ placementDraft: {} })}
              >
                Làm lại kiểm tra đầu vào
              </Button>
            </Card>
          )}
          <Card>
            <h2>Truy cập nhanh</h2>
            {(student
              ? [
                  ['/my-courses', 'Khóa học của tôi'],
                  ['/progress', 'Tiến độ học tập'],
                ]
              : state.session.role === 'admin'
                ? [
                    ['/admin/reports', 'Báo cáo nội dung'],
                    ['/admin/logs', 'Nhật ký hoạt động'],
                  ]
                : [
                    ['/instructor/courses', 'Quản lý khóa học'],
                    ['/instructor/students', 'Tiến độ học viên'],
                  ]
            ).map(([to, text]) => (
              <Button key={to} to={to} variant="secondary">
                {text}
              </Button>
            ))}
            <Button
              variant="ghost"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              Đăng xuất
            </Button>
          </Card>
        </div>
      </div>
    </>
  );
}

export function Notifications() {
  const { state, refresh, notify } = useStore();
  const navigate = useNavigate();
  const notifications = notificationsFor(state);
  async function open(item) {
    if (!item.read) await notificationsApi.read(item.id).catch(() => null);
    void refresh('notifications');
    navigate(item.to || '/');
  }
  async function readAll() {
    try {
      await notificationsApi.readAll();
      await refresh('notifications');
    } catch (error) {
      notify(error.message, 'danger');
    }
  }
  return (
    <>
      <Heading
        title="Thông báo"
        description="Cập nhật bài học, bài tập và phản hồi mới."
        actions={
          <Button variant="secondary" onClick={readAll}>
            Đánh dấu tất cả đã đọc
          </Button>
        }
      />
      <div className="stack">
        {notifications.map((item) => (
          <button
            key={item.id}
            className={'notification-card ' + (!item.read ? 'unread' : '')}
            onClick={() => open(item)}
          >
            <span className="notification-symbol">
              <Icon name="bell" />
            </span>
            <span>
              <strong>{item.title}</strong>
              <span>{item.body}</span>
              <small>{item.read ? 'Đã đọc' : 'Chưa đọc'}</small>
            </span>
            <Icon name="chevron-right" />
          </button>
        ))}
      </div>
      {!notifications.length && (
        <Empty
          title="Bạn đã xem hết cập nhật"
          description="Thông báo mới dành cho tài khoản này sẽ xuất hiện ở đây."
          icon="bell"
        />
      )}
    </>
  );
}

// The goal is saved on the server; recommendations and the learning path are recomputed from it.
export function Goals() {
  const { state, update, notify } = useStore();
  const [goal, setGoal] = useState(state.profile.goal);
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  async function save(next) {
    if (pending) return;
    setPending(true);
    try {
      await profileApi.setGoal(goal);
      update((previous) => ({ profile: { ...previous.profile, goal } }));
      navigate(next);
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Badge>BƯỚC 1 / 3</Badge>
      <Heading
        title="Bạn muốn học tiếng Anh để làm gì?"
        description="Chọn mục tiêu chính. Bạn có thể cập nhật sau trong hồ sơ."
      />
      <Card>
        <fieldset className="choice-list">
          <legend className="sr-only">Mục tiêu học tập</legend>
          {goals.map((item, index) => (
            <Choice
              key={item}
              name="goal"
              value={item}
              selected={goal === item}
              onChange={() => setGoal(item)}
              letter={String(index + 1).padStart(2, '0')}
            >
              {item}
            </Choice>
          ))}
        </fieldset>
        <Notice title="Học theo mục tiêu của bạn" icon="route">
          Kết quả kiểm tra đầu vào giúp sắp xếp thứ tự học phù hợp.
        </Notice>
        <div className="actions">
          <Button disabled={pending} onClick={() => save('/placement')}>
            Lưu và làm kiểm tra đầu vào
            <Icon name="arrow-right" />
          </Button>
          {state.placement && (
            <Button variant="secondary" disabled={pending} onClick={() => save('/path')}>
              Lưu và xem lộ trình mới
            </Button>
          )}
        </div>
      </Card>
    </>
  );
}

export function PlacementIntro() {
  const { update } = useStore();
  return (
    <>
      <Badge>BƯỚC 2 / 3</Badge>
      <Heading
        title="Bắt đầu từ trình độ của bạn"
        description="Bài kiểm tra ngắn giúp chúng mình đề xuất lộ trình phù hợp."
      />
      <Card className="intro-card">
        <Icon name="clipboard-list" />
        <h2>Khám phá điểm mạnh của bạn</h2>
        {[
          ['20', 'câu hỏi', 'Ngữ pháp, từ vựng, đọc hiểu và viết'],
          ['4', 'mức A1 → B2', 'Mỗi mức 5 câu; đạt mức khi đúng ít nhất 3/5'],
          ['01', 'lộ trình riêng', 'Dựa trên mục tiêu và kết quả của bạn'],
        ].map(([number, title, body]) => (
          <div className="intro-step" key={number}>
            <span>{number}</span>
            <div>
              <strong>{title}</strong>
              <p>{body}</p>
            </div>
          </div>
        ))}
        <p>
          Hãy chọn đáp án theo hiểu biết hiện tại. Câu trả lời giúp điều chỉnh lộ trình học của bạn.
        </p>
        <div className="actions">
          <Button
            to="/placement/test"
            onClick={() => update({ placementDraft: {} })}
          >
            Bắt đầu kiểm tra
          </Button>
          <BackLink to="/onboarding/goal">Đổi mục tiêu</BackLink>
        </div>
      </Card>
    </>
  );
}
