import { getLessonContent } from './course-content.js';
export const roles = { student: 'Học viên', instructor: 'Giảng viên', admin: 'Quản trị viên' };
export const roleHome = {
  student: '/dashboard',
  instructor: '/instructor/courses',
  admin: '/admin',
};
export const goals = [
  'Củng cố nền tảng',
  'Mở rộng vốn từ và đọc hiểu',
  'Học tập và công việc',
  'Chuẩn bị thi cử',
];

export const initialCourses = [
  {
    id: 'foundations',
    title: 'English Foundations',
    art: 'Aa',
    color: 'indigo',
    level: 'Cơ bản',
    category: 'Ngữ pháp',
    description: 'Core grammar for beginners: be, present simple, questions, time and the past simple.',
    reason: 'Build foundational grammar before intermediate reading, writing and exam courses.',
    lessons: 8,
    hours: 3,
    teacher: 'Linh Trần',
    learners: 64,
    status: 'published',
    prerequisite: '',
    outcomes: [
      'Introduce yourself with correct sentence structures.',
      'Use the present simple and past simple accurately.',
      'Ask and answer questions with do, does and did.',
    ],
  },
  {
    id: 'vocabulary',
    title: 'Core Vocabulary',
    art: 'ABC',
    color: 'teal',
    level: 'Cơ bản',
    category: 'Từ vựng',
    description: 'The most useful everyday words: people, home, food, numbers, jobs and descriptions.',
    reason: 'Grow the word bank you need for every other course.',
    lessons: 6,
    hours: 2,
    teacher: 'Thanh Nguyễn',
    learners: 41,
    status: 'published',
    prerequisite: '',
    outcomes: [
      'Use high-frequency words for daily topics.',
      'Choose countable and uncountable nouns correctly.',
      'Describe people, places and jobs.',
    ],
  },
  {
    id: 'everyday',
    title: 'Everyday English',
    art: 'Hi!',
    color: 'peach',
    level: 'Cơ bản',
    category: 'Từ vựng',
    description: 'Words and short texts for daily life: greetings, introductions, routines, notes and plans.',
    reason: 'Practise reading and writing short everyday texts.',
    lessons: 6,
    hours: 2,
    teacher: 'Linh Trần',
    learners: 48,
    status: 'published',
    prerequisite: '',
    outcomes: [
      'Read and write short everyday messages.',
      'Introduce yourself and describe your routine in writing.',
      'Make and answer plans in writing.',
    ],
  },
  {
    id: 'reading',
    title: 'Reading Essentials',
    art: 'Read',
    color: 'lilac',
    level: 'Trung cấp',
    category: 'Đọc hiểu',
    description: 'Core reading strategies: main idea, detail, context, reference, fact versus opinion and summary.',
    reason: 'Turn grammar knowledge into confident reading.',
    lessons: 6,
    hours: 3,
    teacher: 'Thanh Nguyễn',
    learners: 36,
    status: 'published',
    prerequisite: 'foundations',
    outcomes: [
      'Find the main idea and key details.',
      'Guess new words from context.',
      'Summarise short texts in your own words.',
    ],
  },
  {
    id: 'writing',
    title: 'Writing Clearly',
    art: 'Pen',
    color: 'indigo',
    level: 'Trung cấp',
    category: 'Viết',
    description: 'Write correct sentences and well-organised paragraphs and emails.',
    reason: 'Build clear, correct writing step by step.',
    lessons: 6,
    hours: 3,
    teacher: 'Linh Trần',
    learners: 30,
    status: 'published',
    prerequisite: 'foundations',
    outcomes: [
      'Write complete, well-punctuated sentences.',
      'Organise paragraphs with topic sentences.',
      'Edit your own writing for common errors.',
    ],
  },
  {
    id: 'grammar',
    title: 'Grammar in Use',
    art: 'Verb',
    color: 'teal',
    level: 'Trung cấp',
    category: 'Ngữ pháp',
    description: 'Intermediate grammar: present perfect, past continuous, comparisons, modals, conditionals and the passive.',
    reason: 'Strengthen intermediate grammar for writing and exams.',
    lessons: 6,
    hours: 3,
    teacher: 'Linh Trần',
    learners: 0,
    status: 'draft',
    prerequisite: 'foundations',
    outcomes: [
      'Choose between past simple and present perfect.',
      'Use modal verbs and the first conditional.',
      'Form and use the passive voice.',
    ],
  },
  {
    id: 'vocab-context',
    title: 'Vocabulary in Context',
    art: 'Words',
    color: 'peach',
    level: 'Trung cấp',
    category: 'Từ vựng',
    description: 'Collocations, phrasal verbs, word formation, register and commonly confused words.',
    reason: 'Make your vocabulary precise and natural.',
    lessons: 6,
    hours: 3,
    teacher: 'Thanh Nguyễn',
    learners: 22,
    status: 'published',
    prerequisite: 'vocabulary',
    outcomes: [
      'Use natural collocations and phrasal verbs.',
      'Build word families with prefixes and suffixes.',
      'Choose formal or informal words for the reader.',
    ],
  },
  {
    id: 'workplace',
    title: 'Writing for Work',
    art: 'Mail',
    color: 'lilac',
    level: 'Trung cấp',
    category: 'Viết',
    description: 'Professional writing: formal emails, polite requests, progress updates, meeting notes and short reports.',
    reason: 'English writing for study and work.',
    lessons: 6,
    hours: 3,
    teacher: 'Linh Trần',
    learners: 26,
    status: 'published',
    prerequisite: 'writing',
    outcomes: [
      'Write clear formal emails.',
      'Report progress and record meeting actions.',
      'Write short reports with recommendations.',
    ],
  },
  {
    id: 'academic-reading',
    title: 'Academic Reading',
    art: 'Text',
    color: 'indigo',
    level: 'Nâng cao',
    category: 'Đọc hiểu',
    description: 'Read articles and research efficiently and critically.',
    reason: 'Prepare for university-level reading.',
    lessons: 6,
    hours: 4,
    teacher: 'Thanh Nguyễn',
    learners: 14,
    status: 'published',
    prerequisite: 'reading',
    outcomes: [
      'Skim and scan long academic texts.',
      'Follow arguments, hedging and signposting.',
      'Evaluate evidence critically.',
    ],
  },
  {
    id: 'academic-writing',
    title: 'Academic Writing',
    art: 'Essay',
    color: 'teal',
    level: 'Nâng cao',
    category: 'Viết',
    description: 'Academic register, thesis statements, paraphrasing, cohesion, data description and conclusions.',
    reason: 'Write essays and reports at university level.',
    lessons: 6,
    hours: 4,
    teacher: 'Linh Trần',
    learners: 12,
    status: 'published',
    prerequisite: 'writing',
    outcomes: [
      'Write in a formal academic register.',
      'Paraphrase sources and build cohesive paragraphs.',
      'Describe data and write strong conclusions.',
    ],
  },
  {
    id: 'exam',
    title: 'Exam Foundations',
    art: 'Exam',
    color: 'peach',
    level: 'Trung cấp',
    category: 'Luyện thi',
    description: 'Reading and writing exam skills: formats, question types, planning and time management.',
    reason: 'Learn exam techniques before intensive practice.',
    lessons: 6,
    hours: 3,
    teacher: 'Thanh Nguyễn',
    learners: 33,
    status: 'published',
    prerequisite: 'foundations',
    outcomes: [
      'Understand reading and writing exam formats.',
      'Handle headings, True/False/Not Given and completion tasks.',
      'Plan answers and manage time.',
    ],
  },
  {
    id: 'ielts-prep',
    title: 'IELTS Reading & Writing',
    art: '7.0',
    color: 'lilac',
    level: 'Nâng cao',
    category: 'Luyện thi',
    description: 'Intensive preparation for IELTS Academic Reading and Writing Tasks 1 and 2.',
    reason: 'Target a higher IELTS band in reading and writing.',
    lessons: 6,
    hours: 5,
    teacher: 'Thanh Nguyễn',
    learners: 19,
    status: 'published',
    prerequisite: 'exam',
    outcomes: [
      'Write Task 1 reports with clear overviews.',
      'Plan and develop Task 2 essays.',
      'Answer Yes/No/Not Given and summary tasks.',
    ],
  },
];

