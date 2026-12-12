import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BackLink,
  Badge,
  Button,
  Card,
  DataTable,
  Empty,
  Field,
  Heading,
  Icon,
  Metric,
  Modal,
  Notice,
  Progress,
  RouteTabs,
} from '../components';
import { formatDate, getLessons, normalizeSearch } from '../data';
import {
  assessmentsApi,
  coursesApi,
  openProtectedFile,
  staffApi,
  uploadFile,
} from '../api';
import { useFormError, useStore } from '../store';
import { FormError } from '../feedback';
import { CATEGORIES, LEVELS, RemoteState, useRemote } from './Student';

const statusLabels = { published: 'Công khai', draft: 'Bản nháp', hidden: 'Đã ẩn' };
export function CourseStatus({ status }) {
  return (
    <Badge tone={status === 'published' ? 'success' : status === 'hidden' ? 'danger' : 'neutral'}>
      {statusLabels[status]}
    </Badge>
  );
}
function EditorNav({ id }) {
  return (
    <RouteTabs
      items={[
        { to: '/instructor/courses/' + id + '/edit', label: 'Thông tin khóa học' },
        { to: '/instructor/courses/' + id + '/lessons', label: 'Bài học' },
        { to: '/instructor/courses/' + id + '/assessments', label: 'Quiz và bài tập' },
      ]}
    />
  );
}

