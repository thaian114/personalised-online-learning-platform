import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BackLink,
  Badge,
  Button,
  Card,
  CourseArt,
  CourseCard,
  DataTable,
  Empty,
  Field,
  Heading,
  Icon,
  Metric,
  Modal,
  Notice,
  Progress,
  SectionHeading,
  Tabs,
} from '../components';
import { canEnroll, getLessons, normalizeSearch, progressOf } from '../data';
import { learningApi, personalApi } from '../api';
import { useStore } from '../store';

export const LEVELS = ['Cơ bản', 'Trung cấp', 'Nâng cao'];
export const CATEGORIES = ['Ngữ pháp', 'Từ vựng', 'Đọc hiểu', 'Viết', 'Luyện thi'];
const FACTOR_LABELS = {
  goal: 'Mục tiêu',
  level: 'Trình độ',
  readiness: 'Sẵn sàng (tiên quyết)',
  need: 'Kỹ năng cần bù',
  continuity: 'Đang học dở',
  popularity: 'Độ phổ biến',
};

/** Load data from the API with loading / error state; `reload` re-runs the request. */
export function useRemote(load, deps) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(() => {
    let alive = true;
    setLoading(true);
    setError('');
    run()
      .then((value) => alive && setData(value))
      .catch((err) => alive && setError(err.message || 'Không tải được dữ liệu'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [run]);
  useEffect(() => reload(), [reload]);
  return { data, error, loading, reload };
}

export function RemoteState({ loading, error, onRetry, children }) {
  if (loading) return <p aria-busy="true">Đang tải…</p>;
  if (error)
    return (
      <Notice tone="warning" title="Chưa tải được dữ liệu" icon="lock-keyhole">
        {error}{' '}
        {onRetry && (
          <button className="text-link" onClick={onRetry}>
            Thử lại
          </button>
        )}
      </Notice>
    );
  return children;
}

/** Weighted contribution of each factor to the final score (explainability). */
export function ScoreBreakdown({ contributions, weights }) {
  if (!contributions) return null;
  return (
    <div className="score-bars" aria-label="Phân rã điểm gợi ý">
      {Object.entries(contributions).map(([key, value]) => (
        <div className="score-bar" key={key}>
          <span>{FACTOR_LABELS[key] || key}</span>
          <span className="score-bar-track">
            <span
              className="score-bar-fill"
              style={{ width: Math.round((value / (weights?.[key] || 1)) * 100) + '%' }}
            />
          </span>
          <small>{value.toFixed(2)}</small>
        </div>
      ))}
    </div>
  );
}

// ==================== Dashboard ====================

export function Dashboard() {
  const { state } = useStore();
  const [why, setWhy] = useState(null);
  const recs = useRemote(() => personalApi.recommendations(3, true), [state.profile.goal, state.profile.level]);
  const active = state.courses.filter(
    (c) => state.enrolled.includes(c.id) && c.status === 'published',
  );
  const current = active.find((c) => progressOf(c, state.completed) < 100) || active[0];
  const completed = active.reduce((sum, c) => sum + (state.completed[c.id]?.length || 0), 0);
  const total = active.reduce((sum, c) => sum + c.lessons, 0);
  const nextLesson = current
    ? getLessons(current).find((l) => !state.completed[current.id]?.includes(l.id)) ||
      getLessons(current)[0]
    : null;
  const courseById = new Map(state.courses.map((c) => [c.id, c]));
  return (
    <>
      <Heading
        title={'Chào ' + state.profile.name + ','}
        description="Một bước nhỏ hôm nay, tự tin hơn ngày mai."
      />
      <div className="dashboard-hero">
        <Card className="continue-card">
          <Badge>{current ? 'TIẾP TỤC HỌC' : 'BẮT ĐẦU HÀNH TRÌNH'}</Badge>
          <h2>{current && nextLesson ? nextLesson.title : 'Bước đầu nhỏ. Thay đổi lớn.'}</h2>
          <p>
            {current && nextLesson
              ? current.title + ' · Bài ' + nextLesson.id + ' / ' + current.lessons
              : 'Khám phá khóa học phù hợp với mục tiêu của bạn.'}
          </p>
          <div className="split">
            <Button
              to={current && nextLesson ? '/learn/' + current.id + '/' + nextLesson.id : '/courses'}
            >
              {current ? 'Tiếp tục bài học' : 'Khám phá khóa học'}
            </Button>
            {current && nextLesson && <small>{nextLesson.minutes} phút</small>}
          </div>
        </Card>
        <Card className="goal-card">
          <Icon name="route" />
          <p>Mục tiêu · Trình độ {state.profile.level || 'A1'}</p>
          <h2>{state.profile.goal}</h2>
          <p>Lộ trình được điều chỉnh từ mục tiêu, kết quả đầu vào và các bài bạn đã học.</p>
          <Button to="/path" variant="secondary">
            Xem lộ trình
          </Button>
        </Card>
      </div>
      <div className="metrics dashboard-metrics">
        <Metric
          label="Khóa học đang học"
          value={active.filter((c) => progressOf(c, state.completed) < 100).length}
          note="Tiếp tục theo nhịp độ của bạn"
        />
        <Metric label="Bài học hoàn thành" value={completed} note="Mỗi bài học là một bước tiến" />
        <Metric
          className="desktop-metric"
          label="Tiến độ khóa học"
          value={(total ? Math.round((completed / total) * 100) : 0) + '%'}
          note="Tính trên các khóa học đã đăng ký"
        />
      </div>
      <SectionHeading title="Dành riêng cho bạn" to="/courses" />
      <RemoteState loading={recs.loading} error={recs.error} onRetry={recs.reload}>
        <div className="course-grid">
          {(recs.data?.recommendations || []).map((rec) => {
            const course = courseById.get(rec.id);
            if (!course) return null;
            return (
              <div className="stack" key={rec.id}>
                <CourseCard
                  course={course}
                  enrolled={state.enrolled.includes(rec.id)}
                  reasons={rec.reasons}
                  onOpen={() => personalApi.event(rec.id, 'click', rec.rank, rec.score)}
                />
                <Button variant="ghost" onClick={() => setWhy(rec)}>
                  Vì sao gợi ý khóa này? · {Math.round(rec.score * 100)}%
                </Button>
              </div>
            );
          })}
        </div>
        {recs.data && !recs.data.recommendations.length && (
          <Empty title="Bạn đã hoàn thành mọi khóa học" description="Chúc mừng!" />
        )}
      </RemoteState>
      <Modal open={Boolean(why)} title={why?.title || ''} onClose={() => setWhy(null)}>
        {why && (
          <>
            <p>
              Điểm phù hợp: <strong>{Math.round(why.score * 100)}%</strong> · Hạng {why.rank}
            </p>
            <ul className="check-list">
              {why.reasons.map((text) => (
                <li key={text}>
                  <Icon name="check" />
                  {text}
                </li>
              ))}
            </ul>
            <h3>Đóng góp của từng yếu tố</h3>
            <ScoreBreakdown contributions={why.contributions} weights={recs.data?.meta?.weights} />
            <small>
              Thuật toán {recs.data?.meta?.algorithm}: tổng có trọng số của mục tiêu, trình độ, điều
              kiện tiên quyết, kỹ năng yếu, việc đang học dở và độ phổ biến.{' '}
              <Link className="text-link" to="/evaluation">
                Xem kết quả đánh giá
              </Link>
            </small>
          </>
        )}
      </Modal>
    </>
  );
}

// ==================== Learning path ====================

export function LearningPath() {
  const { state } = useStore();
  const path = useRemote(() => personalApi.path(), [state.profile.goal, state.profile.level, state.completed]);
  const data = path.data;
  return (
    <>
      <Heading
        title="Lộ trình của bạn"
        description="Thứ tự học theo điều kiện tiên quyết, xếp hạng theo mục tiêu và trình độ của bạn."
        actions={
          <Button variant="secondary" to="/onboarding/goal">
            Điều chỉnh mục tiêu
          </Button>
        }
      />
      <RemoteState loading={path.loading && !data} error={path.error} onRetry={path.reload}>
        {data && (
          <>
            <Card className="path-banner">
              <div>
                <div className="chip-row">
                  <Badge>{data.user.goal}</Badge>
                  <Badge tone="neutral">Trình độ {data.user.level}</Badge>
                </div>
                <h2>
                  {data.nextStep ? 'Bước tiếp theo: ' + data.nextStep.title : 'Bạn đã hoàn thành lộ trình!'}
                </h2>
                <p>{data.nextStep?.reasons?.[0] || 'Dựa trên mục tiêu, kết quả kiểm tra và các bài đã hoàn thành.'}</p>
              </div>
              <div className="path-progress">
                <strong>
                  {data.summary.completedCount} / {data.summary.totalCourses}
                </strong>
                <small>khóa đã hoàn thành</small>
              </div>
            </Card>
            <div className="path-list">
              {data.nodes.map((node, index) => {
                const unlocked = node.status !== 'locked';
                return (
                  <Card
                    key={node.id}
                    className={
                      'path-step ' + (unlocked ? '' : 'path-locked ') + (node.isRecommendedNext ? 'path-next' : '')
                    }
                  >
                    <span className="path-number">
                      {node.status === 'completed' ? (
                        <Icon name="check" />
                      ) : (
                        String(index + 1).padStart(2, '0')
                      )}
                    </span>
                    <div className="path-step-copy">
                      <div className="split">
                        <h2>{node.title}</h2>
                        <div className="chip-row">
                          {node.isRecommendedNext && <Badge tone="success">Nên học tiếp</Badge>}
                          {node.inGoalFocus && node.status !== 'completed' && (
                            <Badge>Trọng tâm mục tiêu</Badge>
                          )}
                          <Badge
                            tone={
                              node.status === 'completed'
                                ? 'success'
                                : node.status === 'locked'
                                  ? 'neutral'
                                  : 'primary'
                            }
                          >
                            {node.status === 'completed'
                              ? 'Hoàn thành'
                              : node.status === 'locked'
                                ? 'Chưa mở khóa'
                                : node.unlockedReason
                                  ? 'Miễn tiên quyết'
                                  : node.isEnrolled
                                    ? 'Đang học'
                                    : 'Sẵn sàng'}
                          </Badge>
                        </div>
                      </div>
                      <p>
                        {node.level} · {node.category}
                        {node.score !== null && node.status !== 'completed'
                          ? ' · Mức phù hợp ' + Math.round(node.score * 100) + '%'
                          : ''}
                      </p>
                      {node.status === 'locked' ? (
                        <small className="inline-icon">
                          <Icon name="lock-keyhole" />
                          Hoàn thành {node.lockedBy?.title || 'khóa tiên quyết'} để mở khóa.
                        </small>
                      ) : node.status === 'completed' ? null : (
                        <>
                          {node.reasons?.[0] && <small>{node.reasons[0]}</small>}
                          {node.unlockedReason && <small>{node.unlockedReason}</small>}
                          {node.isEnrolled && <Progress value={node.progress} label="Tiến độ" />}
                        </>
                      )}
                    </div>
                    <Button variant={unlocked ? 'primary' : 'secondary'} to={'/courses/' + node.id}>
                      {unlocked ? 'Xem khóa học' : 'Xem điều kiện'}
                    </Button>
                  </Card>
                );
              })}
            </div>
            <Notice title="Vì sao lộ trình có thứ tự này?" icon="route">
              Các khóa được sắp theo điều kiện tiên quyết (sắp xếp tô-pô trên đồ thị khóa học). Trong
              số khóa đã mở, hệ thống đề xuất khóa có điểm phù hợp cao nhất với mục tiêu, trình độ
              CEFR và kỹ năng còn yếu của bạn.
            </Notice>
          </>
        )}
      </RemoteState>
    </>
  );
}

// ==================== Catalogue ====================

export function Catalog() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('recommended');
  const [filterOpen, setFilterOpen] = useState(false);
  const ranking = useRemote(() => personalApi.recommendations(20), [state.profile.goal, state.profile.level]);
  const rank = new Map((ranking.data?.recommendations || []).map((r) => [r.id, r]));
  const courses = state.courses
    .filter(
      (c) =>
        c.status === 'published' &&
        normalizeSearch(c.title + ' ' + c.description + ' ' + c.category).includes(
          normalizeSearch(query),
        ) &&
        (!level || c.level === level) &&
        (!category || c.category === category),
    )
    .sort((a, b) =>
      sort === 'title'
        ? a.title.localeCompare(b.title)
        : sort === 'shortest'
          ? a.hours - b.hours
          : (rank.get(b.id)?.score ?? -1) - (rank.get(a.id)?.score ?? -1),
    );
  function filters() {
    return (
      <>
        <Field
          label="Trình độ"
          as="select"
          value={level}
          onChange={(event) => setLevel(event.target.value)}
        >
          <option value="">Tất cả trình độ</option>
          {LEVELS.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Field>
        <Field
          label="Kỹ năng"
          as="select"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">Tất cả kỹ năng</option>
          {CATEGORIES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Field>
      </>
    );
  }
  function reset() {
    setParams({});
    setLevel('');
    setCategory('');
  }
  return (
    <>
      <Heading title="Khám phá khóa học" description="Tìm khóa học phù hợp với mục tiêu của bạn." />
      <div className="catalog-filters">
        <Field
          label="Tìm kiếm khóa học"
          type="search"
          placeholder="Tên khóa học hoặc từ khóa…"
          value={query}
          onChange={(event) =>
            setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })
          }
        />
        <div className="desktop-filters">{filters()}</div>
        <Button
          className="mobile-filter-button"
          variant="secondary"
          onClick={() => setFilterOpen(true)}
          icon="settings"
        >
          Bộ lọc
        </Button>
      </div>
      <div className="split results-heading">
        <p aria-live="polite">
          {courses.length} khóa học
          {(query || level || category) && (
            <button className="text-link inline-clear" onClick={reset}>
              Xóa bộ lọc
            </button>
          )}
        </p>
        <Field
          label="Sắp xếp"
          as="select"
          value={sort}
          onChange={(event) => setSort(event.target.value)}
        >
          <option value="recommended">Phù hợp nhất với bạn</option>
          <option value="title">Tên A–Z</option>
          <option value="shortest">Thời lượng ngắn nhất</option>
        </Field>
      </div>
      {courses.length ? (
        <div className="course-grid">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              reasons={sort === 'recommended' ? rank.get(course.id)?.reasons : null}
            />
          ))}
        </div>
      ) : (
        <Empty
          title="Chưa tìm thấy khóa học"
          description="Thử một từ khóa khác hoặc bớt điều kiện lọc."
          action={<Button onClick={reset}>Xóa bộ lọc</Button>}
        />
      )}
      <Modal open={filterOpen} title="Bộ lọc khóa học" onClose={() => setFilterOpen(false)}>
        {filters()}
        <Button onClick={() => setFilterOpen(false)}>Xem {courses.length} khóa học</Button>
        <Button variant="ghost" onClick={reset}>
          Đặt lại bộ lọc
        </Button>
      </Modal>
    </>
  );
}