// Fallback titles for courses created without content (instructor-made courses before lessons exist).
const curricula = {};
// EXTEND(DATA_MODEL): course.lessons là SỐ LƯỢNG; lesson.id là số 1..N trong từng course.
// Nếu BE dùng UUID hoặc cho xóa/đổi thứ tự bài, đổi đồng bộ routes, completed và các khóa *Edits.
export function getLessons(course) {
  // Lessons loaded from the API (real ids, titles and durations).
  if (Array.isArray(course.lessonList) && course.lessonList.length) {
    return course.lessonList.map((l) => ({ id: l.id, title: l.title, minutes: l.minutes || 10 }));
  }
  // Seed / offline: titles from the course content library.
  if (getLessonContent(course.id, 1)) {
    return Array.from({ length: course.lessons }, (_, index) => ({
      id: index + 1,
      title: getLessonContent(course.id, index + 1)?.en || 'Practice ' + (index + 1),
      minutes: 15,
    }));
  }
  const titles = course.lessonTitles ||
    curricula[course.id] || [
      'Getting started',
      'Words in context',
      'Sentence structure',
      'Practice together',
      'Common mistakes',
      'Apply your knowledge',
      'Practice and review',
      'Final review',
    ];
  return Array.from({ length: course.lessons }, (_, index) => ({
    id: index + 1,
    title: titles[index] || 'Thực hành mở rộng ' + (index + 1),
    minutes: index === 3 ? 12 : 10,
  }));
}