// The API already returns only the courses this instructor owns (admins see all).
export function InstructorCourses() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const owned = state.courses;
  const courses = owned.filter((course) =>
    normalizeSearch(course.title).includes(normalizeSearch(search)),
  );
  const pending = state.submissions.filter((s) => s.status === 'pending').length;
  return (
    <>
      <Heading
        title="Khóa học của tôi"
        description="Tạo nội dung, theo dõi học viên và quản lý bài tập."
        actions={
          <Button to="/instructor/courses/new/edit" icon="plus">
            Tạo khóa học
          </Button>
        }
      />
      <div className="metrics">
        <Metric
          label="Khóa học công khai"
          value={owned.filter((c) => c.status === 'published').length}
          note={owned.filter((c) => c.status === 'draft').length + ' khóa học đang ở bản nháp'}
        />
        <Metric
          label="Lượt học viên"
          value={owned.reduce((sum, c) => sum + (c.learners || 0), 0)}
          note="Tổng trên các khóa của bạn"
        />
        <Metric label="Bài cần chấm" value={pending} note="Phản hồi để học viên tiến bộ" />
      </div>
      <Field
        label="Tìm khóa học"
        type="search"
        placeholder="Tên khóa học…"
        value={search}
        onChange={(event) =>
          setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })
        }
      />
      <DataTable
        caption="Các khóa học của giảng viên"
        rows={courses}
        columns={[
          { key: 'title', label: 'Khóa học', render: (row) => <strong>{row.title}</strong> },
          { key: 'learners', label: 'Học viên' },
          { key: 'lessons', label: 'Nội dung', render: (row) => row.lessons + ' bài học' },
          {
            key: 'status',
            label: 'Trạng thái',
            render: (row) => <CourseStatus status={row.status} />,
          },
          {
            key: 'action',
            label: 'Thao tác',
            render: (row) => (
              <Button variant="ghost" to={'/instructor/courses/' + row.id + '/edit'}>
                Chỉnh sửa
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}

export function CourseEditor() {
  const { courseId } = useParams();
  const { state, notify, refresh } = useStore();
  const navigate = useNavigate();
  const isNew = courseId === 'new';
  const course = state.courses.find((c) => c.id === courseId);
  const [form, setForm] = useState(() => ({
    title: course?.title || '',
    description: course?.description || '',
    level: course?.level || 'Cơ bản',
    category: course?.category || 'Ngữ pháp',
    prerequisite: course?.prerequisite || '',
    hours: course?.hours ?? 1,
    outcomes: (course?.outcomes || []).join('\n'),
  }));
  const [publish, setPublish] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useFormError();
  if (!isNew && !course)
    return (
      <Empty
        title="Không tìm thấy khóa học"
        action={<Button to="/instructor/courses">Về danh sách</Button>}
      />
    );
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  async function save(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      level: form.level,
      category: form.category,
      hours: Number(form.hours),
      prerequisiteId: form.prerequisite || null,
      outcomes: form.outcomes
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
    try {
      const saved = isNew
        ? await coursesApi.create(payload)
        : await coursesApi.update(courseId, payload);
      await refresh('courses');
      notify('Đã lưu thông tin khóa học.');
      if (isNew) navigate('/instructor/courses/' + saved.id + '/edit');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  async function confirmPublish() {
    try {
      await coursesApi.update(courseId, { status: 'published' });
      await refresh('courses');
      setPublish(false);
      notify('Khóa học đã được công khai.');
    } catch (err) {
      notify(err.message, 'danger');
    }
  }
  async function setVisibility(status) {
    try {
      await coursesApi.update(courseId, { status });
      await refresh('courses');
      notify(status === 'hidden' ? 'Đã ẩn khóa học khỏi trang Khám phá.' : 'Khóa học đã hiển thị lại.');
    } catch (err) {
      notify(err.message, 'danger');
    }
  }
  async function confirmRemove() {
    try {
      await coursesApi.remove(courseId);
      setRemoving(false);
      await refresh('courses');
      notify('Đã xóa khóa học.');
      navigate('/instructor/courses');
    } catch (err) {
      setRemoving(false);
      notify(err.message, 'danger');
    }
  }
  return (
    <>
      <BackLink to="/instructor/courses">Danh sách khóa học</BackLink>
      <Heading
        title={isNew ? 'Tạo khóa học' : 'Thông tin khóa học'}
        description={
          isNew ? 'Bắt đầu từ một mục tiêu học tập rõ ràng.' : course.title + ' · Đang chỉnh sửa'
        }
      />
      {!isNew && <EditorNav id={courseId} />}
      <div className="two-column">
        <Card>
          <form className="stack" onSubmit={save}>
            <Field
              label="Tên khóa học"
              value={form.title}
              onChange={set('title')}
              minLength="3"
              maxLength="100"
              required
            />
            <div className="form-grid">
              <Field label="Trình độ" as="select" value={form.level} onChange={set('level')}>
                {LEVELS.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </Field>
              <Field label="Kỹ năng" as="select" value={form.category} onChange={set('category')}>
                {CATEGORIES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </Field>
            </div>
            <Field
              as="textarea"
              label="Mô tả khóa học"
              rows="4"
              value={form.description}
              onChange={set('description')}
              minLength="5"
              maxLength="1000"
              required
            />
            <Field
              as="textarea"
              label="Kết quả đầu ra (mỗi dòng một ý)"
              rows="3"
              value={form.outcomes}
              onChange={set('outcomes')}
              maxLength="1000"
            />
            <div className="form-grid">
              <Field
                label="Thời lượng (giờ)"
                type="number"
                min="0"
                max="100"
                step="0.5"
                required
                value={form.hours}
                onChange={set('hours')}
              />
              <Field
                label="Kiến thức tiên quyết"
                as="select"
                value={form.prerequisite}
                onChange={set('prerequisite')}
              >
                <option value="">Không yêu cầu</option>
                {state.courses
                  .filter((c) => c.id !== courseId && c.prerequisite !== courseId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </Field>
            </div>
            <FormError error={error} />
            <Button type="submit" disabled={pending}>
              {pending ? 'Đang lưu…' : 'Lưu thông tin'}
            </Button>
          </form>
        </Card>
        <Card>
          <h2>Sẵn sàng cho học viên</h2>
          <p>Kiểm tra thông tin, bài học và đáp án trước khi xuất bản.</p>
          {!isNew && (
            <>
              <CourseStatus status={course.status} />
              <ul className="check-list">
                <li>
                  <Icon name="check" />
                  Thông tin khóa học đã lưu
                </li>
                <li>
                  <Icon name="book-open" />
                  {course.lessons} bài học
                </li>
              </ul>
              <Button to={'/instructor/courses/' + courseId + '/lessons'} variant="secondary">
                Soạn bài học
              </Button>
              <Button
                onClick={() => setPublish(true)}
                disabled={course.status === 'published' || course.lessons === 0}
              >
                {course.status === 'published' ? 'Đã công khai' : 'Xuất bản khóa học'}
              </Button>
              {course.lessons === 0 && <small>Thêm ít nhất một bài học trước khi xuất bản.</small>}
              <div className="actions">
                {course.status === 'hidden' ? (
                  <Button variant="secondary" onClick={() => setVisibility('published')}>
                    Hiện lại khóa học
                  </Button>
                ) : (
                  course.status === 'published' && (
                    <Button variant="secondary" onClick={() => setVisibility('hidden')}>
                      Ẩn khóa học
                    </Button>
                  )
                )}
                <Button variant="ghost" onClick={() => setRemoving(true)}>
                  Xóa khóa học
                </Button>
              </div>
            </>
          )}
          {isNew && (
            <Notice title="Bắt đầu bằng bản nháp">Lưu thông tin để thêm bài học và câu hỏi.</Notice>
          )}
        </Card>
      </div>
      <Modal open={publish} title="Xuất bản khóa học?" onClose={() => setPublish(false)}>
        <p>Khóa học “{course?.title}” sẽ xuất hiện trong trang Khám phá của học viên.</p>
        <div className="actions">
          <Button variant="secondary" onClick={() => setPublish(false)}>
            Kiểm tra thêm
          </Button>
          <Button onClick={confirmPublish}>Xác nhận xuất bản</Button>
        </div>
      </Modal>
      <Modal open={removing} title="Xóa khóa học?" onClose={() => setRemoving(false)}>
        <p>
          Khóa học “{course?.title}” cùng toàn bộ bài học, quiz và bài tập sẽ bị xóa vĩnh viễn. Khóa đã
          có học viên đăng ký thì không xóa được — hãy dùng “Ẩn khóa học” để giữ lịch sử học tập.
        </p>
        <div className="actions">
          <Button variant="secondary" onClick={() => setRemoving(false)}>
            Hủy
          </Button>
          <Button variant="danger" onClick={confirmRemove}>Xóa vĩnh viễn</Button>
        </div>
      </Modal>
    </>
  );
}

export function LessonEditor() {
  const { courseId } = useParams();
  const { state, notify, refresh } = useStore();
  const course = state.courses.find((c) => c.id === courseId);
  const detail = useRemote(() => coursesApi.detail(courseId), [courseId, course?.lessons]);
  const [selected, setSelected] = useState(1);
  const [pending, setPending] = useState(false);
  if (!course)
    return (
      <Empty
        title="Không tìm thấy khóa học"
        action={<Button to="/instructor/courses">Về danh sách</Button>}
      />
    );
  const lessons = detail.data?.lessonList?.length ? detail.data.lessonList : getLessons(course);
  const current = lessons.find((l) => l.id === selected) || lessons[0];
  async function addLesson() {
    if (pending) return;
    setPending(true);
    try {
      const lesson = await coursesApi.addLesson(courseId, {
        title: 'Bài học mới ' + (lessons.length + 1),
        minutes: 15,
      });
      await refresh('courses');
      detail.reload();
      setSelected(lesson.id);
      notify('Đã thêm bài học. Học viên đã đăng ký sẽ nhận thông báo khi khóa đang công khai.');
    } catch (err) {
      notify(err.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <BackLink to="/instructor/courses">Khóa học của tôi</BackLink>
      <Heading title="Soạn bài học" description={course.title} />
      <EditorNav id={courseId} />
      <div className="editor-layout">
        <Card className="editor-outline">
          <h2>Nội dung khóa học</h2>
          {lessons.map((lesson) => (
            <button
              className={current?.id === lesson.id ? 'selected' : ''}
              onClick={() => setSelected(lesson.id)}
              key={lesson.id}
            >
              <span>{lesson.id.toString().padStart(2, '0')}</span>
              {lesson.title}
            </button>
          ))}
          <Button variant="secondary" onClick={addLesson} icon="plus" disabled={pending}>
            Thêm bài học
          </Button>
        </Card>
        <RemoteState loading={detail.loading && !detail.data} error={detail.error} onRetry={detail.reload}>
          {current && (
            <LessonForm
              key={current.id + '-' + (detail.data ? 'loaded' : 'local')}
              course={course}
              lesson={current}
              onSaved={() => {
                detail.reload();
                void refresh('courses');
              }}
            />
          )}
        </RemoteState>
      </div>
    </>
  );
}

function LessonForm({ course, lesson, onSaved }) {
  const { state, notify } = useStore();
  const [title, setTitle] = useState(lesson.title);
  const [body, setBody] = useState(lesson.body || '');
  const [videoUrl, setVideoUrl] = useState(lesson.videoUrl || '');
  const [videoName, setVideoName] = useState(lesson.videoUrl ? 'Video đã tải lên' : '');
  const [materials, setMaterials] = useState(lesson.materials || []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useFormError();
  async function uploadMaterials(event) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    const invalid = files.find(
      (f) => !/\.(txt|pdf|docx?|pptx?)$/i.test(f.name) || f.size > 30 * 1024 * 1024 || !f.size,
    );
    if (invalid)
      return setError(`"${invalid.name}": chỉ nhận TXT, PDF, DOC, DOCX, PPT, PPTX, tối đa 30 MB.`);
    setPending(true);
    setError('');
    try {
      const added = [];
      for (const file of files) {
        const stored = await uploadFile(file, 'lesson-material');
        added.push({ name: file.name, url: stored.url, size: stored.size });
      }
      setMaterials((list) => [...list, ...added]);
      notify(`Đã tải ${added.length} tài liệu lên. Nhấn "Lưu bài học" để gắn vào bài.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(mp4|webm)$/i.test(file.name) || file.size > 100 * 1024 * 1024 || !file.size)
      return setError('Chọn tệp MP4 hoặc WebM hợp lệ, tối đa 100 MB.');
    setPending(true);
    setError('');
    try {
      const stored = await uploadFile(file, 'lesson-video');
      setVideoUrl(stored.url);
      setVideoName(file.name);
      notify('Đã tải video lên. Nhấn "Lưu bài học" để gắn vào bài.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (!title.trim() || pending) return;
    setPending(true);
    try {
      await coursesApi.updateLesson(course.id, lesson.id, {
        title: title.trim(),
        body: body.trim(),
        videoUrl: videoUrl || null,
        materials,
      });
      notify('Đã lưu bài học.');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  const posts = state.discussions.filter(
    (item) => item.courseId === course.id && item.lessonId === lesson.id,
  );
  return (
    <Card>
      <form className="stack" onSubmit={save}>
        <Field
          label="Tên bài học"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          minLength="2"
          maxLength="150"
        />
        <label className="upload-zone">
          <Icon name="upload" />
          <strong>{videoName || 'Chọn video bài học'}</strong>
          <span>MP4, WebM · tối đa 100 MB · lưu trên máy chủ</span>
          <input
            type="file"
            accept="video/mp4,video/webm"
            aria-label="Video bài học"
            onChange={upload}
          />
        </label>
        {videoUrl && (
          <Button variant="ghost" onClick={() => { setVideoUrl(''); setVideoName(''); }}>
            Gỡ video khỏi bài
          </Button>
        )}
        <label className="upload-zone">
          <Icon name="upload" />
          <strong>Thêm tài liệu cho học viên tải về</strong>
          <span>TXT, PDF, DOC, DOCX, PPT, PPTX · tối đa 30 MB mỗi tệp · chọn được nhiều tệp</span>
          <input
            type="file"
            multiple
            accept=".txt,.pdf,.doc,.docx,.ppt,.pptx"
            aria-label="Tài liệu bài học"
            onChange={uploadMaterials}
          />
        </label>
        {materials.length > 0 && (
          <ul className="material-list">
            {materials.map((m, i) => (
              <li key={m.url}>
                <Icon name="file-text" />
                <span>{m.name}</span>
                <Button
                  variant="ghost"
                  aria-label={'Gỡ ' + m.name}
                  onClick={() => setMaterials(materials.filter((_, j) => j !== i))}
                >
                  Gỡ
                </Button>
              </li>
            ))}
          </ul>
        )}
        <FormError error={error} />
        <Field
          label="Nội dung bài học"
          as="textarea"
          rows="12"
          maxLength="10000"
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <Button type="submit" disabled={pending}>
          {pending ? 'Đang lưu…' : 'Lưu bài học'}
        </Button>
      </form>
      <h2>Thảo luận bài học</h2>
      {posts.map((item) => (
        <DiscussionReply key={item.id} item={item} />
      ))}
      {!posts.length && <p>Chưa có câu hỏi cho bài học này.</p>}
    </Card>
  );
}

function DiscussionReply({ item }) {
  const { notify, refresh } = useStore();
  const [reply, setReply] = useState(item.reply || '');
  const [pending, setPending] = useState(false);
  async function save(event) {
    event.preventDefault();
    if (!reply.trim() || pending) return;
    setPending(true);
    try {
      await staffApi.reply(item.id, reply.trim());
      await refresh('discussions');
      notify('Đã gửi phản hồi cho học viên.');
    } catch (err) {
      notify(err.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="discussion stack" onSubmit={save}>
      <div className="split">
        <strong>{item.name}</strong>
        <small>{formatDate(item.createdAt)}</small>
      </div>
      <p>{item.text}</p>
      <Field
        label="Trả lời học viên"
        as="textarea"
        rows="3"
        required
        maxLength="2000"
        value={reply}
        onChange={(event) => setReply(event.target.value)}
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        {item.reply ? 'Cập nhật phản hồi' : 'Gửi phản hồi'}
      </Button>
    </form>
  );
}

export function InstructorDiscussions() {
  const { state } = useStore();
  const [filter, setFilter] = useState('open');
  const courseTitle = new Map(state.courses.map((c) => [c.id, c.title]));
  const items = state.discussions.filter((d) => (filter === 'open' ? !d.reply : true));
  return (
    <>
      <Heading
        title="Câu hỏi của học viên"
        description="Trả lời câu hỏi trong các bài học bạn phụ trách."
      />
      <Field
        label="Hiển thị"
        as="select"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      >
        <option value="open">Chưa trả lời</option>
        <option value="all">Tất cả</option>
      </Field>
      <div className="stack">
        {items.map((item) => (
          <Card key={item.id}>
            <Badge tone={item.reply ? 'success' : 'warning'}>
              {courseTitle.get(item.courseId) || item.courseId} · Bài {item.lessonId}
            </Badge>
            <DiscussionReply item={item} />
          </Card>
        ))}
        {!items.length && (
          <Empty title="Không có câu hỏi cần trả lời" icon="message-circle" />
        )}
      </div>
    </>
  );
}

// Lesson quiz (per lesson, answers stay on the server) + the course writing assignment.
export function AssessmentEditor() {
  const { courseId } = useParams();
  const { state } = useStore();
  const course = state.courses.find((c) => c.id === courseId);
  const [lessonId, setLessonId] = useState(1);
  if (!course)
    return (
      <Empty
        title="Không tìm thấy khóa học"
        action={<Button to="/instructor/courses">Về danh sách</Button>}
      />
    );
  const lessons = getLessons(course);
  return (
    <>
      <Heading title="Soạn quiz và bài tập" description={course.title} />
      <EditorNav id={courseId} />
      <div className="two-column">
        <Card>
          <Field
            label="Bài học"
            as="select"
            value={lessonId}
            onChange={(event) => setLessonId(Number(event.target.value))}
          >
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                Bài {l.id} · {l.title}
              </option>
            ))}
          </Field>
          <QuizEditor key={lessonId} courseId={courseId} lessonId={lessonId} />
        </Card>
        <AssignmentEditorCard courseId={courseId} />
      </div>
    </>
  );
}

function QuizEditor({ courseId, lessonId }) {
  const { notify } = useStore();
  const remote = useRemote(
    () => assessmentsApi.questionsForEditing(courseId, lessonId),
    [courseId, lessonId],
  );
  const [questions, setQuestions] = useState(null);
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useFormError();
  if (!questions && !remote.data)
    return <RemoteState loading={remote.loading} error={remote.error} onRetry={remote.reload} />;
  // A lesson without a quiz starts with one empty question ("Câu 1"); more are added one by one.
  const list = questions || (remote.data.length ? remote.data : [newQuestion()]);
  const isNew = !questions && !remote.data.length;
  const question = list[index] || list[0];
  function patch(change) {
    setQuestions(list.map((q, i) => (i === index ? { ...q, ...change } : q)));
  }
  async function save(event) {
    event.preventDefault();
    const invalid = list.findIndex(
      (q) => !q.prompt.trim() || q.options.some((option) => !option.trim()),
    );
    if (invalid >= 0) {
      setIndex(invalid);
      return setError('Điền câu hỏi và đủ bốn đáp án trước khi lưu.');
    }
    setPending(true);
    try {
      const saved = await assessmentsApi.saveQuestions(courseId, lessonId, list);
      setQuestions(saved);
      setError('');
      notify('Đã lưu ' + saved.length + ' câu hỏi cho bài ' + lessonId + '.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="stack" onSubmit={save}>
      {isNew && (
        <p className="small">
          Bài này chưa có quiz. Soạn câu 1, bấm “Thêm câu hỏi” để thêm câu tiếp theo, rồi lưu.
        </p>
      )}
      <Field
        label={'Câu hỏi đang chỉnh sửa (' + list.length + ' câu)'}
        as="select"
        value={index}
        onChange={(event) => setIndex(Number(event.target.value))}
      >
        {list.map((q, i) => (
          <option key={q.id || i} value={i}>
            Câu {i + 1}
          </option>
        ))}
      </Field>
      <Field
        label="Nội dung câu hỏi"
        as="textarea"
        rows="2"
        value={question.prompt}
        onChange={(event) => patch({ prompt: event.target.value })}
        required
      />
      <fieldset className="answer-editor">
        <legend>Đáp án · Chọn đáp án đúng</legend>
        {question.options.map((option, i) => (
          <div key={i}>
            <input
              type="radio"
              aria-label={'Đáp án đúng ' + String.fromCharCode(65 + i)}
              name="correct"
              checked={question.answer === i}
              onChange={() => patch({ answer: i })}
            />
            <Field
              label={'Đáp án ' + String.fromCharCode(65 + i)}
              required
              value={option}
              onChange={(event) =>
                patch({
                  options: question.options.map((value, j) =>
                    j === i ? event.target.value : value,
                  ),
                })
              }
            />
          </div>
        ))}
      </fieldset>
      <Field
        label="Giải thích đáp án"
        as="textarea"
        rows="3"
        value={question.explanation}
        onChange={(event) => patch({ explanation: event.target.value })}
      />
      <FormError error={error} />
      <div className="actions">
        <Button type="submit" disabled={pending}>
          Lưu quiz của bài
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setQuestions([...list, newQuestion()]);
            setIndex(list.length);
          }}
        >
          Thêm câu hỏi
        </Button>
        <Button
          variant="ghost"
          disabled={list.length <= 1}
          onClick={() => {
            setQuestions(list.filter((_, i) => i !== index));
            setIndex(Math.max(0, index - 1));
          }}
        >
          Xóa câu này
        </Button>
      </div>
    </form>
  );
}

function newQuestion() {
  return { prompt: '', options: ['', '', '', ''], answer: 0, explanation: '' };
}

function toLocalInput(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AssignmentEditorCard({ courseId }) {
  const { notify } = useStore();
  const remote = useRemote(() => assessmentsApi.assignment(courseId), [courseId]);
  const [form, setForm] = useState(null);
  const [pending, setPending] = useState(false);
  const loaded = !remote.loading && !remote.error;
  // No task yet (the default for non-writing and new courses): start from an empty form.
  const exists = Boolean(remote.data);
  const current =
    form ||
    (loaded &&
      (exists
        ? { title: remote.data.title, prompt: remote.data.prompt, due: toLocalInput(remote.data.due) }
        : { title: '', prompt: '', due: '' }));
  async function save(event) {
    event.preventDefault();
    if (!current.title.trim() || !current.prompt.trim() || pending) return;
    setPending(true);
    try {
      await assessmentsApi.saveAssignment(courseId, {
        title: current.title.trim(),
        prompt: current.prompt.trim(),
        // datetime-local has no timezone: convert from the browser's local time to ISO (UTC).
        due: current.due ? new Date(current.due).toISOString() : null,
      });
      notify(
        exists
          ? 'Đã cập nhật bài tập viết và thông báo cho học viên.'
          : 'Đã thêm bài tập viết và thông báo cho học viên đã đăng ký.',
      );
      remote.reload();
    } catch (err) {
      notify(err.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <Card>
      <Icon name="file-text" />
      <h2>Bài tập tự luận</h2>
      {!current ? (
        <RemoteState loading={remote.loading} error={remote.error} onRetry={remote.reload} />
      ) : (
        <form className="stack" onSubmit={save}>
          {!exists && (
            <p className="small">
              Khóa này chưa có bài tập viết. Chỉ thêm khi cần; học viên đã đăng ký sẽ nhận được
              thông báo.
            </p>
          )}
          <Field
            label="Tên bài tập"
            value={current.title}
            required
            maxLength="100"
            onChange={(event) => setForm({ ...current, title: event.target.value })}
          />
          <Field
            label="Đề bài"
            as="textarea"
            rows="5"
            value={current.prompt}
            required
            maxLength="2000"
            onChange={(event) => setForm({ ...current, prompt: event.target.value })}
          />
          <Field
            label="Hạn nộp bài"
            type="datetime-local"
            value={current.due}
            onChange={(event) => setForm({ ...current, due: event.target.value })}
          />
          <Badge>Nộp tệp PDF / DOCX · 100–150 từ</Badge>
          <Button type="submit" variant="secondary" disabled={pending}>
            {exists ? 'Lưu thay đổi' : 'Thêm bài tập viết'}
          </Button>
        </form>
      )}
      <Button to="/instructor/submissions" variant="ghost">
        Xem và chấm bài nộp
      </Button>
    </Card>
  );
}

export function Submissions() {
  const { state } = useStore();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const rows = state.submissions.filter(
    (s) =>
      (!status || s.status === status) &&
      normalizeSearch(s.name + ' ' + s.title).includes(normalizeSearch(search)),
  );
  return (
    <>
      <Heading
        title="Bài nộp cần chấm"
        description="Phản hồi kịp thời để học viên tiếp tục tiến bộ."
      />
      <div className="catalog-filters">
        <Field
          label="Tìm học viên hoặc bài tập"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          type="search"
          placeholder="Tên học viên, bài tập…"
        />
        <Field
          label="Trạng thái"
          as="select"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ chấm</option>
          <option value="graded">Đã chấm</option>
        </Field>
      </div>
      <DataTable
        caption="Danh sách bài nộp"
        rows={rows}
        columns={[
          { key: 'name', label: 'Học viên', render: (row) => <strong>{row.name}</strong> },
          { key: 'title', label: 'Bài tập' },
          {
            key: 'createdAt',
            label: 'Thời gian nộp',
            render: (row) => formatDate(row.createdAt) + (row.late ? ' · muộn' : ''),
          },
          {
            key: 'status',
            label: 'Trạng thái',
            render: (row) => (
              <Badge tone={row.status === 'graded' ? 'success' : 'warning'}>
                {row.status === 'graded'
                  ? 'Đã chấm · ' + row.score + '/10'
                  : row.hasDraft
                    ? 'Có điểm nháp'
                    : 'Chờ chấm'}
              </Badge>
            ),
          },
          {
            key: 'action',
            label: 'Thao tác',
            render: (row) => (
              <Button variant="ghost" to={'/instructor/submissions/' + row.id}>
                {row.status === 'graded' ? 'Xem bài' : 'Chấm bài'}
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}

export function Grading() {
  const { submissionId } = useParams();
  const { state, notify, refresh } = useStore();
  const submission = state.submissions.find((s) => s.id === submissionId);
  const [score, setScore] = useState(submission?.draftScore ?? submission?.score ?? '');
  const [feedback, setFeedback] = useState(submission?.draftFeedback ?? submission?.feedback ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useFormError();
  if (!submission)
    return (
      <Empty
        title="Không tìm thấy bài nộp"
        action={<Button to="/instructor/submissions">Về danh sách</Button>}
      />
    );
  function valid() {
    if (
      String(score).trim() === '' ||
      !Number.isFinite(Number(score)) ||
      Number(score) < 0 ||
      Number(score) > 10
    ) {
      setError('Điểm phải nằm trong khoảng 0 đến 10.');
      return false;
    }
    return true;
  }
  async function send(status) {
    if (pending || !valid()) return;
    if (status === 'graded' && !feedback.trim())
      return setError('Thêm nhận xét để giúp học viên cải thiện.');
    setPending(true);
    try {
      await assessmentsApi.grade(submission.id, {
        score: Number(score),
        feedback: feedback.trim(),
        status,
      });
      await refresh('submissions');
      setError('');
      notify(
        status === 'draft'
          ? 'Đã lưu bản nháp. Điểm chưa được gửi cho học viên.'
          : 'Đã công bố điểm và gửi thông báo cho học viên.',
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Heading
        title={'Chấm bài: ' + submission.title}
        description={submission.name + ' · Nộp lúc ' + formatDate(submission.createdAt)}
      />
      <BackLink to="/instructor/submissions">Danh sách bài nộp</BackLink>
      <div className="two-column grading-columns">
        <Card>
          <div className="document-label">
            <Icon name="file-text" />
            <strong>{submission.filename || 'Bài làm dạng văn bản'}</strong>
          </div>
          {submission.fileUrl && (
            <Button
              variant="secondary"
              onClick={() =>
                openProtectedFile(submission.fileUrl, submission.filename).catch((err) =>
                  notify(err.message, 'danger'),
                )
              }
            >
              Mở tệp bài làm
            </Button>
          )}
          {submission.late && (
            <Notice tone="warning" title="Nộp muộn">
              Bài được nộp sau hạn của bài tập.
            </Notice>
          )}
          {submission.text && <p className="submission-text">{submission.text}</p>}
        </Card>
        <Card>
          <Badge tone={submission.status === 'graded' ? 'success' : 'warning'}>
            {submission.status === 'graded' ? 'ĐÃ CHẤM' : 'CHỜ CHẤM'}
          </Badge>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              send('graded');
            }}
          >
            <Field
              label="Điểm"
              type="number"
              min="0"
              max="10"
              step="0.1"
              required
              value={score}
              onChange={(event) => setScore(event.target.value)}
              help="Thang điểm: 10"
            />
            <Field
              label="Nhận xét cho học viên"
              as="textarea"
              rows="7"
              maxLength="2000"
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Điểm tốt và phần cần cải thiện…"
            />
            <FormError error={error} />
            <Button type="submit" disabled={pending}>
              Công bố điểm và gửi phản hồi
            </Button>
            <Button variant="secondary" disabled={pending} onClick={() => send('draft')}>
              Lưu nháp
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}

export function InstructorStudents() {
  const [courseId, setCourseId] = useState('');
  const [query, setQuery] = useState('');
  const remote = useRemote(() => staffApi.analytics(courseId), [courseId]);
  const data = remote.data;
  const rows = (data?.students || [])
    .filter((s) => normalizeSearch(s.name + ' ' + s.email).includes(normalizeSearch(query)))
    .map((s) => ({ ...s, id: s.userId }));
  const course = data?.courses.find((c) => c.id === data.courseId);
  return (
    <>
      <Heading
        title="Tiến độ học viên"
        description={(course?.title || 'Khóa học') + ' · Theo dõi để hỗ trợ đúng lúc.'}
      />
      <RemoteState loading={remote.loading && !data} error={remote.error} onRetry={remote.reload}>
        {data && (
          <>
            <div className="catalog-filters">
              <Field
                label="Khóa học"
                as="select"
                value={data.courseId || ''}
                onChange={(event) => setCourseId(event.target.value)}
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Field>
              <Field
                label="Tìm học viên"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nhập tên hoặc email…"
              />
            </div>
            <div className="metrics">
              <Metric label="Học viên đăng ký" value={data.students.length} />
              <Metric
                label="Đã hoàn thành"
                value={data.students.filter((s) => s.progress === 100).length}
              />
              <Metric
                label="Cần hỗ trợ"
                value={data.students.filter((s) => s.progress < 30).length}
                note="Tiến độ dưới 30%"
              />
            </div>
            <DataTable
              caption="Tiến độ học viên"
              rows={rows}
              empty="Chưa có học viên đăng ký khóa này."
              columns={[
                { key: 'name', label: 'Học viên', render: (row) => <strong>{row.name}</strong> },
                {
                  key: 'progress',
                  label: 'Tiến độ',
                  render: (row) => (
                    <Progress
                      value={row.progress}
                      label={row.completedLessons + ' / ' + row.totalLessons + ' bài'}
                    />
                  ),
                },
                {
                  key: 'quizAverage',
                  label: 'Điểm quiz TB',
                  render: (row) => (row.quizAverage === null ? '—' : row.quizAverage + ' / 10'),
                },
                { key: 'level', label: 'Trình độ' },
                {
                  key: 'lastActivity',
                  label: 'Hoạt động gần nhất',
                  render: (row) => formatDate(row.lastActivity),
                },
              ]}
            />
          </>
        )}
      </RemoteState>
    </>
  );
}