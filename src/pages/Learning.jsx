import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackLink,
  Badge,
  Button,
  Card,
  Choice,
  Empty,
  Field,
  Heading,
  Icon,
  Metric,
  Modal,
  Notice,
  Progress,
  Tabs,
} from '../components';
import { formatDate, getLessons, lessonCopy, validateUpload } from '../data';
import {
  assessmentsApi,
  coursesApi,
  fileUrl,
  learningApi,
  openProtectedFile,
  toPlacement,
  toQuizResult,
  uploadFile,
} from '../api';
import { useFormError, useStore } from '../store';
import { FormError } from '../feedback';
import { LessonOutline, RemoteState, useRemote } from './Student';
import { getLessonContent } from '../course-content';

function LessonSlides({ lesson, copy }) {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const slides = [
    { title: copy.en, text: copy.sub },
    { title: 'Remember', text: copy.body },
    { title: 'Let’s practise', text: copy.examples.join('\n') },
  ];
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSlide((previous) => (previous + 1) % slides.length), 8000);
    return () => clearInterval(timer);
  }, [playing, slides.length]);
  return (
    <>
      <div className="lesson-stage">
        <small>ENGLISH LEARNING · BÀI {lesson.id}</small>
        <h2>{slides[slide].title}</h2>
        <p>{slides[slide].text}</p>
      </div>
      <div className="player-controls">
        <Button
          variant="secondary"
          className="icon-button"
          aria-label={playing ? 'Tạm dừng bài giảng mẫu' : 'Phát bài giảng mẫu'}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <span aria-hidden="true">Ⅱ</span> : <Icon name="play" />}
        </Button>
        <span>
          Slide {slide + 1} / {slides.length}
        </span>
        <div className="slide-dots">
          {slides.map((item, index) => (
            <button
              key={item.title}
              className={index === slide ? 'active' : ''}
              aria-label={'Xem slide ' + (index + 1)}
              aria-pressed={slide === index}
              onClick={() => {
                setSlide(index);
                setPlaying(false);
              }}
            />
          ))}
        </div>
        <small>Bài giảng mẫu</small>
      </div>
    </>
  );
}