export const lessonCopy = {
  1: {
    en: 'Hello, I’m Minh Anh.',
    sub: 'Nice to meet you. How are you today?',
    body: 'Dùng “Hello” hoặc “Hi” để chào hỏi. Giới thiệu tên bằng “I’m…” hoặc “My name is…”.',
    examples: [
      'Hello, my name is Anna.',
      'Nice to meet you, Anna.',
      'How are you? — I’m well, thank you.',
    ],
  },
  2: {
    en: 'Nouns & Pronouns',
    sub: 'I · you · he · she · it · we · they',
    body: 'Danh từ gọi tên người, vật và địa điểm. Đại từ giúp thay thế danh từ để tránh lặp lại.',
    examples: [
      'Anna is a student. She studies English.',
      'These are my books. They are new.',
      'Tom and I are friends. We live nearby.',
    ],
  },
  3: {
    en: 'To be',
    sub: 'I am. You are. She is.',
    body: 'Dùng am, is, are để giới thiệu bản thân, nghề nghiệp và trạng thái. Thêm “not” để tạo câu phủ định.',
    examples: ['I am a student.', 'She is not tired.', 'Are you ready? — Yes, I am.'],
  },
  4: {
    en: 'Present Simple',
    sub: 'I work.   You work.   She works.',
    body: 'Thì hiện tại đơn diễn tả thói quen, sự thật và các hoạt động lặp lại. Thêm -s hoặc -es với chủ ngữ he, she, it.',
    examples: [
      'I study English every afternoon.',
      'She goes to school every morning.',
      'They do not work on Sundays.',
    ],
  },
  5: {
    en: 'Questions & Negatives',
    sub: 'Do you…? Does she…?',
    body: 'Dùng do/does để đặt câu hỏi. Dùng don’t/doesn’t để phủ định. Động từ chính giữ nguyên mẫu.',
    examples: ['Do you like English?', 'She doesn’t drink coffee.', 'Does he live here?'],
  },
};