export function LessonOutline({ course, activeId, onSelect }) {
  const { state } = useStore();
  const completed = state.completed[course.id] || [];
  return (
    <Card className="lesson-outline">
      <h2>Nội dung khóa học</h2>
      <p className="small">
        {completed.length} / {course.lessons} bài đã hoàn thành
      </p>
      <ol>
        {getLessons(course).map((lesson) => (
          <li key={lesson.id}>
            <button
              type="button"
              className={lesson.id === Number(activeId) ? 'active' : ''}
              onClick={() => onSelect(lesson.id)}
            >
              <Icon
                name={
                  completed.includes(lesson.id)
                    ? 'circle-check'
                    : lesson.id === Number(activeId)
                      ? 'play'
                      : 'book-open'
                }
              />
              <span>
                {lesson.title}
                <small>
                  {lesson.minutes} phút{lesson.id === Number(activeId) ? ' · Đang xem' : ''}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </Card>
  );
}

// ==================== Course detail & enrolment ====================

export function CourseDetail() {
  const { courseId } = useParams();
  const { state, notify, refresh } = useStore();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const personal = useRemote(() => personalApi.recommendations(20), [courseId, state.profile.goal]);
  const course = state.courses.find((c) => c.id === courseId && c.status === 'published');
  if (!course)
    return (
      <Empty
        title="Khóa học chưa sẵn sàng"
        description="Khóa học có thể đã được ẩn hoặc chưa xuất bản."
        action={<Button to="/courses">Xem các khóa học khác</Button>}
      />
    );
  const enrolled = state.enrolled.includes(courseId);
  const allowed = canEnroll(course, state.courses, state.completed, state);
  const prerequisite = state.courses.find((c) => c.id === course.prerequisite);
  const next = getLessons(course).find((l) => !state.completed[course.id]?.includes(l.id))?.id || 1;
  const rec = personal.data?.recommendations?.find((r) => r.id === courseId);
  async function enroll() {
    if (!allowed || pending) return;
    setPending(true);
    try {
      await learningApi.enroll(courseId);
      if (rec) void personalApi.event(courseId, 'enroll', rec.rank, rec.score);
      await refresh('progress', 'courses');
      notify('Đã đăng ký ' + course.title + '.');
      navigate('/learn/' + course.id + '/' + next);
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <BackLink to="/courses">Quay lại khóa học</BackLink>
      <div className="two-column course-detail">
        <div className="stack">
          <CourseArt course={course} large />
          <Card>
            <h2>Bạn sẽ học được gì?</h2>
            <ul className="check-list">
              {course.outcomes.map((text) => (
                <li key={text}>
                  <Icon name="check" />
                  {text}
                </li>
              ))}
            </ul>
          </Card>
          <LessonOutline
            course={course}
            onSelect={(id) =>
              enrolled
                ? navigate('/learn/' + courseId + '/' + id)
                : notify('Đăng ký khóa học để bắt đầu học.', 'primary')
            }
          />
        </div>
        <Card className="enrollment-card">
          <h2>{enrolled ? 'Hành trình của bạn' : 'Bắt đầu hành trình'}</h2>
          <p>
            {course.lessons} bài học · {course.hours} giờ nội dung
            <br />
            {course.level} · {course.category}
            <br />
            Giảng viên: {course.teacher}
          </p>
          <Notice
            title={rec ? `Vì sao phù hợp với bạn? (${Math.round(rec.score * 100)}%)` : 'Vì sao phù hợp?'}
            icon="route"
          >
            {rec ? rec.reasons.join(' ') : course.reason}
          </Notice>
          <Notice
            tone={allowed ? 'success' : 'warning'}
            title={allowed ? 'Đủ điều kiện tham gia' : 'Cần hoàn thành khóa tiên quyết'}
            icon={allowed ? 'circle-check' : 'lock-keyhole'}
          >
            {prerequisite
              ? prerequisite.title +
                (allowed
                  ? progressOf(prerequisite, state.completed) === 100
                    ? ' đã hoàn thành.'
                    : ' (Được miễn điều kiện tiên quyết nhờ kết quả kiểm tra đầu vào).'
                  : ' cần đạt 100% tiến độ.')
              : 'Khóa học này không yêu cầu kiến thức tiên quyết.'}
          </Notice>
          {enrolled ? (
            <>
              <Progress value={progressOf(course, state.completed)} label="Tiến độ của bạn" />
              <Button to={'/learn/' + course.id + '/' + next}>Tiếp tục học</Button>
            </>
          ) : (
            <Button onClick={enroll} disabled={!allowed || pending}>
              {pending ? 'Đang đăng ký…' : 'Đăng ký học'}
            </Button>
          )}
          {!allowed && prerequisite && (
            <Button to={'/courses/' + prerequisite.id} variant="secondary">
              Xem khóa tiên quyết
            </Button>
          )}
          <small>Bạn có thể hủy đăng ký trong Khóa học của tôi.</small>
        </Card>
      </div>
    </>
  );
}

export function MyCourses() {
  const { state, notify, refresh } = useStore();
  const [tab, setTab] = useState('active');
  const [cancelId, setCancelId] = useState(null);
  const [pending, setPending] = useState(false);
  const courses = state.courses.filter(
    (c) =>
      state.enrolled.includes(c.id) &&
      c.status === 'published' &&
      (tab === 'completed'
        ? progressOf(c, state.completed) === 100
        : progressOf(c, state.completed) < 100),
  );
  async function unenroll() {
    if (pending) return;
    setPending(true);
    try {
      await learningApi.unenroll(cancelId);
      await refresh('progress');
      setCancelId(null);
      notify('Đã hủy đăng ký khóa học.');
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Heading
        title="Khóa học của tôi"
        description="Theo dõi tiến độ và tiếp tục bài học gần nhất."
      />
      <Tabs
        items={[
          { value: 'active', label: 'Đang học' },
          { value: 'completed', label: 'Đã hoàn thành' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {courses.length ? (
        <div className="course-grid">
          {courses.map((course) => (
            <div className="stack" key={course.id}>
              <CourseCard course={course} enrolled />
              <Button variant="ghost" onClick={() => setCancelId(course.id)}>
                Hủy đăng ký
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title={
            tab === 'completed'
              ? 'Chặng đường vẫn đang tiếp diễn'
              : 'Sẵn sàng cho một khởi đầu mới?'
          }
          description={
            tab === 'completed'
              ? 'Các khóa học hoàn thành sẽ xuất hiện ở đây.'
              : 'Khám phá khóa học và chọn một mục tiêu cho hôm nay.'
          }
          action={
            <Button
              to={tab === 'completed' ? '/my-courses' : '/courses'}
              onClick={() => setTab('active')}
            >
              {tab === 'completed' ? 'Tiếp tục học' : 'Khám phá khóa học'}
            </Button>
          }
        />
      )}
      <Modal
        open={Boolean(cancelId)}
        title="Hủy đăng ký khóa học?"
        onClose={() => setCancelId(null)}
      >
        <p>
          Khóa học sẽ rời danh sách đang học. Tiến độ đã hoàn thành vẫn được giữ nếu bạn đăng ký
          lại.
        </p>
        <div className="actions">
          <Button variant="secondary" onClick={() => setCancelId(null)}>
            Tiếp tục học
          </Button>
          <Button variant="danger" disabled={pending} onClick={unenroll}>
            Xác nhận hủy
          </Button>
        </div>
      </Modal>
    </>
  );
}

// ==================== Progress ====================

export function StudentProgress() {
  const { state } = useStore();
  const courses = state.courses.filter((c) => state.enrolled.includes(c.id));
  const done = courses.reduce((sum, c) => sum + (state.completed[c.id]?.length || 0), 0);
  const total = courses.reduce((sum, c) => sum + c.lessons, 0);
  const quiz = Object.values(state.quizResults).sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
  const rows = [
    ...quiz.map((result) => ({
      id: 'quiz-' + result.id,
      title: result.title,
      course: state.courses.find((c) => c.id === result.courseId)?.title,
      score: result.score + ' / ' + result.total,
      status: result.passed ? 'Đạt' : 'Chưa đạt',
    })),
    ...state.submissions.map((s) => ({
      id: 'sub-' + s.id,
      title: s.title,
      course: state.courses.find((c) => c.id === s.courseId)?.title,
      score: s.status === 'graded' ? s.score + ' / 10' : '—',
      status: s.status === 'graded' ? 'Đã chấm' : 'Chờ chấm',
    })),
  ];
  return (
    <>
      <Heading title="Tiến độ học tập" description="Nhìn lại những gì bạn đã hoàn thành." />
      <div className="metrics">
        <Metric
          label="Bài học hoàn thành"
          value={done}
          note={'Trong ' + courses.length + ' khóa học'}
        />
        <Metric
          label="Tiến độ khóa học"
          value={(total ? Math.round((done / total) * 100) : 0) + '%'}
          note="Tính trên các khóa đã đăng ký"
        />
        <Metric
          label="Điểm quiz gần nhất"
          value={quiz.length ? quiz[0].score + ' / ' + quiz[0].total : '—'}
          note={quiz.length ? quiz[0].title : 'Hoàn thành một quiz để xem kết quả'}
        />
      </div>
      <Card>
        <h2>Tiến độ theo khóa học</h2>
        {courses.length ? (
          courses.map((course) => (
            <Link key={course.id} className="course-progress-row" to={'/courses/' + course.id}>
              <strong>{course.title}</strong>
              <Progress
                value={progressOf(course, state.completed)}
                label={(state.completed[course.id]?.length || 0) + ' / ' + course.lessons + ' bài'}
              />
            </Link>
          ))
        ) : (
          <p>Đăng ký khóa học đầu tiên để bắt đầu theo dõi tiến độ.</p>
        )}
      </Card>
      <SectionHeading title="Kết quả gần đây" />
      <DataTable
        caption="Kết quả học tập gần đây"
        rows={rows}
        columns={[
          { key: 'title', label: 'Bài đánh giá' },
          { key: 'course', label: 'Khóa học' },
          { key: 'score', label: 'Kết quả' },
          {
            key: 'status',
            label: 'Trạng thái',
            render: (row) => (
              <Badge
                tone={row.status === 'Chờ chấm' || row.status === 'Chưa đạt' ? 'warning' : 'success'}
              >
                {row.status}
              </Badge>
            ),
          },
        ]}
      />
    </>
  );
}