// Lesson content: static teaching package (course-content.js) when available, otherwise the lesson
// body/video saved by the instructor through the API.
export function Lesson() {
  const { courseId, lessonId } = useParams();
  const { state, notify, refresh } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState('materials');
  const [question, setQuestion] = useState('');
  const [report, setReport] = useState(null);
  const [reason, setReason] = useState('Nội dung không liên quan');
  const [pending, setPending] = useState(false);
  const course = state.courses.find((c) => c.id === courseId && c.status === 'published');
  const lesson = course && getLessons(course).find((l) => l.id === Number(lessonId));
  const enrolled = state.enrolled.includes(courseId);
  const detail = useRemote(() => coursesApi.detail(courseId), [courseId]);
  // Only courses with a writing task (the writing courses, or one an instructor added) show it.
  const writingTask = useRemote(() => assessmentsApi.assignment(courseId), [courseId]);
  const discussions = useRemote(
    () => (enrolled && lesson ? learningApi.discussions(courseId, lesson.id) : Promise.resolve([])),
    [courseId, lessonId, enrolled],
  );
  if (!course || !lesson)
    return (
      <Empty
        title="Không tìm thấy bài học"
        description="Hãy chọn một bài trong khóa học của bạn."
        action={<Button to="/my-courses">Khóa học của tôi</Button>}
      />
    );
  if (!enrolled)
    return (
      <Empty
        title="Đăng ký để bắt đầu học"
        description={'Bài học này thuộc khóa ' + course.title + '.'}
        action={<Button to={'/courses/' + courseId}>Xem khóa học</Button>}
      />
    );
  const saved = detail.data?.lessonList?.find((l) => l.id === lesson.id);
  const staticCopy =
    getLessonContent(courseId, lesson.id) ||
    (course.id === 'foundations' && lessonCopy[lesson.id] ? lessonCopy[lesson.id] : null);
  const copy = staticCopy || {
    en: saved?.title || lesson.title,
    sub: 'Learn. Practise. Grow.',
    body: saved?.body || '',
    examples: [],
  };
  const videoSrc = saved?.videoUrl ? fileUrl(saved.videoUrl) : '';
  const materials = saved?.materials || [];
  const done = state.completed[courseId]?.includes(lesson.id);

  async function complete() {
    if (pending) return;
    setPending(true);
    try {
      await learningApi.complete(courseId, lesson.id);
      await refresh('progress');
      notify('Đã ghi nhận hoàn thành bài học.');
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }

  async function ask(event) {
    event.preventDefault();
    if (!question.trim() || pending) return;
    setPending(true);
    try {
      await learningApi.ask(courseId, lesson.id, question.trim());
      setQuestion('');
      discussions.reload();
      notify('Câu hỏi đã được gửi tới giảng viên.');
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
    }
  }
  async function sendReport(event) {
    event.preventDefault();
    try {
      await learningApi.report({
        title: reason,
        context: 'Thảo luận tại ' + lesson.title,
        content: report.text,
        postId: report.id,
      });
      setReport(null);
      notify('Đã gửi báo cáo để quản trị viên xem xét.');
    } catch (error) {
      notify(error.message, 'danger');
    }
  }
  const posts = discussions.data || [];
  return (
    <>
      <BackLink to={'/courses/' + courseId}>{course.title}</BackLink>
      <Heading title={lesson.title} description={'Bài ' + lesson.id + ' · ' + course.title} />
      <div className="two-column learning-columns">
        <div className="stack">
          {videoSrc && (
            <video className="lesson-video" src={videoSrc} controls preload="metadata">
              <track kind="captions" label="Phụ đề chưa được cung cấp" />
            </video>
          )}
          {!videoSrc && (
            <LessonSlides
              key={courseId + lesson.id}
              lesson={lesson}
              copy={{ ...copy, examples: copy.examples?.length ? copy.examples : [copy.sub] }}
            />
          )}
          <Tabs
            items={[
              { value: 'materials', label: 'Tài liệu' },
              { value: 'discussion', label: 'Thảo luận' + (posts.length ? ` (${posts.length})` : '') },
              { value: 'practice', label: 'Bài tập' },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'materials' && (
            <Card>
              <h2>Tài liệu bài học</h2>
              {materials.map((m) => (
                <a
                  key={m.url}
                  className="document-link"
                  href={fileUrl(m.url)}
                  download={m.name}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Icon name="file-text" />
                  {m.name}
                  <Icon name="arrow-right" />
                </a>
              ))}
              {copy.body && <p className="pre-line">{copy.body}</p>}
              {copy.objectives && (
                <ul>
                  {copy.objectives.map((objective) => (
                    <li key={objective}>{objective}</li>
                  ))}
                </ul>
              )}
              {copy.examples?.length > 0 && (
                <ul className="example-list">
                  {copy.examples.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
              {copy.practice && (
                <p>
                  <strong>Practice: </strong>
                  {copy.practice}
                </p>
              )}
              {copy.worksheet && (
                <a className="document-link" href={copy.worksheet} target="_blank" rel="noreferrer">
                  Open printable worksheet and answer key
                </a>
              )}
              <div className="actions">
                <Button
                  onClick={complete}
                  disabled={done || pending}
                  icon={done ? 'circle-check' : 'check'}
                >
                  {done ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}
                </Button>
                <Button variant="secondary" to={'/quiz/' + courseId + '/' + lesson.id}>
                  Làm bài kiểm tra
                </Button>
              </div>
              {lesson.id < course.lessons && (
                <Button to={'/learn/' + courseId + '/' + (lesson.id + 1)} variant="ghost">
                  Bài tiếp theo
                  <Icon name="arrow-right" />
                </Button>
              )}
            </Card>
          )}
          {tab === 'discussion' && (
            <Card>
              <h2>Thảo luận bài học</h2>
              <RemoteState
                loading={discussions.loading && !discussions.data}
                error={discussions.error}
                onRetry={discussions.reload}
              >
                {posts.map((item) => (
                  <article key={item.id} className="discussion">
                    <div className="split">
                      <strong>{item.name}</strong>
                      <button className="text-link" onClick={() => setReport(item)}>
                        Báo cáo
                      </button>
                    </div>
                    <p>{item.text}</p>
                    {item.reply ? (
                      <div className="teacher-reply">
                        <Badge>Giảng viên · {item.replyBy || course.teacher}</Badge>
                        <p>{item.reply}</p>
                      </div>
                    ) : (
                      <small>Đang chờ giảng viên phản hồi</small>
                    )}
                  </article>
                ))}
                {!posts.length && <p>Hãy là người đầu tiên đặt câu hỏi về bài học này.</p>}
              </RemoteState>
              <form className="stack" onSubmit={ask}>
                <Field
                  as="textarea"
                  label="Câu hỏi của bạn"
                  rows="3"
                  required
                  maxLength="1000"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Bạn muốn hiểu rõ phần nào?"
                />
                <Button type="submit" disabled={!question.trim() || pending}>
                  Gửi câu hỏi
                </Button>
              </form>
            </Card>
          )}
          {tab === 'practice' && (
            <Card>
              <h2>Áp dụng kiến thức</h2>
              <p>
                {writingTask.data
                  ? 'Luyện tập với câu hỏi trắc nghiệm và bài tập viết thực hành.'
                  : 'Luyện tập với câu hỏi trắc nghiệm của bài học.'}
              </p>
              <Button to={'/quiz/' + courseId + '/' + lesson.id}>Làm quiz của bài này</Button>
              {writingTask.data && (
                <Button to={'/assignments/' + courseId} variant="secondary">
                  Bài tập viết của khóa
                </Button>
              )}
            </Card>
          )}
        </div>
        <LessonOutline
          course={course}
          activeId={lesson.id}
          onSelect={(id) => navigate('/learn/' + courseId + '/' + id)}
        />
      </div>
      <Modal open={Boolean(report)} title="Báo cáo nội dung" onClose={() => setReport(null)}>
        <form className="stack" onSubmit={sendReport}>
          <Field
            label="Lý do báo cáo"
            as="select"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            {[
              'Nội dung không liên quan',
              'Quảng cáo ngoài khóa học',
              'Nội dung không phù hợp',
              'Thông tin chưa chính xác',
            ].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </Field>
          <p>Quản trị viên sẽ xem ngữ cảnh trước khi xử lý.</p>
          <Button type="submit">Gửi báo cáo</Button>
        </form>
      </Modal>
    </>
  );
}

// Questions come from the API WITHOUT answers; the server grades and returns the review.
export function Quiz({ placement = false }) {
  const { courseId = 'placement', lessonId = '0' } = useParams();
  const { state, update, notify, refresh } = useStore();
  const navigate = useNavigate();
  const key = courseId + '-' + lessonId;
  const course = state.courses.find((c) => c.id === courseId);
  const remote = useRemote(
    () => (placement ? assessmentsApi.placement() : assessmentsApi.lessonQuiz(courseId, lessonId)),
    [placement, courseId, lessonId],
  );
  const questions = remote.data?.questions || [];
  const answers = (placement ? state.placementDraft : state.quizDrafts[key]) || {};
  const [index, setIndex] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const question = questions[index];
  const answered = questions.filter((q) => answers[q.id] !== undefined).length;
  if (
    !placement &&
    (!course ||
      course.status !== 'published' ||
      !state.enrolled.includes(courseId) ||
      !getLessons(course).some((l) => l.id === Number(lessonId)))
  )
    return (
      <Empty
        title="Bài kiểm tra chưa sẵn sàng"
        description="Chọn bài học trong khóa đã đăng ký để luyện tập."
        action={<Button to="/my-courses">Khóa học của tôi</Button>}
      />
    );
  if (remote.loading || remote.error)
    return <RemoteState loading={remote.loading} error={remote.error} onRetry={remote.reload} />;
  if (!question)
    return (
      <Empty
        title="Chưa có câu hỏi kiểm tra"
        description="Bài kiểm tra hiện chưa có câu hỏi nào."
        action={
          <Button to={placement ? '/placement' : `/learn/${courseId}/${lessonId}`}>Quay lại</Button>
        }
      />
    );
  function select(value) {
    update((previous) =>
      placement
        ? { placementDraft: { ...previous.placementDraft, [question.id]: value } }
        : {
            quizDrafts: {
              ...previous.quizDrafts,
              [key]: { ...previous.quizDrafts[key], [question.id]: value },
            },
          },
    );
  }
  async function submit() {
    if (pending) return;
    setPending(true);
    try {
      if (placement) {
        const result = await assessmentsApi.submitPlacement(answers);
        update((previous) => ({
          placement: toPlacement({ ...result, answers }, result.details),
          placementDraft: {},
          profile: { ...previous.profile, level: result.level },
        }));
        navigate('/placement/result');
        notify('Đã nộp bài. Trình độ của bạn: ' + result.level);
      } else {
        const result = await assessmentsApi.submitLessonQuiz(courseId, lessonId, answers);
        const lessonTitle = getLessons(course).find((l) => l.id === Number(lessonId))?.title;
        update((previous) => ({
          quizResults: {
            ...previous.quizResults,
            [key]: toQuizResult({ ...result, id: key, courseId, lessonId }, lessonTitle + ' · Quiz'),
          },
          quizDrafts: { ...previous.quizDrafts, [key]: {} },
        }));
        await refresh('progress');
        navigate('/quiz/' + courseId + '/' + lessonId + '/result');
        notify(
          result.passed
            ? 'Đã nộp bài, đạt yêu cầu và tự động hoàn thành bài học!'
            : 'Đã nộp bài và lưu kết quả của bạn.',
        );
      }
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setPending(false);
      setConfirm(false);
    }
  }
  return (
    <>
      <Heading
        title={placement ? 'Kiểm tra đầu vào' : 'Luyện tập'}
        description={
          placement
            ? 'Cùng tìm điểm bắt đầu phù hợp với bạn.'
            : (course?.title || '') + ' · Bài ' + lessonId
        }
      />
      <Progress
        value={Math.round((answered / questions.length) * 100)}
        label={'Đã trả lời ' + answered + ' / ' + questions.length + ' câu'}
      />
      <Card className="quiz-card">
        <Badge>
          {placement ? 'KIỂM TRA ĐẦU VÀO' : 'LUYỆN TẬP'} · Câu {index + 1} / {questions.length}
          {placement && question.band ? ' · Mức ' + question.band : ''}
        </Badge>
        <fieldset className="choice-list">
          <legend>
            <h2>{question.prompt}</h2>
            <p>Chọn một đáp án đúng.</p>
          </legend>
          {question.options.map((option, i) => (
            <Choice
              key={i}
              name={question.id}
              value={i}
              selected={answers[question.id] === i}
              onChange={() => select(i)}
              letter={String.fromCharCode(65 + i)}
            >
              {option}
            </Choice>
          ))}
        </fieldset>
      </Card>
      <div className="split">
        <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          Câu trước
        </Button>
        {index < questions.length - 1 ? (
          <Button onClick={() => setIndex(index + 1)}>
            Câu tiếp theo
            <Icon name="arrow-right" />
          </Button>
        ) : (
          <Button onClick={() => setConfirm(true)}>Nộp bài</Button>
        )}
      </div>
      <div className="question-pagination" aria-label="Chuyển câu hỏi">
        {questions.map((q, i) => (
          <button
            key={q.id}
            className={
              (index === i ? 'current ' : '') + (answers[q.id] !== undefined ? 'answered' : '')
            }
            aria-label={
              'Câu ' + (i + 1) + (answers[q.id] !== undefined ? ', đã trả lời' : ', chưa trả lời')
            }
            aria-current={i === index ? 'step' : undefined}
            onClick={() => setIndex(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <small>Câu trả lời được giữ trên trình duyệt khi bạn chuyển câu. Máy chủ chấm điểm khi nộp.</small>
      <Modal open={confirm} title="Nộp bài kiểm tra?" onClose={() => setConfirm(false)}>
        <p>
          Bạn đã trả lời {answered} / {questions.length} câu.{' '}
          {answered < questions.length
            ? 'Các câu chưa trả lời sẽ được tính là chưa đúng.'
            : 'Bạn có thể xem giải thích sau khi nộp.'}
        </p>
        <div className="actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Kiểm tra lại
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? 'Đang chấm…' : 'Xác nhận nộp bài'}
          </Button>
        </div>
      </Modal>
    </>
  );
}

const LEVEL_COPY = {
  B2: {
    title: 'Xuất sắc! Bạn đạt trình độ B2 (Nâng cao)',
    note: 'Trung cao cấp / Nâng cao',
    body: 'Với trình độ B2, bạn được miễn toàn bộ điều kiện tiên quyết.',
    next: 'Hệ thống ưu tiên các khóa Nâng cao và Luyện thi phù hợp mục tiêu của bạn.',
  },
  B1: {
    title: 'Rất tốt! Bạn đạt trình độ B1 (Trung cấp)',
    note: 'Trung cấp (Miễn tiên quyết cấp Cơ bản)',
    body: 'Với trình độ B1, bạn được miễn điều kiện tiên quyết cấp Cơ bản và có thể bắt đầu ngay các khóa Trung cấp.',
    next: 'Bạn không cần học lại khóa nền tảng; lộ trình đã được cập nhật.',
  },
  A2: {
    title: 'Khá tốt! Bạn đạt trình độ A2 (Sơ cấp)',
    note: 'Sơ cấp (Elementary)',
    body: 'Bạn đã có phản xạ ngữ pháp cơ bản. Lộ trình sẽ giúp bạn củng cố các kỹ năng còn yếu.',
    next: 'Bắt đầu với các khóa Cơ bản phù hợp mục tiêu, sau đó lên Trung cấp.',
  },
  A1: {
    title: 'Điểm khởi đầu! Trình độ A1 (Cơ bản)',
    note: 'Mới bắt đầu / Căn bản',
    body: 'Bạn nên bắt đầu từ các khóa nền tảng để xây dựng ngữ pháp và phát âm chuẩn từ đầu.',
    next: 'Bắt đầu với English Foundations, sau đó tiếp tục theo lộ trình được đề xuất.',
  },
};

export function QuizResult({ placement = false }) {
  const { courseId, lessonId } = useParams();
  const { state, update } = useStore();
  const key = courseId + '-' + lessonId;
  const result = placement ? state.placement : state.quizResults[key];
  const [review, setReview] = useState(false);
  const writingTask = useRemote(
    () => (placement ? Promise.resolve(null) : assessmentsApi.assignment(courseId)),
    [placement, courseId],
  );
  if (!result)
    return (
      <Empty
        title="Bạn chưa có kết quả"
        description="Hoàn thành bài kiểm tra để nhận kết quả và giải thích."
        action={
          <Button
            to={placement ? '/placement' : '/quiz/' + courseId + '/' + lessonId}
            onClick={() => update(placement ? { placementDraft: {} } : {})}
          >
            Bắt đầu kiểm tra
          </Button>
        }
      />
    );
  const total = result.total || 20;
  const correct = result.score;
  const percentage = result.percentage ?? Math.round((correct / total) * 100);
  const score10 = result.score10 ?? Math.round((correct / total) * 100) / 10;
  const level = result.level || state.profile?.level || 'A1';
  const copy = LEVEL_COPY[level] || LEVEL_COPY.A1;
  const strong = placement ? percentage >= 60 : percentage >= 70;
  const course = placement ? null : state.courses.find((c) => c.id === courseId);
  const lessonIds = course ? getLessons(course).map((l) => l.id) : [];
  const nextLessonId = lessonIds[lessonIds.indexOf(Number(lessonId)) + 1] || null;
  function reset() {
    update((previous) =>
      placement ? { placementDraft: {} } : { quizDrafts: { ...previous.quizDrafts, [key]: {} } },
    );
  }
  return (
    <>
      <Heading
        title={placement ? 'Kết quả kiểm tra đầu vào' : 'Bạn đã hoàn thành bài kiểm tra!'}
        description={
          placement
            ? 'Kết quả phân loại trình độ CEFR và đề xuất lộ trình học tập cá nhân hóa.'
            : 'Xem lại câu trả lời và tiếp tục tiến bộ.'
        }
      />
      {placement && (
        <div className="metrics" style={{ marginBottom: '1.5rem' }}>
          <Metric
            label="Mức điểm đạt được"
            value={`${score10} / 10`}
            note={`${correct} / ${total} câu trả lời đúng`}
          />
          <Metric
            label="Mức độ hoàn thành"
            value={`${percentage}%`}
            note={percentage >= 60 ? 'Đạt chuẩn năng lực mục tiêu' : 'Cần củng cố nền tảng thêm'}
          />
          <Metric label="Xếp loại trình độ" value={`CEFR ${level}`} note={copy.note} />
        </div>
      )}
      <Card className="result-card">
        <div className="score-circle">
          <strong>
            {placement ? `${percentage}%` : correct}
            <span>{placement ? '' : ` / ${total}`}</span>
          </strong>
          <small>{placement ? 'Mức hoàn thành' : 'Câu trả lời đúng'}</small>
        </div>
        <div>
          <Badge tone={strong ? 'success' : 'primary'}>
            {placement
              ? `XẾP LỚP: TRÌNH ĐỘ CEFR ${level}`
              : strong
                ? 'ĐẠT · BÀI HỌC ĐÃ HOÀN THÀNH'
                : 'CHƯA ĐẠT 70% · HÃY THỬ LẠI'}
          </Badge>
          <h2>{placement ? copy.title : strong ? 'Bạn đang tiến bộ rất tốt' : 'Củng cố nền tảng'}</h2>
          <p>
            {placement
              ? `Bạn đạt ${percentage}% (${score10}/10 điểm). ${copy.body}`
              : strong
                ? 'Bạn đã hiểu các cấu trúc chính. Hãy áp dụng kiến thức vào bài tập thực hành.'
                : 'Mỗi lần luyện tập giúp bạn hiểu rõ hơn. Xem lại giải thích rồi thử lại.'}
          </p>
        </div>
      </Card>
      {placement && result.bands && (
        <Card>
          <h2>Kết quả theo mức</h2>
          <p className="small">
            Đạt một mức khi đúng ít nhất 3/5 câu ở mức đó và ở tất cả các mức thấp hơn.
          </p>
          <div className="score-bars">
            {Object.entries(result.bands).map(([band, b]) => (
              <div className="score-bar" key={band}>
                <span>
                  {band} {b.passed ? '✓' : '✗'}
                </span>
                <span className="score-bar-track">
                  <span
                    className={'score-bar-fill ' + (b.passed ? '' : 'baseline')}
                    style={{ width: (b.correct / b.total) * 100 + '%' }}
                  />
                </span>
                <small>
                  {b.correct}/{b.total}
                </small>
              </div>
            ))}
          </div>
          {result.skills && (
            <>
              <h3>Theo kỹ năng</h3>
              <div className="score-bars">
                {Object.entries(result.skills).map(([skill, s]) => (
                  <div className="score-bar" key={skill}>
                    <span>{skill}</span>
                    <span className="score-bar-track">
                      <span className="score-bar-fill" style={{ width: (s.correct / s.total) * 100 + '%' }} />
                    </span>
                    <small>
                      {s.correct}/{s.total}
                    </small>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      )}
      {placement && (
        <Notice
          title={`Lộ trình phù hợp với trình độ ${level} đã sẵn sàng`}
          icon="route"
          tone={level === 'B2' || level === 'B1' ? 'success' : 'primary'}
        >
          {copy.next} Gợi ý khóa học cũng dùng điểm từng kỹ năng (ngữ pháp, từ vựng, đọc hiểu, viết)
          của bài kiểm tra này.
        </Notice>
      )}
            <div className="actions">
        {placement ? (
          <Button to="/path">Xem lộ trình của tôi</Button>
        ) : !strong ? (
          <Button to={'/learn/' + courseId + '/' + lessonId}>Ôn lại bài học</Button>
        ) : nextLessonId ? (
          <Button to={'/learn/' + courseId + '/' + nextLessonId}>
            Học bài tiếp theo
            <Icon name="arrow-right" />
          </Button>
        ) : writingTask.data ? (
          <Button to={'/assignments/' + courseId}>Làm bài viết cuối khóa</Button>
        ) : (
          <Button to="/my-courses">Về khóa học của tôi</Button>
        )}
        {!placement && (
          <Button variant="secondary" to={'/learn/' + courseId + '/' + lessonId}>
            Quay lại bài học
          </Button>
        )}
        {result.details && (
          <Button variant="secondary" onClick={() => setReview(!review)}>
            {review ? 'Thu gọn câu trả lời' : 'Xem lại câu trả lời'}
          </Button>
        )}
        <Button
          variant="ghost"
          to={placement ? '/placement/test' : '/quiz/' + courseId + '/' + lessonId}
          onClick={reset}
        >
          Làm lại
        </Button>
      </div>
      {review && result.details && (
        <div className="stack">
          {result.details.map((item, index) => (
            <Card key={item.questionId}>
              <div className="split">
                <h3>
                  Câu {index + 1}. {item.prompt}
                </h3>
                <Badge tone={item.isCorrect ? 'success' : 'danger'}>
                  {item.isCorrect ? 'Đúng' : 'Chưa đúng'}
                </Badge>
              </div>
              <p>
                Bạn chọn:{' '}
                {item.yourAnswer !== null && item.yourAnswer !== undefined
                  ? item.options[item.yourAnswer]
                  : 'Chưa trả lời'}
              </p>
              <Notice tone="success" title={'Đáp án: ' + item.options[item.correctAnswer]}>
                {item.explanation}
              </Notice>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

// Upload the file first (POST /api/files), then create the submission that references it.
export function Assignment() {
  const { courseId } = useParams();
  const { state, notify, refresh } = useStore();
  const [file, setFile] = useState(null);
  const [error, setError] = useFormError();
  const [note, setNote] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [pending, setPending] = useState(false);
  const remote = useRemote(() => assessmentsApi.assignment(courseId), [courseId]);
  const assignment = remote.data;
  const course = state.courses.find((c) => c.id === courseId && c.status === 'published');
  const submission = state.submissions.find((s) => s.courseId === courseId);
  if (!course || !state.enrolled.includes(courseId))
    return (
      <Empty
        title="Bài tập chưa sẵn sàng"
        description="Đăng ký khóa học để làm bài tập."
        action={<Button to="/courses">Khám phá khóa học</Button>}
      />
    );
  if (!assignment && (remote.loading || remote.error))
    return <RemoteState loading={remote.loading} error={remote.error} onRetry={remote.reload} />;
  if (!assignment)
    return (
      <Empty
        title="Khóa học này không có bài tập viết"
        description="Hoàn thành các bài học và quiz của khóa. Bạn sẽ nhận thông báo nếu giảng viên thêm bài tập viết."
        action={<Button to={'/courses/' + courseId}>Về trang khóa học</Button>}
      />
    );
  function select(event) {
    const next = event.target.files?.[0];
    const message = validateUpload(next);
    setError(message);
    setFile(message ? null : next);
  }
  async function submit(event) {
    event.preventDefault();
    const message = validateUpload(file);
    if (message) return setError(message);
    if (pending) return;
    setPending(true);
    try {
      const stored = await uploadFile(file, 'submission');
      await assessmentsApi.submitAssignment(courseId, assignment.id, {
        title: assignment.title,
        filename: stored.filename,
        fileUrl: stored.url,
        text: note,
      });
      await refresh('submissions');
      setFile(null);
      setNote('');
      setReplacing(false);
      notify('Đã nộp bài. Giảng viên sẽ chấm và phản hồi.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <BackLink to={'/courses/' + courseId}>{course.title}</BackLink>
      <Heading
        title={'Writing: ' + assignment.title}
        description={course.title + ' · Bài tập thực hành'}
      />
      <div className="two-column">
        <Card>
          <Badge>BÀI TẬP VIẾT</Badge>
          <h2>{assignment.title}</h2>
          <p>{assignment.prompt}</p>
          <h3>Yêu cầu</h3>
          <ul className="plain-list">
            <li>Độ dài: 100–150 từ</li>
            <li>Nộp tệp PDF hoặc DOCX, tối đa 10 MB</li>
            <li>Kiểm tra cách chia động từ và dấu câu</li>
          </ul>
          {assignment.due && (
            <div className="subtle-panel">
              <strong>Hạn nộp: {formatDate(assignment.due)}</strong>
              <p>Đánh giá: nội dung, ngữ pháp và từ vựng. Nộp sau hạn sẽ được đánh dấu nộp muộn.</p>
            </div>
          )}
        </Card>
        <Card>
          <h2>Bài làm của bạn</h2>
          {submission && !replacing ? (
            <>
              <Notice
                tone={submission.status === 'graded' ? 'success' : 'primary'}
                title={
                  submission.status === 'graded'
                    ? 'Bài tập đã được chấm'
                    : 'Đã nộp bài · Chờ chấm' + (submission.late ? ' (nộp muộn)' : '')
                }
              >
                {submission.filename} · {formatDate(submission.createdAt)}
              </Notice>
              {submission.fileUrl && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    openProtectedFile(submission.fileUrl, submission.filename).catch((err) =>
                      notify(err.message, 'danger'),
                    )
                  }
                >
                  Mở tệp đã nộp
                </Button>
              )}
              {submission.status === 'graded' && (
                <>
                  <div className="assignment-grade">
                    {submission.score}
                    <span> / 10</span>
                  </div>
                  <h3>Phản hồi từ giảng viên</h3>
                  <p>{submission.feedback}</p>
                </>
              )}
              <Button variant="secondary" onClick={() => setReplacing(true)}>
                Nộp lại bài
              </Button>
              <small>Nộp lại sẽ tạo một bài nộp mới để giảng viên chấm.</small>
            </>
          ) : (
            <form className="stack" onSubmit={submit}>
              <label className={'upload-zone ' + (file ? 'has-file' : '')}>
                <Icon name={file ? 'file-text' : 'upload'} />
                <strong>{file ? file.name : 'Chọn tệp để tải lên'}</strong>
                <span>
                  {file
                    ? (file.size / 1024).toFixed(1) + ' KB · Nhấn để chọn lại'
                    : 'PDF, DOCX · tối đa 10 MB'}
                </span>
                <input type="file" accept=".pdf,.docx" aria-label="Tệp bài làm" onChange={select} />
              </label>
              <FormError error={error} />
              <Field
                label="Ghi chú cho giảng viên (tùy chọn)"
                as="textarea"
                rows="4"
                maxLength="2000"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <Button type="submit" disabled={!file || pending}>
                {pending ? 'Đang tải lên…' : 'Nộp bài'}
              </Button>
              {replacing && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setReplacing(false);
                    setFile(null);
                  }}
                >
                  Giữ bài đã nộp
                </Button>
              )}
            </form>
          )}
        </Card>
      </div>
    </>
  );
}