const q = (id, prompt, options, answer, explanation) => ({
  id,
  prompt,
  options,
  answer,
  explanation,
});
export const quizQuestions = [
  q(
    'q1',
    'Choose the correct sentence.',
    [
      'She go to school every morning.',
      'She goes to school every morning.',
      'She going to school every morning.',
      'She gone to school every morning.',
    ],
    1,
    'Với chủ ngữ “she”, động từ “go” thêm -es trong thì hiện tại đơn.',
  ),
  q(
    'q2',
    'They ___ football on Sundays.',
    ['plays', 'playing', 'play', 'played'],
    2,
    'Chủ ngữ “they” đi với động từ nguyên mẫu “play”.',
  ),
  q(
    'q3',
    'He ___ coffee.',
    ['don’t drink', 'doesn’t drink', 'doesn’t drinks', 'not drinks'],
    1,
    'Sau “doesn’t”, động từ chính dùng dạng nguyên mẫu.',
  ),
  q(
    'q4',
    '___ you speak English?',
    ['Does', 'Are', 'Do', 'Is'],
    2,
    'Dùng “do” cho câu hỏi với chủ ngữ “you”.',
  ),
  q(
    'q5',
    'My father ___ at a hospital.',
    ['work', 'works', 'working', 'to work'],
    1,
    '“My father” là ngôi thứ ba số ít, nên thêm -s.',
  ),
  q(
    'q6',
    'The sun ___ in the east.',
    ['rise', 'rising', 'rises', 'to rise'],
    2,
    'Hiện tại đơn diễn tả sự thật. “The sun” là số ít.',
  ),
  q(
    'q7',
    'We ___ breakfast at seven.',
    ['has', 'have', 'having', 'had'],
    1,
    '“We” đi với “have” để nói về thói quen.',
  ),
  q(
    'q8',
    'Where ___ your sister live?',
    ['do', 'is', 'does', 'are'],
    2,
    'Câu hỏi với “your sister” dùng trợ động từ “does”.',
  ),
  q(
    'q9',
    'Choose the correct negative sentence.',
    ['I doesn’t like tea.', 'I not like tea.', 'I don’t like tea.', 'I don’t likes tea.'],
    2,
    'Dùng “don’t + động từ nguyên mẫu” với chủ ngữ “I”.',
  ),
  q(
    'q10',
    'She usually ___ her homework after dinner.',
    ['do', 'does', 'doing', 'did'],
    1,
    '“Usually” chỉ thói quen; “she” đi với “does”.',
  ),
];
// Placement test: 20 questions in four CEFR bands (A1 → B2), five per band.
// Each band mixes grammar (2), vocabulary (1), reading (1) and writing (1).
// Written with the correct option first; the helper places it at a varying position.
const placementItem = (id, band, skill, prompt, correct, wrong, explanation, position) => {
  const options = [...wrong];
  options.splice(position, 0, correct);
  return { id, band, skill, prompt, options, answer: position, explanation };
};
export const PLACEMENT_BANDS = ['A1', 'A2', 'B1', 'B2'];
export const PLACEMENT_PASS_MARK = 3; // correct answers needed out of 5 in a band
export const placementQuestions = [
  placementItem('a1-1', 'A1', 'Ngữ pháp', 'She ___ from Vietnam.', 'is', ['are', 'am', 'be'], 'She takes is.', 0),
  placementItem('a1-2', 'A1', 'Ngữ pháp', 'There ___ two books on the desk.', 'are', ['is', 'be', 'am'], 'Two books is plural: there are.', 2),
  placementItem('a1-3', 'A1', 'Từ vựng', 'The opposite of “cheap” is ___.', 'expensive', ['small', 'easy', 'slow'], 'Cheap ↔ expensive.', 1),
  placementItem('a1-4', 'A1', 'Đọc hiểu', 'Notice: “Library closed on Sundays.” Can you visit on Sunday?', 'No', ['Yes', 'Only in the morning', 'Only with a card'], 'The notice says it is closed on Sundays.', 3),
  placementItem('a1-5', 'A1', 'Viết', 'Choose the correctly written sentence.', 'My name is Lan and I live in Hue.', ['my name is lan and i live in hue', 'My name Lan and I living in Hue.', 'My name is Lan, I lives in Hue.'], 'Capital letters, a verb in each clause and correct agreement.', 2),

  placementItem('a2-1', 'A2', 'Ngữ pháp', 'I ___ to the cinema last night.', 'went', ['go', 'have gone', 'was go'], 'Last night is a finished time: past simple went.', 1),
  placementItem('a2-2', 'A2', 'Ngữ pháp', 'This book is ___ than that one.', 'more interesting', ['interestinger', 'most interesting', 'more interest'], 'Long adjectives form comparatives with more.', 3),
  placementItem('a2-3', 'A2', 'Từ vựng', 'I need to ___ an appointment with the dentist.', 'make', ['do', 'build', 'put'], 'The collocation is make an appointment.', 0),
  placementItem('a2-4', 'A2', 'Đọc hiểu', 'Email: “Hi Tom, the meeting has moved from Tuesday to Thursday, same time (10 am).” When is the meeting now?', 'Thursday at 10 am', ['Tuesday at 10 am', 'Both Tuesday and Thursday', 'It has been cancelled'], 'It moved to Thursday at the same time.', 2),
  placementItem('a2-5', 'A2', 'Viết', 'Join the ideas correctly: “It was cold. We went swimming.”', 'It was cold, but we went swimming.', ['It was cold, so we went swimming.', 'It was cold because we went swimming.', 'It was cold, we went swimming.'], 'The ideas contrast, so use but.', 1),

  placementItem('b1-1', 'B1', 'Ngữ pháp', 'I ___ here since 2020.', 'have lived', ['live', 'am living', 'was living'], 'Since + a starting point uses the present perfect.', 3),
  placementItem('b1-2', 'B1', 'Ngữ pháp', 'If it ___ tomorrow, we will stay at home.', 'rains', ['will rain', 'rained', 'is rain'], 'First conditional: if + present simple.', 0),
  placementItem('b1-3', 'B1', 'Từ vựng', 'Engineers need to ___ out why the system failed.', 'find', ['look', 'give', 'take'], 'Find out = discover.', 2),
  placementItem('b1-4', 'B1', 'Đọc hiểu', 'Text: “Although sales fell in March, the company still ended the quarter with a profit.” Which statement is true?', 'The company made a profit over the quarter.', ['Sales rose in March.', 'The company lost money in the quarter.', 'Sales did not change in March.'], 'Although introduces a contrast; the quarter ended in profit.', 1),
  placementItem('b1-5', 'B1', 'Viết', 'Which is the best topic sentence for a paragraph about the benefits of cycling to work?', 'Cycling to work has several important benefits.', ['I bought a bike in 2019.', 'Bikes have two wheels.', 'Some people drive to work.'], 'A topic sentence states the main idea of the paragraph.', 3),

  placementItem('b2-1', 'B2', 'Ngữ pháp', 'By the time we arrived, the film ___.', 'had already started', ['already started', 'has already started', 'was already start'], 'An action before another past action uses the past perfect.', 2),
  placementItem('b2-2', 'B2', 'Ngữ pháp', 'The new bridge ___ by the end of next year.', 'will have been completed', ['will complete', 'has completed', 'is completing'], 'Future perfect passive: completed before a future time, by someone else.', 0),
  placementItem('b2-3', 'B2', 'Từ vựng', 'The increase was ___: nothing similar had ever happened before.', 'unprecedented', ['predictable', 'ordinary', 'insignificant'], 'Unprecedented = never happened before.', 3),
  placementItem('b2-4', 'B2', 'Đọc hiểu', 'Text: “The findings suggest that remote work may increase productivity, although further research is needed.” The writer is ___.', 'cautiously positive about remote work', ['certain that remote work increases productivity', 'against remote work', 'uninterested in productivity'], 'Suggest, may and further research is needed show cautious support.', 1),
  placementItem('b2-5', 'B2', 'Viết', 'Choose the most appropriate sentence for an academic essay.', 'The data indicate a significant rise in urban migration.', ['Loads of people are moving to cities, right?', 'Cities are, like, getting super crowded.', 'I reckon tons more folks live in cities now.'], 'Academic style is formal, precise and impersonal.', 2),
];

/**
 * CEFR level from placement answers: a band counts as passed with ≥3/5 correct, and the level is the
 * highest band reached while all lower bands are also passed (A1 is the floor).
 */
export function placementLevel(answers = {}) {
  const bands = Object.fromEntries(
    PLACEMENT_BANDS.map((band) => {
      const items = placementQuestions.filter((q) => q.band === band);
      const correct = items.filter((q) => Number(answers[q.id]) === q.answer && answers[q.id] !== undefined && answers[q.id] !== null).length;
      return [band, { correct, total: items.length, passed: correct >= PLACEMENT_PASS_MARK }];
    }),
  );
  let level = 'A1';
  if (bands.A1.passed && bands.A2.passed) level = 'A2';
  if (level === 'A2' && bands.B1.passed) level = 'B1';
  if (level === 'B1' && bands.B2.passed) level = 'B2';
  return { level, bands };
}

export const initialUsers = [
  { id: 'minh-anh', name: 'Minh Anh', email: 'minhanh@example.com', role: 'student', active: true },
  {
    id: 'linh-tran',
    name: 'Linh Trần',
    email: 'linhtran@example.com',
    role: 'instructor',
    active: true,
  },
  {
    id: 'hoang-nam',
    name: 'Hoàng Nam',
    email: 'hoangnam@example.com',
    role: 'student',
    active: true,
  },
  { id: 'thu-ha', name: 'Thu Hà', email: 'thuha@example.com', role: 'student', active: false },
  { id: 'admin', name: 'Quản trị viên', email: 'admin@example.com', role: 'admin', active: true },
];
export const sampleWriting =
  'In my opinion, students should not use their phones during class. Firstly, phones distract them from the lesson because notifications appear all the time. For example, my classmate often checks social media and misses important explanations. Moreover, using phones in class can be unfair to the teacher, who prepares the lesson carefully. However, phones can be useful for looking up a new word quickly. In conclusion, I think phones should stay in our bags unless the teacher asks us to use them.';
// Sample submissions for the end-of-course task of "Writing Clearly" (see courseAssignments).
export const initialSubmissions = [
  {
    id: 'sub-minh',
    userId: 'minh-anh',
    name: 'Minh Anh',
    title: 'Writing Clearly: an opinion paragraph',
    courseId: 'writing',
    filename: 'minh-anh-opinion-paragraph.pdf',
    text: sampleWriting,
    createdAt: '2026-09-25T09:30:00+07:00',
    status: 'pending',
    score: '',
    feedback: '',
  },
  {
    id: 'sub-nam',
    userId: 'hoang-nam',
    name: 'Hoàng Nam',
    title: 'Writing Clearly: an opinion paragraph',
    courseId: 'writing',
    filename: 'opinion-paragraph.docx',
    text: 'Phones in class is good and bad. Students can search information fast. But they play games and not listen. I think teacher should decide when we use phone.',
    createdAt: '2026-09-25T08:15:00+07:00',
    status: 'pending',
    score: '',
    feedback: '',
  },
  {
    id: 'sub-ha',
    userId: 'thu-ha',
    name: 'Thu Hà',
    title: 'Writing Clearly: an opinion paragraph',
    courseId: 'writing',
    filename: 'thu-ha-opinion.pdf',
    text: 'I believe phones should be allowed in class only for learning. Firstly, dictionary apps help students understand new words. However, games and messages waste time. Therefore, teachers should set clear rules for phone use.',
    createdAt: '2026-09-24T21:40:00+07:00',
    status: 'graded',
    score: 8,
    feedback: 'Topic sentence rõ ràng, có từ nối tốt. Nên thêm một ví dụ cụ thể.',
  },
];
export const initialReports = [
  {
    id: 'RP-024',
    title: 'Quảng cáo ngoài khóa học',
    context: 'Bình luận trong Present Simple',
    reporter: 'Minh Anh',
    content: 'Liên hệ để mua tài khoản và tài liệu ngoài khóa học.',
    status: 'pending',
    note: '',
    createdAt: '2026-09-25T09:20:00+07:00',
  },
  {
    id: 'RP-023',
    title: 'Nội dung không liên quan',
    context: 'Thảo luận tại Everyday English',
    reporter: 'Hoàng Nam',
    content: 'Một bình luận không liên quan tới nội dung bài học.',
    status: 'pending',
    note: '',
    createdAt: '2026-09-25T08:45:00+07:00',
  },
  {
    id: 'RP-022',
    title: 'Tài liệu không truy cập được',
    context: 'Tài liệu Reading Essentials',
    reporter: 'Thu Hà',
    content: 'Đường dẫn tài liệu bài 2 không mở được.',
    status: 'pending',
    note: '',
    createdAt: '2026-09-24T18:12:00+07:00',
  },
];
// EXTEND(DATA_MODEL): Thêm field demo tại đây; sửa readState() khi đổi schema đã lưu.
// Dữ liệu riêng học viên cần thêm vào sessionFor().fields để không trộn giữa tài khoản mẫu.
export function createInitialState() {
  return {
    version: 1,
    session: null,
    learnerId: 'minh-anh',
    learnerRecords: {},
    profile: { name: 'Minh Anh', email: 'minhanh@example.com', goal: goals[0], dailyMinutes: 20 },
    courses: initialCourses,
    users: initialUsers,
    enrolled: ['foundations', 'everyday', 'vocabulary'],
    completed: { foundations: [1, 2, 3], everyday: [1, 2], vocabulary: [1, 2] },
    quizResults: {},
    quizDrafts: {},
    placement: null,
    placementDraft: {},
    submissions: initialSubmissions,
    reports: initialReports,
    courseEdits: {},
    lessonEdits: {},
    questionEdits: {},
    assignmentEdits: {},
    courseSettings: {},
    discussions: [
      {
        id: 'discussion-1',
        userId: 'minh-anh',
        name: 'Minh Anh',
        text: 'Khi nào dùng do và khi nào dùng does ạ?',
        reply:
          'Dùng do với I, you, we, they; dùng does với he, she, it. Sau do/does, động từ chính giữ nguyên mẫu.',
        courseId: 'foundations',
        lessonId: 4,
      },
    ],
    notifications: [
      {
        id: 'n1',
        userId: 'minh-anh',
        title: 'Chào mừng bạn đến với Luma',
        body: 'Lộ trình của bạn đã sẵn sàng. Cùng bắt đầu một bài học nhé.',
        to: '/path',
        read: false,
      },
      {
        id: 'n2',
        userId: 'minh-anh',
        title: 'Tài liệu mới: Present Simple',
        body: 'Tóm tắt và ví dụ đã được cập nhật trong bài học.',
        to: '/learn/foundations/4',
        read: false,
      },
    ],
    logs: [
      {
        id: 'log-1',
        actor: 'Admin',
        action: 'Tạm khóa tài khoản',
        target: 'Thu Hà',
        createdAt: '2026-09-24T16:20:00+07:00',
      },
    ],
  };
}

export function sessionFor(state, user) {
  const session = { userId: user.id, role: user.role, name: user.name, email: user.email };
  if (user.role !== 'student') return { session };
  const fields = [
    'profile',
    'enrolled',
    'completed',
    'quizResults',
    'quizDrafts',
    'placement',
    'placementDraft',
  ];
  const records = {
    ...state.learnerRecords,
    [state.learnerId]: Object.fromEntries(fields.map((key) => [key, state[key]])),
  };
  const learner = records[user.id] || {
    profile: { name: user.name, email: user.email, goal: goals[0], dailyMinutes: 20 },
    enrolled: [],
    completed: {},
    quizResults: {},
    quizDrafts: {},
    placement: null,
    placementDraft: {},
  };
  return {
    ...learner,
    profile: { ...learner.profile, name: user.name, email: user.email },
    learnerId: user.id,
    learnerRecords: records,
    session,
  };
}

export function notificationsFor(state) {
  return state.notifications.filter((item) => item.userId === state.session?.userId);
}

// End-of-course writing tasks. Only the writing courses (category "Viết") have one; other
// courses end with their lesson quizzes. Instructors can add a task to any course later.
const WRITING_DUE = '2026-12-31T23:59';
export const courseAssignments = {
  writing: {
    title: 'Writing Clearly: an opinion paragraph',
    prompt:
      'Write one clear, well-organised paragraph (120–150 words) answering: "Should students use their phones in class?" Start with a topic sentence that states your opinion, give two supporting reasons with an example for each, use linking words (firstly, moreover, however) and finish with a concluding sentence. Check punctuation and capital letters before you submit.',
    due: WRITING_DUE,
  },
  workplace: {
    title: 'Writing for Work: a project update email',
    prompt:
      'Write a formal email (120–150 words) to your manager about a project you are working on. Use a clear subject line and greeting, say what has been completed, report one problem and how you will solve it, and make a polite request (for example, more time or extra help). End with a professional closing.',
    due: WRITING_DUE,
  },
  'academic-writing': {
    title: 'Academic Writing: an argumentative paragraph',
    prompt:
      'Write an academic paragraph (180–220 words) on the topic: "Online learning is as effective as classroom learning." Begin with a clear thesis statement, support it with two arguments and evidence, paraphrase any source in your own words and cite it, respond to one counter-argument, and keep a formal academic register (no contractions or informal words).',
    due: WRITING_DUE,
  },
};

/** End-of-course writing task of a seeded course, or null when the course has none. */
export function assignmentFor(courseId) {
  return courseAssignments[courseId] || null;
}

export function progressOf(course, completed) {
  return Math.min(100, Math.round(((completed[course.id]?.length || 0) / course.lessons) * 100));
}
export function canEnroll(course, courses, completed, learnerContext = null) {
  if (course.status !== 'published') return false;
  if (!course.prerequisite) return true;
  const prerequisite = courses.find((c) => c.id === course.prerequisite);
  if (prerequisite && progressOf(prerequisite, completed) === 100) return true;

  // Placement Test Exemption:
  // Extract CEFR level from profile, placement result, or learner state
  const placement = learnerContext?.placement || (learnerContext?.score !== undefined ? learnerContext : null);
  const profileLevel = learnerContext?.level || learnerContext?.profile?.level;

  let level = profileLevel ? String(profileLevel).toUpperCase() : null;
  if (!level && placement) {
    const pct =
      placement.percentage !== undefined
        ? placement.percentage
        : Math.round((placement.score / (placement.total || 20)) * 100);
    if (pct > 80) level = 'B2';
    else if (pct >= 60) level = 'B1';
    else if (pct >= 40) level = 'A2';
    else level = 'A1';
  }

  if (level === 'B2') return true;
  if (level === 'B1' && (!prerequisite || prerequisite.level === 'Cơ bản')) return true;

  return false;
}
// TODO(API_QUIZ): Chấm điểm tại client chỉ phục vụ demo; BE chấm từ đáp án gốc.
// API đề thi cho học viên không trả answer/explanation trước khi được phép xem kết quả.
export function scoreAnswers(questions, answers) {
  return questions.reduce(
    (total, question) => total + (answers[question.id] === question.answer ? 1 : 0),
    0,
  );
}
export function validateUpload(file) {
  if (!file) return 'Vui lòng chọn một tệp.';
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Chỉ hỗ trợ tệp PDF hoặc DOCX.';
  if (file.size > 10 * 1024 * 1024) return 'Tệp vượt quá 10 MB. Vui lòng chọn tệp nhỏ hơn.';
  if (file.size === 0) return 'Tệp đang trống. Vui lòng chọn lại.';
  return '';
}
export function normalizeSearch(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}
export function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
}
export function formatDate(value) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}