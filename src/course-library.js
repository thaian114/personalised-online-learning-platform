// Teaching content and lesson-specific quizzes for every lesson of every course.
// Scope: grammar, vocabulary, reading, writing and the reading/writing parts of exams
// (the platform does not teach listening or speaking).
//
// Question format: [prompt, correctOption, [three wrong options], explanation].
// The helper places the correct option at a deterministic position, so answer indexes cannot be
// mistyped and the correct answer is not always in the same place.

function lesson(courseId, n, data) {
  const questions = data.q.map(([prompt, correct, wrong, explanation], i) => {
    const position = (n + i * 3) % 4;
    const options = [...wrong];
    options.splice(position, 0, correct);
    return { id: `q${i + 1}`, prompt, options, answer: position, explanation };
  });
  return [
    `${courseId}:${n}`,
    {
      en: data.title,
      sub: data.sub,
      objectives: data.objectives,
      body: data.body,
      examples: data.examples,
      practice: data.practice,
      summary: data.sub,
      questions,
    },
  ];
}

const course = (courseId, lessons) =>
  lessons.map((data, i) => lesson(courseId, data.n ?? i + 1, data));

// ==================== English Foundations (Grammar, beginner) — lessons 4–8 ====================
// Lessons 1–3 are in course-content.js.
const foundations = course('foundations', [
  {
    n: 4,
    title: 'The present simple',
    sub: 'I work. She works. They study every day.',
    objectives: ['Use the present simple for habits and facts.', 'Add -s or -es after he, she and it.'],
    body: 'Use the present simple for routines, habits and facts that are always true. With I, you, we and they, use the base verb. With he, she and it, add -s (works) or -es after -sh, -ch, -o, -x (watches, goes). A verb ending in consonant + y changes to -ies (study → studies).',
    examples: ['I drink tea every morning.', 'She watches the news at seven.', 'Water boils at 100 degrees.'],
    practice: 'Write five sentences about your weekly routine. Use he or she in at least two of them.',
    q: [
      ['She ___ to school by bus.', 'goes', ['go', 'going', 'gos'], 'He, she and it take -es after verbs ending in -o: go → goes.'],
      ['My brother ___ English every evening.', 'studies', ['study', 'studys', 'studying'], 'Consonant + y becomes -ies: study → studies.'],
      ['Which sentence states a fact?', 'The sun rises in the east.', ['The sun is rising now.', 'The sun rose late.', 'The sun will rise.'], 'Facts that are always true use the present simple.'],
    ],
  },
  {
    n: 5,
    title: 'Questions and negatives',
    sub: 'Do you…? Does she…? I don’t. He doesn’t.',
    objectives: ['Make negatives with don’t and doesn’t.', 'Form yes/no and wh- questions with do and does.'],
    body: 'In the present simple, make negatives with do not (don’t) or does not (doesn’t) + base verb. Make questions by putting do or does before the subject. After does or doesn’t the main verb has no -s: She doesn’t like coffee, not She doesn’t likes coffee.',
    examples: ['I don’t eat meat.', 'Does he work on Saturdays?', 'Where do they live?'],
    practice: 'Write three questions you could ask a new classmate, then answer them in full sentences.',
    q: [
      ['He ___ coffee.', 'doesn’t drink', ['don’t drink', 'doesn’t drinks', 'not drinks'], 'Use doesn’t + base verb with he.'],
      ['___ your sister live in Hanoi?', 'Does', ['Do', 'Is', 'Are'], 'Your sister = she, so the question uses does.'],
      ['Choose the correct question.', 'What time do you start work?', ['What time you start work?', 'What time does you start work?', 'What time do you starts work?'], 'Wh- word + do + subject + base verb.'],
    ],
  },
  {
    n: 6,
    title: 'Adverbs of frequency',
    sub: 'always · usually · often · sometimes · never',
    objectives: ['Describe how often things happen.', 'Put frequency adverbs in the right position.'],
    body: 'Adverbs of frequency say how often something happens: always (100%), usually, often, sometimes, rarely and never (0%). Put them before the main verb (I often read) but after the verb be (She is always late).',
    examples: ['I usually walk to work.', 'They are never at home on Sundays.', 'We sometimes eat out.'],
    practice: 'Write five sentences about your habits using five different adverbs of frequency.',
    q: [
      ['Choose the correct word order.', 'She is always on time.', ['She always is on time.', 'Always she is on time.', 'She is on time always is.'], 'Frequency adverbs go after the verb be.'],
      ['Choose the correct word order.', 'I often read before bed.', ['I read often before bed.', 'Often I read before bed often.', 'I read before often bed.'], 'Frequency adverbs go before the main verb.'],
      ['Which adverb means 0% of the time?', 'never', ['rarely', 'sometimes', 'usually'], 'Never means not at any time.'],
    ],
  },
  {
    n: 7,
    title: 'Prepositions of time',
    sub: 'at 7 o’clock · on Monday · in July',
    objectives: ['Choose at, on or in before time expressions.', 'Write dates and times correctly.'],
    body: 'Use at for clock times and exact moments (at 6:30, at night, at the weekend in British English). Use on for days and dates (on Friday, on 2 May). Use in for months, years, seasons and parts of the day (in June, in 2025, in the morning).',
    examples: ['The class starts at nine.', 'My birthday is on 12 March.', 'We moved here in 2020.'],
    practice: 'Write a short timetable for your week using at, on and in at least twice each.',
    q: [
      ['The meeting is ___ Monday.', 'on', ['in', 'at', 'by'], 'Use on with days of the week.'],
      ['I was born ___ 2004.', 'in', ['on', 'at', 'to'], 'Use in with years.'],
      ['The shop closes ___ 8 p.m.', 'at', ['in', 'on', 'for'], 'Use at with clock times.'],
    ],
  },
  {
    n: 8,
    title: 'The past simple',
    sub: 'I worked. She went. Did you see it?',
    objectives: ['Form regular and common irregular past verbs.', 'Make past negatives and questions with did.'],
    body: 'Use the past simple for finished actions at a finished time (yesterday, last week, in 2019). Regular verbs add -ed (work → worked). Many common verbs are irregular (go → went, see → saw, buy → bought). In negatives and questions use did + base verb: I didn’t go. Did you go?',
    examples: ['We visited Hue last summer.', 'She bought a new laptop yesterday.', 'Did you finish your homework?'],
    practice: 'Write six sentences about what you did last weekend, including one negative and one question.',
    q: [
      ['Yesterday I ___ to the library.', 'went', ['go', 'goed', 'gone'], 'Go is irregular: the past simple is went.'],
      ['She ___ the email last night.', 'didn’t send', ['didn’t sent', 'not sent', 'doesn’t sent'], 'After didn’t use the base verb.'],
      ['Which sentence is correct?', 'Did they arrive on time?', ['Did they arrived on time?', 'They did arrived on time?', 'Arrived they on time?'], 'Did + subject + base verb.'],
    ],
  },
]);

// ==================== Core Vocabulary (Vocabulary, beginner) ====================
const vocabulary = course('vocabulary', [
  {
    title: 'Family and people',
    sub: 'parents · siblings · cousin · neighbour',
    objectives: ['Name family members and relationships.', 'Use possessive ’s to describe relationships.'],
    body: 'Family words describe relationships: parents (mother and father), siblings (brothers and sisters), grandparents, aunt, uncle, cousin. Use ’s to show relationships: my father’s sister is my aunt. Words for other people include neighbour, colleague and classmate.',
    examples: ['My mother’s brother is my uncle.', 'I have two siblings.', 'Our neighbour is a doctor.'],
    practice: 'Draw your family tree and write one sentence for each person on it.',
    q: [
      ['Your aunt’s child is your ___.', 'cousin', ['nephew', 'niece', 'sibling'], 'The child of your aunt or uncle is your cousin.'],
      ['A person you work with is a ___.', 'colleague', ['classmate', 'neighbour', 'relative'], 'Colleague = someone in the same workplace.'],
      ['Brothers and sisters are your ___.', 'siblings', ['parents', 'cousins', 'grandparents'], 'Siblings is the general word for brothers and sisters.'],
    ],
  },
  {
    title: 'Home and daily objects',
    sub: 'kitchen · cupboard · pillow · kettle',
    objectives: ['Name rooms and common household objects.', 'Use there is / there are to describe a room.'],
    body: 'Rooms include the living room, bedroom, kitchen and bathroom. Objects belong in rooms: a kettle and a fridge in the kitchen, a pillow and a wardrobe in the bedroom. Describe a room with there is (one thing) and there are (more than one).',
    examples: ['There is a sofa in the living room.', 'There are three cups in the cupboard.', 'I keep my clothes in the wardrobe.'],
    practice: 'Write a paragraph describing your bedroom using there is and there are.',
    q: [
      ['You boil water in a ___.', 'kettle', ['pillow', 'wardrobe', 'towel'], 'A kettle heats water.'],
      ['There ___ two chairs in the kitchen.', 'are', ['is', 'be', 'has'], 'Two chairs is plural, so use there are.'],
      ['Where do you usually keep clothes?', 'In a wardrobe', ['In a fridge', 'In a sink', 'In an oven'], 'A wardrobe is a cupboard for clothes.'],
    ],
  },
  {
    title: 'Food and shopping',
    sub: 'a loaf of bread · a bottle of water · How much…?',
    objectives: ['Use countable and uncountable food nouns.', 'Use containers and quantities: a bottle of, a kilo of.'],
    body: 'Countable nouns can be counted (an apple, two eggs). Uncountable nouns cannot (rice, milk, bread). Use containers to count uncountable things: a bottle of water, a loaf of bread, a kilo of rice. Ask How many…? for countable nouns and How much…? for uncountable nouns and prices.',
    examples: ['Can I have a bottle of water?', 'How much rice do we need?', 'How many eggs are there?'],
    practice: 'Write a shopping list of eight items with a quantity for each one.',
    q: [
      ['How ___ milk do we have?', 'much', ['many', 'lot', 'few'], 'Milk is uncountable, so use how much.'],
      ['Choose the correct phrase.', 'a loaf of bread', ['a bread', 'a breads', 'a bottle of bread'], 'Bread is uncountable; we count it in loaves.'],
      ['Which noun is countable?', 'egg', ['rice', 'water', 'sugar'], 'You can say one egg, two eggs.'],
    ],
  },
  {
    title: 'Time, dates and numbers',
    sub: 'quarter past · the third of May · thirteen vs thirty',
    objectives: ['Say and write times and dates.', 'Spell numbers and ordinals correctly.'],
    body: 'Write ordinals for dates: first (1st), second (2nd), third (3rd), twenty-first (21st). Say times with past and to: 7:15 = quarter past seven, 7:45 = quarter to eight. Be careful with spelling: forty (not fourty), ninth (not nineth), twelfth.',
    examples: ['The exam is on the twenty-first of June.', 'It is half past six.', 'She is forty years old.'],
    practice: 'Write the dates of five important days in your year in words.',
    q: [
      ['8:45 is ___.', 'quarter to nine', ['quarter past eight', 'half past eight', 'quarter past nine'], '45 minutes past eight = 15 minutes to nine.'],
      ['Which spelling is correct?', 'forty', ['fourty', 'fortie', 'fourtie'], 'Four loses the u in forty.'],
      ['The ordinal of 12 is ___.', 'twelfth', ['twelveth', 'twelvth', 'twelf'], 'Twelve → twelfth.'],
    ],
  },
  {
    title: 'Jobs and workplaces',
    sub: 'accountant · engineer · office · factory',
    objectives: ['Name common jobs and where people work.', 'Describe a job with work as / work in / work for.'],
    body: 'Use work as + job (She works as a nurse), work in + place or field (He works in a hospital / in marketing) and work for + company (I work for a bank). Common jobs: accountant, engineer, receptionist, pharmacist, software developer.',
    examples: ['My father works as an engineer.', 'She works for an international company.', 'They work in a factory.'],
    practice: 'Write a short paragraph about the job of someone you know.',
    q: [
      ['A person who manages money and accounts is an ___.', 'accountant', ['architect', 'engineer', 'assistant'], 'Accountants keep and check financial records.'],
      ['He works ___ a large software company.', 'for', ['as', 'at as', 'on'], 'Work for + company.'],
      ['She works ___ a receptionist.', 'as', ['for', 'in', 'on'], 'Work as + job.'],
    ],
  },
  {
    title: 'Describing people',
    sub: 'tall · friendly · curly hair · hard-working',
    objectives: ['Describe appearance and personality.', 'Order adjectives naturally.'],
    body: 'Describe appearance with be (She is tall) and have (He has short curly hair). Describe personality with adjectives such as friendly, patient, shy and hard-working. Opinion adjectives usually come before facts like size and colour: a friendly tall man, long black hair.',
    examples: ['My sister has long black hair.', 'Our teacher is patient and friendly.', 'He is a hard-working student.'],
    practice: 'Describe a friend in five sentences: three about personality and two about appearance.',
    q: [
      ['Someone who does not like talking to new people is ___.', 'shy', ['rude', 'brave', 'noisy'], 'Shy people feel nervous with people they do not know.'],
      ['Choose the natural order.', 'long black hair', ['black long hair', 'hair long black', 'long hair black'], 'Size comes before colour.'],
      ['She ___ short curly hair.', 'has', ['is', 'have', 'does'], 'Use have/has for features like hair.'],
    ],
  },
]);

// ==================== Everyday English (Vocabulary, beginner) — lessons 4–6 ====================
const everyday = course('everyday', [
  {
    n: 4,
    title: 'Notes and short messages',
    sub: 'Back at 5. Please call me. Thanks!',
    objectives: ['Read and write short informal notes.', 'Leave out words naturally in short messages.'],
    body: 'Short notes and text messages often leave out subjects and articles: “Gone to the shop, back at 5” means “I have gone to the shop and I will be back at 5.” Keep the key information: who, what, when and what the reader should do.',
    examples: ['Meeting moved to 3 pm. See you then!', 'Can’t come tonight, sorry. Call you tomorrow.', 'Milk in fridge. Please buy bread.'],
    practice: 'Write three short notes: one to a family member, one to a classmate and one to a colleague.',
    q: [
      ['“Back in 10 mins” means ___.', 'I will return in ten minutes.', ['I came back ten minutes ago.', 'Wait ten minutes before you leave.', 'The meeting lasts ten minutes.'], 'Notes leave out the subject and will.'],
      ['What is the most important information in a note?', 'Who, what, when and what to do', ['Long explanations', 'Formal greetings', 'The weather'], 'Notes are short and practical.'],
      ['Choose the best note for a classmate.', 'Class cancelled today. See you Thursday!', ['Dear Sir, I regret to inform you of a cancellation.', 'Class.', 'Cancelled today Thursday you see.'], 'It is short, clear and friendly.'],
    ],
  },
  {
    n: 5,
    title: 'Making plans in writing',
    sub: 'Are you free on…? Let’s… How about…?',
    objectives: ['Suggest, accept and decline plans in writing.', 'Use the present continuous for arranged plans.'],
    body: 'Use Let’s + base verb, How about + -ing and Why don’t we…? to make suggestions. Accept with Sounds great! or I’d love to. Decline politely and give a reason: Sorry, I can’t. I’m working on Saturday. Use the present continuous for plans already arranged.',
    examples: ['How about meeting at the café?', 'Let’s go to the museum on Sunday.', 'Sorry, I can’t. I’m visiting my grandparents.'],
    practice: 'Write a message inviting a friend somewhere, then write a polite reply that declines.',
    q: [
      ['How about ___ dinner together?', 'having', ['have', 'to have', 'had'], 'How about is followed by -ing.'],
      ['Which reply politely declines?', 'Sorry, I can’t. I’m busy on Friday.', ['No.', 'I don’t want.', 'Never Friday.'], 'Apologise and give a reason.'],
      ['I ___ my aunt tomorrow — we booked the tickets.', 'am visiting', ['visit', 'visited', 'am visit'], 'Arranged future plans use the present continuous.'],
    ],
  },
  {
    n: 6,
    title: 'Writing about your weekend',
    sub: 'First… then… after that… finally',
    objectives: ['Write a short narrative in the past simple.', 'Order events with sequence words.'],
    body: 'A short personal story uses the past simple and sequence words: first, then, after that, later, finally. Add one or two details about time and place, and end with how you felt: It was a relaxing weekend.',
    examples: ['First, I cleaned my room.', 'After that, we had lunch at a small restaurant.', 'Finally, I watched a film. It was a great day.'],
    practice: 'Write 60–80 words about your last weekend using at least four sequence words.',
    q: [
      ['Which word introduces the last event?', 'Finally', ['First', 'Then', 'Before'], 'Finally marks the end of a sequence.'],
      ['On Saturday we ___ a picnic in the park.', 'had', ['have', 'has', 'having'], 'A finished weekend uses the past simple.'],
      ['Choose the best ending for a weekend story.', 'It was a relaxing weekend.', ['It is a relaxing weekend tomorrow.', 'Weekend relaxing it was being.', 'Relaxing weekend will.'], 'End with a short past-tense comment.'],
    ],
  },
]);

// ==================== Reading Essentials (Reading, intermediate) ====================
const reading = course('reading', [
  {
    title: 'Finding the main idea',
    sub: 'What is the writer mostly saying?',
    objectives: ['Identify the main idea of a paragraph.', 'Tell the main idea apart from supporting details.'],
    body: 'The main idea is the most important point of a paragraph; details support it with examples, numbers or reasons. The main idea is often, but not always, in the first or last sentence. Ask: if I could keep only one sentence, which one would it be?',
    examples: ['Text: “Cycling to work saves money, reduces pollution and keeps you fit.” Main idea: cycling to work has several benefits.', 'Details: saves money, reduces pollution, keeps you fit.', 'A good title often repeats the main idea.'],
    practice: 'Read a short news article and write its main idea in one sentence of no more than 15 words.',
    q: [
      ['“Many students now study online. They can learn at any time, save travel costs and repeat lessons.” What is the main idea?', 'Online study has advantages for students.', ['Travel is expensive.', 'Lessons should be repeated.', 'Students do not like classrooms.'], 'The other sentences give reasons that support this point.'],
      ['Supporting details usually ___.', 'give examples, facts or reasons', ['introduce a new topic', 'repeat the title', 'disagree with the main idea'], 'Details support the main idea.'],
      ['Where is the main idea often found?', 'In the first or last sentence', ['Only in the middle', 'Only in brackets', 'In the longest word'], 'Writers often state it at the start or summarise it at the end.'],
    ],
  },
  {
    title: 'Reading for detail',
    sub: 'Scan for names, numbers and dates',
    objectives: ['Scan a text quickly for specific information.', 'Check answers against the exact words in the text.'],
    body: 'When you need a specific fact, do not read every word. Decide what the answer looks like (a number, a name, a date), then move your eyes quickly to find it. When you find it, read the whole sentence to check that it answers the question exactly.',
    examples: ['Question: When does the library open? → look for a time.', 'Question: Who wrote the report? → look for a capital letter name.', 'Read the full sentence around the answer before you decide.'],
    practice: 'Find a bus or train timetable and answer five questions about it in two minutes.',
    q: [
      ['“The museum opens at 9:30 and closes at 17:00, except on Mondays.” When is it closed all day?', 'On Mondays', ['At 9:30', 'At 17:00', 'At weekends'], 'The text says “except on Mondays”.'],
      ['Scanning means ___.', 'looking quickly for specific information', ['reading every word slowly', 'translating each sentence', 'reading only the title'], 'Scanning targets particular facts.'],
      ['After you find a possible answer you should ___.', 'read the whole sentence to check it', ['stop reading immediately', 'choose the longest option', 'read the next text'], 'Check the context so the answer is exact.'],
    ],
  },
  {
    title: 'Guessing words from context',
    sub: 'Use the words around a new word',
    objectives: ['Guess the meaning of unknown words from context.', 'Use word parts and examples as clues.'],
    body: 'You can often guess a new word without a dictionary. Look for clues: a definition (that is, which means), an example (such as), a contrast (but, however) or the word’s parts (un-, -ful). Decide the word type first: is it a noun, verb or adjective?',
    examples: ['“The room was spotless — there was not a single mark anywhere.” spotless = very clean.', '“Unlike her talkative brother, Mai is reserved.” reserved = quiet.', '“Citrus fruits, such as lemons and oranges…”'],
    practice: 'Underline five new words in a text and guess their meaning before you check a dictionary.',
    q: [
      ['“The town was deserted; nobody was on the streets.” Deserted means ___.', 'empty', ['crowded', 'dangerous', 'beautiful'], 'The second part explains it: nobody was there.'],
      ['“Unlike his generous sister, Tom is stingy.” Stingy means ___.', 'not willing to give or spend', ['very kind', 'very tall', 'happy to share'], '“Unlike” shows the opposite of generous.'],
      ['Which phrase signals an example?', 'such as', ['however', 'because', 'although'], 'Such as introduces examples.'],
    ],
  },
  {
    title: 'Reference words',
    sub: 'it · they · this · these · which',
    objectives: ['Find what pronouns and reference words refer to.', 'Follow ideas across sentences.'],
    body: 'Writers avoid repetition with reference words. It and they usually refer back to a noun; this and these can refer to a whole idea in the previous sentence; which and who refer to the noun just before them. To check, replace the reference word with your answer and see if the sentence still makes sense.',
    examples: ['“Hoa bought a bike. It was red.” it = the bike.', '“Prices rose by 20%. This surprised many people.” this = the rise in prices.', '“The app, which is free, has 2 million users.”'],
    practice: 'Take a paragraph and draw arrows from each reference word to what it refers to.',
    q: [
      ['“The students finished the project early. They were very pleased.” They refers to ___.', 'the students', ['the project', 'the teachers', 'the results'], 'They is plural and refers back to the students.'],
      ['“Fewer people are buying newspapers. This has forced many to close.” This refers to ___.', 'fewer people buying newspapers', ['the people', 'the shops', 'the newspaper owners'], 'This refers to the whole idea in the previous sentence.'],
      ['How can you check a reference?', 'Replace the word with your answer and reread', ['Count the letters', 'Look at the title only', 'Choose the last noun in the text'], 'The sentence should still make sense.'],
    ],
  },
  {
    title: 'Fact and opinion',
    sub: 'Can it be checked, or is it a belief?',
    objectives: ['Distinguish facts from opinions.', 'Recognise opinion language.'],
    body: 'A fact can be checked and proved true or false (The bridge is 200 metres long). An opinion is what someone thinks or feels (The bridge is the most beautiful in the city). Words such as I think, should, best, terrible and in my view usually signal opinions.',
    examples: ['Fact: The company employs 500 people.', 'Opinion: The company is a wonderful place to work.', 'Opinion: The government should build more parks.'],
    practice: 'Find three facts and three opinions in an online product review.',
    q: [
      ['Which sentence is a fact?', 'Hanoi is the capital of Vietnam.', ['Hanoi is the best city to live in.', 'Hanoi should have more parks.', 'Hanoi is too noisy.'], 'It can be checked and proved.'],
      ['Which word often signals an opinion?', 'should', ['metres', 'founded', 'contains'], 'Should expresses what someone thinks is right.'],
      ['“This phone has the most beautiful design on the market.” This is ___.', 'an opinion', ['a fact', 'a definition', 'a statistic'], 'Beauty is a personal judgement.'],
    ],
  },
  {
    title: 'Summarising a short text',
    sub: 'Main idea + key points, in your own words',
    objectives: ['Write a short summary of a text.', 'Leave out examples and minor details.'],
    body: 'A summary gives the main idea and the most important points in your own words and is much shorter than the original. Leave out examples, repetition and your own opinion. A good method: find the main idea, list two or three key points, then join them into two or three sentences.',
    examples: ['Original: 120 words about a city’s new metro line.', 'Summary: The city opened its first metro line, which cuts travel time and is expected to reduce traffic.', 'No personal opinion in the summary.'],
    practice: 'Summarise a 200-word article in no more than 40 words.',
    q: [
      ['A good summary should ___.', 'include the main points in your own words', ['copy the first paragraph', 'add your opinion', 'include every example'], 'Summaries are short and neutral.'],
      ['What should you leave out of a summary?', 'Examples and minor details', ['The main idea', 'Key points', 'The topic'], 'Keep only what is essential.'],
      ['Compared with the original, a summary is ___.', 'much shorter', ['longer', 'the same length', 'written in a different language'], 'It reduces the text to its essentials.'],
    ],
  },
]);

export const libraryPart1 = Object.fromEntries([...foundations, ...vocabulary, ...everyday, ...reading]);

// ==================== Writing Clearly (Writing, intermediate) ====================
const writing = course('writing', [
  {
    title: 'Complete sentences and punctuation',
    sub: 'Subject + verb. Capital letter. Full stop.',
    objectives: ['Write complete sentences with a subject and a verb.', 'Avoid run-on sentences and comma splices.'],
    body: 'A complete sentence has a subject and a finite verb and expresses a full idea. Start with a capital letter and end with a full stop, question mark or exclamation mark. Do not join two complete sentences with only a comma (a comma splice); use a full stop, a semicolon or a linking word instead.',
    examples: ['Correct: I missed the bus, so I was late.', 'Wrong: I missed the bus, I was late.', 'Correct: I missed the bus. I was late.'],
    practice: 'Find and correct five comma splices in a paragraph you wrote earlier.',
    q: [
      ['Which is a complete sentence?', 'The report was finished on time.', ['Because the report.', 'Finished on time the.', 'The report on time.'], 'It has a subject (the report) and a verb (was finished).'],
      ['“It was raining, we stayed inside.” What is the problem?', 'It is a comma splice.', ['It has no verb.', 'It has no subject.', 'Nothing — it is correct.'], 'Two sentences are joined by only a comma.'],
      ['Choose the best correction.', 'It was raining, so we stayed inside.', ['It was raining we stayed inside.', 'It was raining, we, stayed inside.', 'It raining, so we stayed inside.'], 'A linking word (so) correctly joins the clauses.'],
    ],
  },
  {
    title: 'Linking words',
    sub: 'and · but · because · so · however · although',
    objectives: ['Connect ideas with linking words.', 'Use however and although correctly.'],
    body: 'Linking words show the relationship between ideas: addition (and, also, in addition), contrast (but, however, although), reason (because, since) and result (so, therefore). However usually starts a new sentence and is followed by a comma. Although joins two clauses in one sentence.',
    examples: ['The hotel was cheap. However, it was very clean.', 'Although it was late, she kept working.', 'He was tired, so he went to bed early.'],
    practice: 'Write five sentences about your city, each using a different linking word.',
    q: [
      ['___ it was expensive, I bought it.', 'Although', ['However', 'So', 'Because of'], 'Although joins a contrasting clause in the same sentence.'],
      ['The test was hard. ___, most students passed.', 'However', ['Although', 'Because', 'So that'], 'However starts a new sentence to show contrast.'],
      ['She studied hard, ___ she passed the exam.', 'so', ['although', 'because', 'however'], 'So introduces a result.'],
    ],
  },
  {
    title: 'Topic sentences',
    sub: 'Tell the reader what the paragraph is about',
    objectives: ['Write a clear topic sentence.', 'Keep every sentence in a paragraph on topic.'],
    body: 'A topic sentence states the main point of a paragraph, usually as the first sentence. It should be specific enough to guide the paragraph but general enough to need support. Every other sentence should explain or support it; remove sentences that are off topic.',
    examples: ['Weak: This paragraph is about exercise.', 'Strong: Regular exercise improves both physical and mental health.', 'Supporting: It lowers blood pressure and reduces stress.'],
    practice: 'Write three topic sentences about your university, then choose one and add three supporting sentences.',
    q: [
      ['Which is the best topic sentence?', 'Living in a big city has clear advantages for young people.', ['I will now write about cities.', 'Cities.', 'My cousin lives in Ho Chi Minh City and has a cat.'], 'It is clear, specific and needs support.'],
      ['Where is a topic sentence usually placed?', 'At the beginning of the paragraph', ['In the middle', 'In a footnote', 'After the conclusion'], 'It introduces the paragraph.'],
      ['A sentence that does not support the topic should be ___.', 'removed or moved', ['repeated', 'made longer', 'put in capitals'], 'Every sentence should support the main point.'],
    ],
  },
  {
    title: 'Building a paragraph',
    sub: 'Topic sentence → support → example → closing sentence',
    objectives: ['Organise a paragraph logically.', 'Support points with reasons and examples.'],
    body: 'A clear paragraph has a topic sentence, two or three supporting sentences with reasons, at least one concrete example, and a closing sentence that links back to the main point. Use linking words so the reader can follow the logic.',
    examples: ['Topic: Public libraries are valuable for students.', 'Support: They offer quiet space and free resources. For example, my local library lends laptops.', 'Closing: For these reasons, libraries remain important.'],
    practice: 'Write a 100-word paragraph about a place you like, following the four-part structure.',
    q: [
      ['What usually comes after the topic sentence?', 'Supporting sentences', ['The closing sentence', 'A new topic', 'A list of sources'], 'Support explains the topic sentence.'],
      ['Which sentence is a concrete example?', 'For example, the city built 20 km of bike lanes last year.', ['Bikes are good.', 'In conclusion, bikes matter.', 'There are many reasons.'], 'It gives a specific, checkable detail.'],
      ['A closing sentence should ___.', 'link back to the main point', ['introduce a new topic', 'repeat the first word', 'ask the reader a random question'], 'It rounds off the paragraph.'],
    ],
  },
  {
    title: 'Informal emails',
    sub: 'Hi Lan, … Thanks for… Best wishes,',
    objectives: ['Write a friendly email with a clear purpose.', 'Use informal greetings, openings and closings.'],
    body: 'An informal email to a friend starts with Hi or Dear + first name, then a short opening line (Thanks for your message / How are you?). State your purpose early, use short paragraphs, and finish with a closing phrase (See you soon / Best wishes) and your name. Contractions (I’m, can’t) are fine.',
    examples: ['Hi Minh, thanks for your email!', 'I’m writing to tell you about my new job.', 'Hope to hear from you soon. Best wishes, Lan'],
    practice: 'Write an 80-word email to a friend inviting them to visit your city.',
    q: [
      ['Which opening is informal?', 'Hi Nam,', ['Dear Sir or Madam,', 'To whom it may concern,', 'Dear Mr Tran,'], 'Hi + first name is informal.'],
      ['Which closing suits an email to a friend?', 'See you soon,', ['Yours faithfully,', 'Respectfully submitted,', 'I remain, Sir,'], 'Friendly closings suit informal emails.'],
      ['When should you state the purpose of the email?', 'Early, in the first lines', ['Only in the last line', 'Never', 'In the subject line only'], 'Readers should know quickly why you are writing.'],
    ],
  },
  {
    title: 'Editing common mistakes',
    sub: 'Check verbs, articles, spelling and punctuation',
    objectives: ['Check your writing systematically.', 'Correct frequent learner errors.'],
    body: 'Edit in separate passes: first meaning and order, then grammar (subject–verb agreement, tenses), then words (articles a/an/the, prepositions), then spelling and punctuation. Common errors include he go (→ he goes), informations (→ information), and missing articles (I am student → I am a student).',
    examples: ['Wrong: She have two brothers. → She has two brothers.', 'Wrong: I need some advices. → I need some advice.', 'Wrong: He is engineer. → He is an engineer.'],
    practice: 'Edit a classmate’s paragraph using a checklist of the four passes.',
    q: [
      ['Correct the sentence: “I am student.”', 'I am a student.', ['I am the student student.', 'I student.', 'I am students.'], 'Singular countable jobs need a or an.'],
      ['Which is correct?', 'She has two brothers.', ['She have two brothers.', 'She haves two brothers.', 'She having two brothers.'], 'He/she/it take has.'],
      ['Which noun is uncountable?', 'information', ['report', 'email', 'idea'], 'Information has no plural: some information.'],
    ],
  },
]);

// ==================== Grammar in Use (Grammar, intermediate; draft course) ====================
const grammar = course('grammar', [
  {
    title: 'The present perfect',
    sub: 'I have finished. Have you ever…? already · yet',
    objectives: ['Use the present perfect for experience and recent results.', 'Use ever, never, already and yet.'],
    body: 'Form the present perfect with have/has + past participle. Use it for life experience without a time (I have visited Japan) and for past actions with a present result (I have lost my key). Do not use it with a finished time: say I visited Japan in 2019, not I have visited Japan in 2019.',
    examples: ['Have you ever eaten durian?', 'She has already sent the report.', 'We haven’t decided yet.'],
    practice: 'Write five sentences about things you have and have never done.',
    q: [
      ['I ___ this film three times.', 'have seen', ['have saw', 'seen', 'has seen'], 'Have + past participle (seen).'],
      ['Which sentence is correct?', 'I went to Da Nang last year.', ['I have gone to Da Nang last year.', 'I have went to Da Nang last year.', 'I go to Da Nang last year.'], 'A finished time (last year) needs the past simple.'],
      ['Have you finished your homework ___?', 'yet', ['already ever', 'since', 'ago'], 'Yet is used in questions and negatives.'],
    ],
  },
  {
    title: 'The past continuous',
    sub: 'I was reading when the phone rang.',
    objectives: ['Describe actions in progress in the past.', 'Combine the past continuous and past simple with when and while.'],
    body: 'Form the past continuous with was/were + -ing. Use it for an action in progress at a past moment (At 8 pm I was studying). Use it with the past simple when a shorter action interrupts a longer one: I was cooking when she called. While usually introduces the longer action.',
    examples: ['They were playing football at 5 o’clock.', 'While I was walking home, it started to rain.', 'She was sleeping when the alarm went off.'],
    practice: 'Write a short story of five sentences using when and while.',
    q: [
      ['I ___ dinner when you called.', 'was cooking', ['cooked', 'am cooking', 'were cooking'], 'The longer action in progress uses was + -ing.'],
      ['While we ___ TV, the lights went out.', 'were watching', ['watched', 'was watching', 'are watching'], 'We + were + -ing.'],
      ['Which sentence shows an interruption?', 'He was reading when the doorbell rang.', ['He read and the doorbell rang.', 'He reads when the doorbell rings.', 'He has read the doorbell.'], 'The short action (rang) interrupts the long one (was reading).'],
    ],
  },
  {
    title: 'Comparatives and superlatives',
    sub: 'bigger than · more expensive than · the best',
    objectives: ['Form comparatives and superlatives.', 'Use irregular forms good/better/best, bad/worse/worst.'],
    body: 'Short adjectives add -er/-est (cheap → cheaper → the cheapest); double the final consonant after a short vowel (big → bigger). Long adjectives use more/the most (more interesting, the most interesting). Adjectives ending in -y change to -ier/-iest (easy → easier). Irregular: good → better → best, bad → worse → worst.',
    examples: ['This laptop is lighter than mine.', 'It is the most popular app in the country.', 'Today is worse than yesterday.'],
    practice: 'Compare three phones or three cities in six sentences.',
    q: [
      ['This exam was ___ than the last one.', 'easier', ['more easy', 'easyer', 'easiest'], 'Easy → easier.'],
      ['She is the ___ student in the class.', 'best', ['goodest', 'better', 'most good'], 'Good → better → best.'],
      ['Which is correct?', 'more expensive than', ['expensiver than', 'most expensive than', 'more expensiver than'], 'Long adjectives use more.'],
    ],
  },
  {
    title: 'Modal verbs: obligation and advice',
    sub: 'must · have to · should · don’t have to · mustn’t',
    objectives: ['Express obligation, prohibition and advice.', 'Distinguish mustn’t from don’t have to.'],
    body: 'Must and have to express obligation. Mustn’t means something is not allowed. Don’t have to means it is not necessary — you can choose. Should gives advice. Modal verbs are followed by the base verb with no to (you should go, not you should to go).',
    examples: ['You must wear a helmet.', 'You mustn’t smoke here.', 'You don’t have to come — it’s optional.'],
    practice: 'Write rules for a library: three things you must do, two you mustn’t and one you don’t have to.',
    q: [
      ['The meeting is optional. You ___ attend.', 'don’t have to', ['mustn’t', 'must', 'have to'], 'Not necessary = don’t have to.'],
      ['You ___ use your phone during the exam. It is forbidden.', 'mustn’t', ['don’t have to', 'should', 'can'], 'Prohibition = mustn’t.'],
      ['Which is correct?', 'You should see a doctor.', ['You should to see a doctor.', 'You should seeing a doctor.', 'You should saw a doctor.'], 'Modal + base verb.'],
    ],
  },
  {
    title: 'The first conditional',
    sub: 'If it rains, we will stay at home.',
    objectives: ['Talk about real future possibilities.', 'Use the present simple in the if-clause.'],
    body: 'The first conditional describes a possible future situation and its result: If + present simple, will + base verb. Do not use will in the if-clause: say If it rains, not If it will rain. The clauses can change order; use a comma only when the if-clause comes first.',
    examples: ['If you study, you will pass.', 'We will miss the bus if we don’t hurry.', 'If she calls, I’ll tell her.'],
    practice: 'Write five first-conditional sentences about your plans for next week.',
    q: [
      ['If it ___ tomorrow, we will cancel the trip.', 'rains', ['will rain', 'rained', 'raining'], 'The if-clause uses the present simple.'],
      ['If you heat ice, it ___.', 'will melt', ['melted', 'would melted', 'melting'], 'The result clause uses will + base verb.'],
      ['Which sentence is correct?', 'I will call you if I have time.', ['I will call you if I will have time.', 'I call you if I will have time.', 'I will called you if I have time.'], 'No will in the if-clause.'],
    ],
  },
  {
    title: 'The passive voice',
    sub: 'English is spoken here. The bridge was built in 1990.',
    objectives: ['Form the passive with be + past participle.', 'Choose the passive when the action matters more than the doer.'],
    body: 'Form the passive with the correct form of be + past participle: is made, are sold, was built, were written. Use it when the doer is unknown, obvious or less important. Add by + agent only when it is useful information: The novel was written by Nguyen Du.',
    examples: ['Rice is grown in the Mekong Delta.', 'The emails were sent yesterday.', 'The bridge was designed by a Japanese company.'],
    practice: 'Rewrite five active sentences from a news article in the passive.',
    q: [
      ['Coffee ___ in the Central Highlands.', 'is grown', ['grows by', 'is grew', 'growing'], 'Present passive: is + past participle.'],
      ['The letters ___ yesterday.', 'were delivered', ['was delivered', 'are delivered', 'delivered by'], 'Plural past passive: were + past participle.'],
      ['When is the passive most useful?', 'When the doer is unknown or unimportant', ['When the doer is the most important', 'Only in questions', 'Only with names'], 'The focus is on the action or result.'],
    ],
  },
]);

// ==================== Vocabulary in Context (Vocabulary, intermediate) ====================
const vocabContext = course('vocab-context', [
  {
    title: 'Collocations',
    sub: 'make a decision · heavy rain · take a photo',
    objectives: ['Recognise common word partnerships.', 'Avoid unnatural combinations.'],
    body: 'Collocations are words that naturally go together. English says heavy rain (not strong rain), make a decision (not do a decision), take a photo and pay attention. Learning words in chunks makes your writing sound natural.',
    examples: ['We need to make a decision today.', 'There was heavy traffic this morning.', 'Please pay attention to the instructions.'],
    practice: 'Make a list of ten collocations from a text you read this week.',
    q: [
      ['There was ___ rain last night.', 'heavy', ['strong', 'big', 'fat'], 'The natural collocation is heavy rain.'],
      ['Which is natural?', 'make a decision', ['do a decision', 'take a decision of', 'give a decision'], 'Make a decision is the standard collocation.'],
      ['Please ___ attention.', 'pay', ['give out', 'make', 'do'], 'Pay attention is a fixed collocation.'],
    ],
  },
  {
    title: 'Common phrasal verbs',
    sub: 'look up · find out · give up · set up',
    objectives: ['Understand common phrasal verbs in context.', 'Replace phrasal verbs with formal equivalents.'],
    body: 'A phrasal verb is a verb + particle with its own meaning: look up (search for information), find out (discover), give up (stop trying), set up (start or establish), carry out (do or perform). Phrasal verbs are common in everyday writing; formal writing often uses a single verb instead (find out → discover).',
    examples: ['Look the word up in a dictionary.', 'We need to find out the cause.', 'They set up the company in 2015.'],
    practice: 'Write six sentences using six phrasal verbs, then rewrite them with formal one-word verbs.',
    q: [
      ['I didn’t know the word, so I ___ in a dictionary.', 'looked it up', ['looked up it', 'looked it on', 'looked after it'], 'With pronouns the object goes between verb and particle.'],
      ['“Give up” means ___.', 'stop trying', ['start again', 'give a present', 'go upstairs'], 'Give up = quit.'],
      ['A formal word for “carry out” is ___.', 'conduct', ['carry', 'hold up', 'take off'], 'Researchers conduct (carry out) studies.'],
    ],
  },
  {
    title: 'Prefixes and suffixes',
    sub: 'un-happy · re-write · care-ful · develop-ment',
    objectives: ['Use prefixes to change meaning.', 'Use suffixes to change word class.'],
    body: 'Prefixes change meaning: un-, in-, im-, dis- make opposites (unhappy, impossible, disagree); re- means again (rewrite); pre- means before (preview). Suffixes change word class: -ment and -tion make nouns (development, information), -ful and -less make adjectives (helpful, useless), -ly makes adverbs (quickly).',
    examples: ['It is impossible to finish today.', 'The development of the city was fast.', 'Thank you — that was very helpful.'],
    practice: 'Choose five base words and build as many word forms as you can with prefixes and suffixes.',
    q: [
      ['The opposite of “possible” is ___.', 'impossible', ['unpossible', 'dispossible', 'inpossible'], 'Words beginning with p often take im-.'],
      ['Which word is a noun?', 'improvement', ['improve', 'improved', 'improving'], '-ment forms a noun.'],
      ['“Rewrite” means ___.', 'write again', ['write before', 'not write', 'write badly'], 're- means again.'],
    ],
  },
  {
    title: 'Formal and informal words',
    sub: 'get → receive · buy → purchase · help → assist',
    objectives: ['Recognise formal and informal synonyms.', 'Choose vocabulary that suits the reader.'],
    body: 'Many everyday words have more formal synonyms that suit reports and official emails: get → receive or obtain, buy → purchase, help → assist, ask for → request, enough → sufficient. Informal words are fine in messages to friends; match the word to the reader and situation.',
    examples: ['Informal: I got your email.', 'Formal: I have received your email.', 'Formal: Please do not hesitate to request further information.'],
    practice: 'Rewrite an informal message to a friend as a formal email to a company.',
    q: [
      ['A formal word for “buy” is ___.', 'purchase', ['grab', 'pick', 'shop'], 'Purchase is used in formal contexts.'],
      ['Which sentence is more formal?', 'We would like to request further details.', ['Can you tell us more?', 'Tell us more, OK?', 'More info pls.'], 'Request and further details are formal.'],
      ['“Sufficient” means ___.', 'enough', ['too much', 'missing', 'quick'], 'Sufficient is the formal word for enough.'],
    ],
  },
  {
    title: 'Confusing words',
    sub: 'make/do · say/tell · borrow/lend · affect/effect',
    objectives: ['Choose between commonly confused words.', 'Learn the grammar patterns that go with them.'],
    body: 'Some pairs are often confused. Make is for creating (make a cake, make a mistake); do is for tasks (do homework, do the shopping). Tell needs a person (tell me); say does not (say hello). Borrow = take temporarily; lend = give temporarily. Affect is usually a verb; effect is usually a noun.',
    examples: ['Can you lend me your pen? / Can I borrow your pen?', 'She told me the answer.', 'The weather affected our plans; the effect was serious.'],
    practice: 'Write one sentence for each word in the four pairs.',
    q: [
      ['Can I ___ your charger for an hour?', 'borrow', ['lend', 'loan to', 'give'], 'You borrow from someone.'],
      ['She ___ me that the meeting was cancelled.', 'told', ['said', 'spoke', 'talked'], 'Tell takes a person as the object.'],
      ['I always ___ my homework after dinner.', 'do', ['make', 'take', 'have'], 'Do is used with tasks like homework.'],
    ],
  },
  {
    title: 'Word families',
    sub: 'success · succeed · successful · successfully',
    objectives: ['Use the right form of a word in a sentence.', 'Identify the word class needed by a gap.'],
    body: 'A word family contains the noun, verb, adjective and adverb forms of one idea: success (noun), succeed (verb), successful (adjective), successfully (adverb). To fill a gap, decide what the sentence needs: after an article you usually need a noun; before a noun an adjective; after a verb often an adverb.',
    examples: ['Her success surprised everyone.', 'He succeeded in his second attempt.', 'They completed the project successfully.'],
    practice: 'Build a four-form table for decide, create, compete and economy.',
    q: [
      ['The project was a great ___.', 'success', ['succeed', 'successful', 'successfully'], 'After a great you need a noun.'],
      ['She answered the questions ___.', 'confidently', ['confident', 'confidence', 'confide'], 'The verb answered is modified by an adverb.'],
      ['We need to make a ___.', 'decision', ['decide', 'decisive', 'decisively'], 'After make a you need a noun.'],
    ],
  },
]);

// ==================== Writing for Work (Writing, intermediate) ====================
const workplace = course('workplace', [
  {
    title: 'Formal email structure',
    sub: 'Subject line · greeting · purpose · action · closing',
    objectives: ['Organise a formal email in five parts.', 'Write a clear subject line.'],
    body: 'A clear work email has a specific subject line, a formal greeting (Dear Ms Nguyen,), the purpose in the first sentence, the necessary details and a clear request or next step, then a closing (Kind regards,) and your full name. Keep paragraphs short and one topic per email when possible.',
    examples: ['Subject: Request for meeting room on 12 May', 'Dear Mr Pham, I am writing to request…', 'Kind regards, Tran Thi Lan'],
    practice: 'Write a formal email to book a meeting room, using all five parts.',
    q: [
      ['Which subject line is best?', 'Invoice 2045 — payment due 30 June', ['Hello', 'Important!!!', 'Question'], 'It is specific and tells the reader what to expect.'],
      ['Which greeting is formal?', 'Dear Ms Hoa,', ['Hey Hoa!', 'Yo,', 'Hi there!!'], 'Dear + title + surname or name is formal.'],
      ['Where should the purpose of the email be?', 'In the first sentence', ['After the closing', 'Only in the attachment', 'In the last paragraph'], 'Busy readers need the purpose immediately.'],
    ],
  },
  {
    title: 'Polite requests',
    sub: 'Could you…? I would be grateful if…',
    objectives: ['Make polite requests in writing.', 'Soften direct language.'],
    body: 'Direct imperatives (Send me the file) can sound rude in work emails. Use softer forms: Could you…? Would you mind + -ing? I would be grateful if you could… Please let me know if… Add a reason and a deadline so the request is clear.',
    examples: ['Could you send me the file by Friday?', 'Would you mind checking the figures?', 'I would be grateful if you could confirm the date.'],
    practice: 'Rewrite five direct requests as polite requests.',
    q: [
      ['Would you mind ___ the report?', 'checking', ['to check', 'check', 'checked'], 'Would you mind is followed by -ing.'],
      ['Which request is the most polite?', 'I would be grateful if you could reply by Monday.', ['Reply by Monday.', 'You must reply Monday.', 'Monday reply now.'], 'It is indirect and polite.'],
      ['Could you ___ me the agenda?', 'send', ['to send', 'sending', 'sent'], 'Could + base verb.'],
    ],
  },
  {
    title: 'Reporting progress',
    sub: 'We have completed… We are currently… We will…',
    objectives: ['Write a short progress update.', 'Use tenses for done, ongoing and planned work.'],
    body: 'A progress update tells the reader what has been done (present perfect: We have completed the survey), what is happening now (present continuous: We are analysing the data) and what comes next (will / going to: We will send the report on Friday). Mention any problems and how you will solve them.',
    examples: ['We have finished the first draft.', 'The team is currently testing the app.', 'We will deliver the final version next week.'],
    practice: 'Write a 100-word progress update on a project you are working on.',
    q: [
      ['For work that is already done, use ___.', 'the present perfect', ['the present continuous', 'will', 'the first conditional'], 'We have completed… describes finished work with a present result.'],
      ['We ___ the data at the moment.', 'are analysing', ['analysed', 'will analysed', 'have analyse'], 'Ongoing work uses the present continuous.'],
      ['What else should a progress update include?', 'Problems and next steps', ['Personal opinions about colleagues', 'Jokes', 'The company’s history'], 'Readers need to know risks and what happens next.'],
    ],
  },
  {
    title: 'Meeting notes',
    sub: 'Attendees · decisions · actions · deadlines',
    objectives: ['Write clear meeting notes.', 'Record actions with an owner and a deadline.'],
    body: 'Meeting notes record who attended, the main decisions and the action points. Each action should have an owner and a deadline: “Lan to send the budget by 15 May.” Use short, factual sentences and the past tense for decisions (The team agreed…).',
    examples: ['Attendees: An, Bao, Lan', 'Decision: The launch was moved to June.', 'Action: Bao to update the website by 20 May.'],
    practice: 'Write notes for a short team meeting with three decisions and three actions.',
    q: [
      ['A good action point includes ___.', 'an owner and a deadline', ['only a topic', 'a long explanation', 'the meeting room number'], 'People need to know who does what by when.'],
      ['Which line is a clear action point?', 'Minh to send the slides by Thursday.', ['Slides.', 'Someone should maybe do slides.', 'We talked about slides a lot.'], 'Owner + task + deadline.'],
      ['Decisions in meeting notes usually use ___.', 'the past tense', ['the future perfect', 'questions', 'the imperative only'], 'Notes record what was agreed.'],
    ],
  },
  {
    title: 'Complaints and apologies',
    sub: 'I am writing to complain about… We apologise for…',
    objectives: ['Write a polite, clear complaint.', 'Reply to a complaint with an apology and a solution.'],
    body: 'A complaint states the problem with facts (order number, date), explains the effect and asks for a specific solution, while staying polite. A reply thanks the customer, apologises, explains briefly and offers a concrete solution.',
    examples: ['I am writing to complain about order 3321, which arrived damaged.', 'I would like a replacement or a full refund.', 'We apologise for the inconvenience and will send a replacement today.'],
    practice: 'Write a complaint about a late delivery and the company’s reply.',
    q: [
      ['Which sentence is a polite complaint?', 'Unfortunately, the item I received on 3 May was damaged.', ['Your company is terrible!', 'Fix it now.', 'I hate this product.'], 'It is factual and polite.'],
      ['A good complaint asks for ___.', 'a specific solution', ['nothing', 'an apology only from the CEO', 'a discount on everything forever'], 'Say what you want: refund, replacement, repair.'],
      ['We apologise ___ the delay.', 'for', ['about', 'of', 'to'], 'Apologise for + noun.'],
    ],
  },
  {
    title: 'Short reports',
    sub: 'Introduction · findings · recommendations',
    objectives: ['Organise a short report with headings.', 'Make recommendations with should and recommend.'],
    body: 'A short report has a title, an introduction stating its purpose, findings presented under headings or bullet points, and recommendations. Use neutral, factual language. Recommend + -ing or recommend that + subject + base verb: We recommend introducing… / We recommend that the company hire…',
    examples: ['Purpose: This report examines staff satisfaction.', 'Findings: 70% of staff want flexible hours.', 'Recommendation: We recommend introducing flexible working.'],
    practice: 'Write a 150-word report on the facilities at your university with two recommendations.',
    q: [
      ['We recommend ___ a new system.', 'introducing', ['to introduce', 'introduce to', 'introduced'], 'Recommend + -ing.'],
      ['What does the introduction of a report state?', 'Its purpose', ['The final answer only', 'Jokes', 'The writer’s hobbies'], 'Readers first need to know why the report exists.'],
      ['Report language should be ___.', 'neutral and factual', ['emotional', 'full of slang', 'very personal'], 'Reports present findings objectively.'],
    ],
  },
]);

export const libraryPart2 = Object.fromEntries([...writing, ...grammar, ...vocabContext, ...workplace]);

// ==================== Academic Reading (Reading, advanced) ====================
const academicReading = course('academic-reading', [
  {
    title: 'Skimming and scanning long texts',
    sub: 'Skim for the gist, scan for the detail',
    objectives: ['Skim an academic text using titles, abstracts and topic sentences.', 'Decide when to skim, scan or read closely.'],
    body: 'Skimming means reading quickly for the general idea: the title, abstract, headings, first and last paragraphs and topic sentences. Scanning means searching for a specific item such as a figure or a name. Read closely only the sections that answer your purpose — academic readers rarely read every word.',
    examples: ['Purpose: Is this article relevant to my essay? → skim the abstract.', 'Purpose: What sample size was used? → scan the Method section.', 'Purpose: How did the author reach the conclusion? → read the Discussion closely.'],
    practice: 'Skim three journal abstracts in five minutes and rank them by relevance to one research question.',
    q: [
      ['To decide quickly if an article is relevant, you should first ___.', 'skim the abstract and headings', ['read every reference', 'translate the whole text', 'scan for one number'], 'Skimming gives the gist fast.'],
      ['To find the year a study was published, you should ___.', 'scan for a date', ['skim the conclusion', 'read the full introduction', 'summarise the article'], 'Scanning targets specific items.'],
      ['Which part usually summarises a whole research article?', 'The abstract', ['The reference list', 'The acknowledgements', 'The appendix'], 'An abstract is a short summary of the paper.'],
    ],
  },
  {
    title: 'Following an argument',
    sub: 'Claim · reasons · evidence · counter-argument',
    objectives: ['Identify the writer’s main claim.', 'Separate evidence from counter-arguments.'],
    body: 'Academic texts build arguments: a claim (the position), reasons, evidence (data, studies, examples) and often a counter-argument that the writer then answers. Phrases such as it could be argued that or critics claim introduce opposing views; however and nevertheless often bring the writer back to their own position.',
    examples: ['Claim: Remote work increases productivity.', 'Counter-argument: Critics claim it reduces collaboration.', 'Response: However, recent surveys suggest collaboration tools reduce this problem.'],
    practice: 'Map the claim, two reasons and one counter-argument in an opinion article.',
    q: [
      ['“Critics claim that…” usually introduces ___.', 'an opposing view', ['the writer’s conclusion', 'a definition', 'a statistic'], 'It reports someone else’s opposing position.'],
      ['Evidence in an academic text is usually ___.', 'data, research findings or examples', ['the writer’s feelings', 'the title', 'a question'], 'Evidence supports a claim.'],
      ['After a counter-argument, “Nevertheless,…” usually shows ___.', 'a return to the writer’s position', ['agreement with the critics', 'the end of the text', 'a new topic'], 'It signals that the writer keeps their position.'],
    ],
  },
  {
    title: 'Hedging and certainty',
    sub: 'may · suggests · is likely to · clearly',
    objectives: ['Recognise how certain a writer is.', 'Interpret hedging language accurately.'],
    body: 'Academic writers show how certain they are. Hedges reduce certainty: may, might, could, suggests, appears to, is likely to, tends to. Boosters increase it: clearly, demonstrates, undoubtedly. When answering reading questions, a claim that “may” be true is not the same as one that “is” true.',
    examples: ['The results suggest a link between sleep and memory.', 'This may be due to the small sample.', 'The data clearly demonstrate a decline.'],
    practice: 'Highlight hedges and boosters in a scientific news article and rate each claim’s certainty from 1 to 5.',
    q: [
      ['Which verb shows the LEAST certainty?', 'may', ['demonstrates', 'proves', 'shows clearly'], 'May expresses possibility.'],
      ['“The findings suggest that…” means the writer is ___.', 'fairly but not fully certain', ['completely certain', 'disagreeing', 'asking a question'], 'Suggest is a hedge.'],
      ['Which phrase is a booster?', 'clearly demonstrates', ['appears to', 'might indicate', 'tends to'], 'It increases certainty.'],
    ],
  },
  {
    title: 'Signposting language',
    sub: 'firstly · in contrast · as a result · in summary',
    objectives: ['Use signposts to predict what comes next.', 'Identify the function of a paragraph from its signposts.'],
    body: 'Signposts guide the reader through a text: sequence (firstly, subsequently), addition (furthermore, moreover), contrast (in contrast, conversely), cause and effect (as a result, consequently) and summary (in summary, overall). Reading the signposts helps you predict content and find answers faster.',
    examples: ['Furthermore, the policy reduced costs.', 'In contrast, rural areas saw little change.', 'Consequently, demand fell sharply.'],
    practice: 'List every signpost in a two-page article and label its function.',
    q: [
      ['“Consequently” signals ___.', 'a result', ['a contrast', 'an example', 'a definition'], 'Consequently = as a result.'],
      ['Which signpost introduces a contrast?', 'Conversely', ['Moreover', 'Firstly', 'For instance'], 'Conversely shows an opposite situation.'],
      ['“In summary” is usually found ___.', 'near the end of a section', ['in the title', 'before the introduction', 'in the reference list'], 'It introduces a summing-up.'],
    ],
  },
  {
    title: 'Reading data descriptions',
    sub: 'rose sharply · remained stable · accounted for',
    objectives: ['Understand language describing figures and trends.', 'Check descriptions against the data.'],
    body: 'Texts often describe charts and tables: increase/rise/grow, decrease/fall/decline, remain stable, peak, fluctuate. Adverbs show degree: sharply, significantly, slightly, gradually. Accounted for X% describes a share of a total. Always check that the words match the numbers.',
    examples: ['Sales rose sharply from 2 to 5 million.', 'Unemployment remained stable at 3%.', 'Students accounted for 40% of users.'],
    practice: 'Write three sentences describing a chart, then check a partner’s sentences against the chart.',
    q: [
      ['A change from 50 to 52 is best described as ___.', 'a slight increase', ['a sharp rise', 'a dramatic fall', 'a peak'], 'A small change upwards is slight.'],
      ['“Remained stable” means the figure ___.', 'did not change much', ['rose quickly', 'fell to zero', 'doubled'], 'Stable = steady.'],
      ['“Women accounted for 60% of participants” means ___.', '60% of the participants were women', ['60 women participated in total', 'women chose 60 answers', 'women counted the participants'], 'Account for = form a part of the total.'],
    ],
  },
  {
    title: 'Critical reading',
    sub: 'Is the evidence strong enough for the claim?',
    objectives: ['Evaluate the quality of evidence.', 'Notice overgeneralisation and bias.'],
    body: 'Critical readers ask: Who wrote this and why? Is the evidence recent, relevant and sufficient? Does the conclusion go further than the evidence (overgeneralisation)? A claim about “all students” based on 20 students in one school is weak. Look for missing information and alternative explanations.',
    examples: ['Weak: A survey of 15 people proves everyone prefers e-books.', 'Stronger: A national survey of 5,000 adults found 62% preferred e-books.', 'Question: Who funded the study?'],
    practice: 'Choose one claim from an online article and write three questions to test its evidence.',
    q: [
      ['“Ten users liked the app, so all users will love it.” The problem is ___.', 'overgeneralisation from a small sample', ['the sentence is too short', 'there is no verb', 'it uses numbers'], 'The conclusion goes beyond the evidence.'],
      ['Which is the strongest evidence?', 'A large, recent study published in a reviewed journal', ['A single anonymous comment', 'An advertisement', 'A rumour on social media'], 'Size, recency and review increase reliability.'],
      ['A critical reader should ask ___.', 'who wrote the text and why', ['how many pages it has', 'what font it uses', 'how long the title is'], 'Purpose and source affect reliability.'],
    ],
  },
]);

// ==================== Academic Writing (Writing, advanced) ====================
const academicWriting = course('academic-writing', [
  {
    title: 'Academic register',
    sub: 'Formal, impersonal and precise',
    objectives: ['Recognise features of academic style.', 'Replace informal language with academic alternatives.'],
    body: 'Academic writing is formal and precise: avoid contractions (don’t → do not), vague words (things, stuff, a lot of → numerous, considerable), and direct questions to the reader. Prefer impersonal structures (It is argued that…, This study examines…) and precise verbs (investigate, demonstrate, indicate).',
    examples: ['Informal: Lots of people think it’s a big problem.', 'Academic: Many researchers consider it a significant problem.', 'This essay examines the causes of urban migration.'],
    practice: 'Rewrite an informal paragraph from a blog in academic style.',
    q: [
      ['Which sentence is most academic?', 'The results indicate a considerable increase.', ['The results show a big jump, right?', 'Results? Huge increase!', 'We got loads more.'], 'Formal, precise and impersonal.'],
      ['An academic alternative to “a lot of” is ___.', 'numerous', ['loads of', 'tons of', 'heaps of'], 'Numerous is formal.'],
      ['Which should you avoid in academic writing?', 'Contractions such as don’t', ['Precise verbs', 'Evidence', 'Clear topic sentences'], 'Write do not instead of don’t.'],
    ],
  },
  {
    title: 'Thesis statements',
    sub: 'Your position and the main points, in one sentence',
    objectives: ['Write a clear, arguable thesis statement.', 'Preview the essay’s structure.'],
    body: 'A thesis statement, usually at the end of the introduction, states your position and often previews the main points. It must be arguable (someone could disagree) and specific. A fact or a topic is not a thesis.',
    examples: ['Topic only: This essay is about online learning.', 'Fact: Many universities offer online courses.', 'Thesis: Universities should keep online options because they widen access and lower costs.'],
    practice: 'Write thesis statements for three essay questions from past exams.',
    q: [
      ['Which is a strong thesis statement?', 'Cities should ban cars from their centres because this reduces pollution and accidents.', ['This essay is about cars.', 'There are many cars in cities.', 'Cars were invented in the 19th century.'], 'It takes a position and gives reasons.'],
      ['Where is the thesis statement usually placed?', 'At the end of the introduction', ['In the conclusion only', 'In the title', 'In the reference list'], 'It closes the introduction and guides the essay.'],
      ['A thesis must be ___.', 'arguable and specific', ['a well-known fact', 'a question', 'very general'], 'Readers should be able to disagree.'],
    ],
  },
  {
    title: 'Paraphrasing',
    sub: 'Same meaning, new words and structure, with a citation',
    objectives: ['Paraphrase a source sentence accurately.', 'Change both words and structure and cite the source.'],
    body: 'To paraphrase, understand the original, then rewrite it from memory using different vocabulary and sentence structure while keeping the meaning. Change word forms (increase → an increase), voice (active → passive) and order. Always cite the source: changing a few words only is still plagiarism.',
    examples: ['Original: Young people use social media more than any other age group.', 'Paraphrase: Social media use is highest among the younger generation (Nguyen, 2023).', 'Not acceptable: Young people use social networks more than any other age group.'],
    practice: 'Paraphrase three sentences from an article and compare your versions with the originals.',
    q: [
      ['A good paraphrase ___.', 'keeps the meaning but changes words and structure', ['changes only one word', 'copies the sentence in quotation marks', 'changes the meaning'], 'Both vocabulary and structure should change.'],
      ['Do you need to cite a paraphrase?', 'Yes, always', ['No, never', 'Only if it is long', 'Only for books'], 'The idea still belongs to the source.'],
      ['Original: “Prices rose quickly in 2022.” Best paraphrase:', 'There was a rapid increase in prices in 2022.', ['Prices rose quickly during 2022.', 'Prices rose very quickly in 2022.', 'In 2022 prices fell.'], 'New words and structure with the same meaning.'],
    ],
  },
  {
    title: 'Cohesion',
    sub: 'Reference, substitution and linking across sentences',
    objectives: ['Connect sentences smoothly.', 'Avoid repetition with reference words and synonyms.'],
    body: 'Cohesive writing links each sentence to the one before. Start sentences with known information and end with new information. Use reference words (this approach, these findings), synonyms and linking adverbials (furthermore, as a result) instead of repeating the same noun.',
    examples: ['Many cities have introduced bike-sharing schemes. These schemes reduce short car journeys.', 'This approach, however, requires investment.', 'As a result, congestion has fallen.'],
    practice: 'Improve the cohesion of a paragraph by adding three reference words and two linking adverbials.',
    q: [
      ['“Researchers tested a new vaccine. ___ showed strong results.” Best choice:', 'This vaccine', ['A vaccine', 'Vaccines', 'Researchers'], 'This refers back to the vaccine just mentioned.'],
      ['Cohesion means ___.', 'sentences are clearly connected', ['every sentence is short', 'every sentence starts with I', 'the text has a title'], 'Readers can follow the links between ideas.'],
      ['Which phrase best links to a previous result?', 'As a result,', ['Once upon a time,', 'By the way,', 'Anyway,'], 'It signals a consequence.'],
    ],
  },
  {
    title: 'Describing data in writing',
    sub: 'Overview first, then key figures',
    objectives: ['Write an overview of a chart.', 'Support statements with accurate figures.'],
    body: 'When describing a chart or table, first give an overview of the main trend or the biggest difference, without detailed numbers. Then report key figures and comparisons accurately. Use a range of language: rose by 20%, reached a peak of, was twice as high as, while/whereas for comparison.',
    examples: ['Overall, online sales increased while in-store sales declined.', 'Online sales rose from 20% to 45% between 2015 and 2025.', 'Spending in the city was twice as high as in rural areas.'],
    practice: 'Write a 150-word description of a chart from a news website, starting with an overview.',
    q: [
      ['What should the overview contain?', 'The main trend or the biggest difference', ['Every single number', 'Your opinion', 'The chart’s colours'], 'An overview summarises the big picture.'],
      ['From 10% to 20% means the figure ___.', 'doubled', ['halved', 'tripled', 'remained stable'], '20 is twice 10.'],
      ['Which word best compares two figures in one sentence?', 'whereas', ['therefore', 'firstly', 'for example'], 'Whereas contrasts two facts.'],
    ],
  },
  {
    title: 'Writing conclusions',
    sub: 'Restate, summarise, look ahead — no new arguments',
    objectives: ['Write an effective essay conclusion.', 'Avoid adding new arguments at the end.'],
    body: 'A conclusion restates the thesis in new words, briefly summarises the main points and ends with a final thought such as an implication, recommendation or prediction. Do not introduce new arguments or evidence, and avoid simply copying the introduction.',
    examples: ['In conclusion, online learning widens access and reduces costs.', 'These benefits suggest that universities should invest further in digital teaching.', 'Future research could examine long-term outcomes.'],
    practice: 'Write conclusions for two essays you wrote earlier, following the three-part pattern.',
    q: [
      ['Which should NOT appear in a conclusion?', 'A completely new argument', ['A restated thesis', 'A brief summary', 'A recommendation'], 'New arguments belong in the body.'],
      ['A conclusion should restate the thesis ___.', 'in different words', ['word for word', 'as a question', 'in a footnote'], 'Avoid copying the introduction.'],
      ['Which is a good final thought?', 'Governments should therefore review current policy.', ['That is all I want to say.', 'Thanks for reading!', 'Anyway, whatever.'], 'It gives an implication or recommendation.'],
    ],
  },
]);

// ==================== Exam Foundations (Exam: reading & writing, intermediate) ====================
const exam = course('exam', [
  {
    title: 'Understanding the exam format',
    sub: 'Know the tasks, timing and marking',
    objectives: ['Describe the reading and writing tasks of a typical English exam.', 'Plan time for each task.'],
    body: 'Before you practise, learn the format: how many reading passages and question types, how many writing tasks, how long each section lasts and how answers are marked. Read the marking criteria for writing — usually task response, organisation, vocabulary and grammar — and practise with the real time limits.',
    examples: ['Reading: 3 passages, 40 questions, 60 minutes.', 'Writing: Task 1 (≥150 words) and Task 2 (≥250 words) in 60 minutes.', 'Spend about 20 minutes on Task 1 and 40 on Task 2.'],
    practice: 'Make a one-page summary of the reading and writing sections of the exam you are preparing for.',
    q: [
      ['Why should you read the writing marking criteria?', 'To know what examiners reward', ['To find the answers', 'To learn the reading passages', 'To skip the instructions'], 'Criteria show what a high score requires.'],
      ['Task 2 is worth more than Task 1. You should ___.', 'spend more time on Task 2', ['skip Task 2', 'spend equal time on both', 'do Task 2 last with 5 minutes left'], 'Allocate time by weight.'],
      ['The best way to prepare for timing is to ___.', 'practise with real time limits', ['never use a timer', 'only read answer keys', 'memorise essays'], 'Timed practice builds exam speed.'],
    ],
  },
  {
    title: 'Matching headings',
    sub: 'Match each paragraph to its main idea',
    objectives: ['Identify the main idea of each paragraph.', 'Avoid distractor headings that match only one detail.'],
    body: 'In matching-headings tasks there are more headings than paragraphs. Read each paragraph’s first and last sentences to find its main idea, then choose the heading that summarises the whole paragraph. Distractors often repeat a word from one detail — a matching word does not mean a matching idea.',
    examples: ['Paragraph about costs, benefits and funding of a metro → “Financing a major project”.', 'Distractor: “The history of trains” because the paragraph mentions 1902 once.', 'Cross out headings as you use them.'],
    practice: 'Do one matching-headings task and explain in one line why each wrong heading is wrong.',
    q: [
      ['A heading should match ___.', 'the main idea of the whole paragraph', ['one word in the paragraph', 'the first word only', 'the longest sentence'], 'Headings summarise paragraphs.'],
      ['A heading repeats a word from one detail in the paragraph. It is probably ___.', 'a distractor', ['always correct', 'the title', 'the answer to every paragraph'], 'Word matching is a common trap.'],
      ['There are usually ___ headings than paragraphs.', 'more', ['fewer', 'exactly the same number of', 'no'], 'Extra headings make the task harder.'],
    ],
  },
  {
    title: 'True / False / Not Given',
    sub: 'Does the text agree, contradict, or say nothing?',
    objectives: ['Decide whether information is true, false or not given.', 'Distinguish “false” from “not given”.'],
    body: 'TRUE: the text says the same thing. FALSE: the text says the opposite. NOT GIVEN: the text does not give enough information to decide. Do not use your own knowledge. Watch qualifiers like all, some, always and only — they often decide the answer.',
    examples: ['Text: “Some students prefer online classes.” Statement: “All students prefer online classes.” → FALSE.', 'Text says nothing about prices. Statement about price → NOT GIVEN.', 'Same meaning in different words → TRUE.'],
    practice: 'Do 15 True/False/Not Given questions and note the qualifier that decided each one.',
    q: [
      ['Text: “The library opened in 1990.” Statement: “The library is the oldest in the city.”', 'NOT GIVEN', ['TRUE', 'FALSE', 'Both TRUE and FALSE'], 'The text does not compare it with other libraries.'],
      ['Text: “Only members can borrow books.” Statement: “Anyone can borrow books.”', 'FALSE', ['TRUE', 'NOT GIVEN', 'Cannot be answered'], 'The text contradicts the statement.'],
      ['Text: “The bridge was completed in 2015.” Statement: “Construction of the bridge finished in 2015.”', 'TRUE', ['FALSE', 'NOT GIVEN', 'Partly false'], 'Same meaning, different words.'],
    ],
  },
  {
    title: 'Sentence and summary completion',
    sub: 'Predict the word type, then find the exact word',
    objectives: ['Predict the type of word needed for a gap.', 'Follow word limits exactly.'],
    body: 'Before reading, predict what each gap needs: noun, verb, adjective or number, singular or plural. Find the part of the text with the same meaning and copy the exact word(s). Check grammar and the word limit — NO MORE THAN TWO WORDS means one or two words; a third word makes the answer wrong.',
    examples: ['“The study lasted for ___ months.” → a number.', '“Visitors must wear a ___.” → a singular noun.', 'Limit TWO WORDS: “safety helmet” ✓, “a safety helmet” ✗.'],
    practice: 'Complete a summary task and check every answer for grammar and word limit.',
    q: [
      ['“The museum attracts over ___ visitors each year.” What type of answer is needed?', 'A number', ['A verb', 'An adjective', 'A name'], 'Over ___ visitors needs a quantity.'],
      ['Limit: NO MORE THAN TWO WORDS. Which answer is invalid?', 'the main entrance', ['main entrance', 'entrance', 'gate'], 'The main entrance has three words.'],
      ['Answers for completion tasks should be ___.', 'copied exactly from the text', ['paraphrased freely', 'from your own knowledge', 'in capital letters only'], 'Use the text’s exact words.'],
    ],
  },
  {
    title: 'Planning a written answer',
    sub: 'Five minutes of planning saves fifteen of rewriting',
    objectives: ['Analyse a writing question.', 'Make a quick paragraph plan before writing.'],
    body: 'Underline the key words of the question and identify what it asks you to do (agree/disagree, discuss both views, explain causes and solutions). Write a plan: your position, two main ideas with one example each, and a conclusion. A short plan keeps the answer relevant and well organised.',
    examples: ['Question: Some people think… Discuss both views and give your opinion.', 'Plan: Intro + view A + view B + my opinion + conclusion.', 'Example for each body paragraph.'],
    practice: 'Write plans (not essays) for five different essay questions in 25 minutes.',
    q: [
      ['“Discuss both views and give your opinion.” Your essay must ___.', 'cover both views and state your opinion', ['describe only one view', 'avoid giving an opinion', 'list facts only'], 'Answer every part of the question.'],
      ['How long should you usually spend planning a 40-minute essay?', 'About five minutes', ['None', 'Thirty minutes', 'The whole time'], 'A short plan is efficient.'],
      ['The main purpose of a plan is to ___.', 'keep the answer relevant and organised', ['increase the word count', 'copy the question', 'impress with long words'], 'Planning improves structure and relevance.'],
    ],
  },
  {
    title: 'Time management and checking',
    sub: 'Move on, mark it, come back',
    objectives: ['Manage time across reading questions.', 'Check answers efficiently.'],
    body: 'Do not spend too long on one question: if you are stuck, guess, mark it and move on. Answer every question — there is usually no penalty for wrong answers. Leave the last few minutes to transfer answers carefully and check spelling, plurals and word limits.',
    examples: ['Rule: about 1.5 minutes per reading question.', 'Mark difficult questions with a star and return later.', 'Check spelling: “environment”, not “enviroment”.'],
    practice: 'Do a full timed reading test and record how long you spent on each passage.',
    q: [
      ['You are stuck on a question. You should ___.', 'guess, mark it and move on', ['stay until you are sure', 'leave the exam', 'skip all remaining questions'], 'Time is limited; return later.'],
      ['Should you leave any question unanswered?', 'No — answer every question', ['Yes, leave difficult ones blank', 'Only in the last passage', 'Only true/false questions'], 'Usually there is no penalty for a wrong answer.'],
      ['What should you check in the final minutes?', 'Spelling, plurals and word limits', ['The cover page design', 'Your handwriting style only', 'Nothing'], 'Small errors lose marks.'],
    ],
  },
]);

// ==================== IELTS Reading & Writing (Exam, advanced) ====================
const ielts = course('ielts-prep', [
  {
    title: 'Writing Task 1 overview',
    sub: 'Report the main features — no opinions',
    objectives: ['Describe what Writing Task 1 requires.', 'Write an introduction by paraphrasing the prompt.'],
    body: 'In Academic Writing Task 1 you describe a chart, table, map or process in at least 150 words in about 20 minutes. Paraphrase the prompt in the introduction, give a clear overview of the main features and support it with key data. Do not give opinions or reasons that are not shown.',
    examples: ['Prompt: The graph shows car ownership in three countries, 2000–2020.', 'Introduction: The line graph compares the number of cars owned in three nations over two decades.', 'Overview: Car ownership rose in all three countries, most steeply in China.'],
    practice: 'Write introductions and overviews for three Task 1 prompts.',
    q: [
      ['Task 1 should include ___.', 'an overview of the main features', ['your personal opinion', 'reasons not shown in the chart', 'a conclusion with recommendations'], 'The overview is essential for a good score.'],
      ['The minimum length for Task 1 is ___.', '150 words', ['50 words', '250 words', '400 words'], 'Task 1 requires at least 150 words.'],
      ['A good introduction ___.', 'paraphrases the prompt', ['copies the prompt exactly', 'states your opinion', 'lists every number'], 'Rewrite the prompt in your own words.'],
    ],
  },
  {
    title: 'Describing trends precisely',
    sub: 'a gradual rise · fluctuated · peaked at · bottomed out',
    objectives: ['Use a range of trend vocabulary accurately.', 'Combine verbs, nouns, adjectives and adverbs.'],
    body: 'Vary structure: verb + adverb (rose gradually), adjective + noun (a gradual rise), there was + noun (There was a sharp drop in…). Choose words that match the size of the change: slight/moderate/significant/dramatic. Use peak, fluctuate, level off and reach a low precisely.',
    examples: ['Sales rose gradually between 2010 and 2015.', 'There was a dramatic drop in 2020.', 'The figure peaked at 80% in 2018 before levelling off.'],
    practice: 'Describe one line graph in three different ways using verb, noun and “there was” structures.',
    q: [
      ['Prices went up and down repeatedly. They ___.', 'fluctuated', ['peaked', 'levelled off', 'doubled'], 'Fluctuate = rise and fall irregularly.'],
      ['Choose the correct structure.', 'There was a sharp increase in sales.', ['There was a sharply increase in sales.', 'There was sharp increased sales.', 'There were sharply increase.'], 'Adjective + noun after there was.'],
      ['The highest point on a graph is its ___.', 'peak', ['plateau', 'dip', 'trough'], 'A peak is the maximum.'],
    ],
  },
  {
    title: 'Writing Task 2 essay types',
    sub: 'Opinion · discussion · problem–solution · advantages–disadvantages',
    objectives: ['Identify the type of Task 2 question.', 'Choose a matching structure.'],
    body: 'Task 2 requires at least 250 words in about 40 minutes. Identify the type: opinion (To what extent do you agree?), discussion (Discuss both views), problem–solution (What are the causes and solutions?) or advantages–disadvantages. Each type needs a different paragraph plan; answering the wrong question lowers the Task Response score.',
    examples: ['“To what extent do you agree?” → clear opinion throughout.', '“Discuss both views and give your opinion.” → both sides + your view.', '“What problems… and how can they be solved?” → problems paragraph + solutions paragraph.'],
    practice: 'Classify ten Task 2 questions by type and write a one-line plan for each.',
    q: [
      ['“To what extent do you agree or disagree?” is a(n) ___ question.', 'opinion', ['problem–solution', 'process', 'data description'], 'It asks for your position.'],
      ['The minimum length for Task 2 is ___.', '250 words', ['150 words', '100 words', '500 words'], 'Task 2 requires at least 250 words.'],
      ['Answering a different question from the one asked mainly lowers ___.', 'Task Response', ['spelling only', 'handwriting', 'the reading score'], 'You must answer all parts of the question.'],
    ],
  },
  {
    title: 'Developing arguments with examples',
    sub: 'Point → explanation → example → link',
    objectives: ['Develop a body paragraph fully.', 'Use relevant, specific examples.'],
    body: 'A strong Task 2 body paragraph states one main point, explains why it is true, supports it with a specific example and links back to the question. Avoid listing many ideas without explanation. Examples can be realistic general cases; they do not need real statistics.',
    examples: ['Point: Public transport reduces congestion.', 'Explanation: One bus can replace dozens of private cars.', 'Example: After a new metro line opened, commuting times in many cities fell noticeably.'],
    practice: 'Rewrite a weak paragraph that lists four ideas into a strong paragraph that develops one.',
    q: [
      ['What makes a body paragraph strong?', 'One main point that is explained and supported', ['Many points with no explanation', 'Only examples', 'Only rhetorical questions'], 'Depth beats a long list.'],
      ['Which sentence is a specific example?', 'For instance, Singapore charges drivers to enter the city centre at peak times.', ['Many things happen in many places.', 'Examples exist.', 'This is very important for everyone.'], 'It is concrete and relevant.'],
      ['The last sentence of a body paragraph should usually ___.', 'link back to the question', ['introduce an unrelated idea', 'repeat the first word', 'ask the examiner a question'], 'It keeps the paragraph relevant.'],
    ],
  },
  {
    title: 'Reading: Yes / No / Not Given',
    sub: 'The writer’s views, not facts',
    objectives: ['Identify the writer’s opinions and claims.', 'Distinguish Yes/No/Not Given from True/False/Not Given.'],
    body: 'Yes/No/Not Given questions ask about the writer’s opinions or claims. YES: the writer agrees with the statement. NO: the writer disagrees. NOT GIVEN: the writer does not express a view. Look for opinion language (should, I believe, it is unfortunate that) and hedges that change strength.',
    examples: ['Writer: “Cities should invest more in cycling.” Statement: The writer supports more cycling investment. → YES', 'Writer is neutral on taxes → NOT GIVEN.', 'Writer: “The plan is unlikely to succeed.” Statement: The plan will probably work. → NO'],
    practice: 'Do one Yes/No/Not Given set and underline the opinion phrase behind each answer.',
    q: [
      ['Yes/No/Not Given questions are about ___.', 'the writer’s opinions or claims', ['dates in the text', 'the number of paragraphs', 'the title only'], 'They test the writer’s views.'],
      ['Writer: “The policy is unlikely to work.” Statement: “The writer is confident the policy will work.”', 'NO', ['YES', 'NOT GIVEN', 'TRUE'], 'The writer’s view is the opposite.'],
      ['The writer mentions a new law but gives no opinion about it. Statement: “The writer approves of the new law.”', 'NOT GIVEN', ['YES', 'NO', 'FALSE'], 'No view is expressed.'],
    ],
  },
  {
    title: 'Reading: summary completion with a word bank',
    sub: 'Grammar + meaning + synonyms',
    objectives: ['Complete a summary from a list of options.', 'Use grammar and synonyms to choose answers.'],
    body: 'When a summary has a word bank, the options are usually paraphrases, not the exact words of the text. First predict the word type and meaning for each gap, then locate the part of the passage the summary covers. Eliminate options that do not fit the grammar or the meaning. Some options are extra distractors.',
    examples: ['Gap: “The new method was considerably ___ than the old one.” → comparative adjective (cheaper / faster).', 'Text: “costs fell by half” → option: “less expensive”.', 'Cross out options that do not fit grammatically.'],
    practice: 'Complete two word-bank summaries and explain each choice using a synonym from the text.',
    q: [
      ['“The results were far more ___ than expected.” The gap needs ___.', 'an adjective', ['a verb in the past', 'a plural noun', 'an adverb of time'], 'More + adjective forms a comparative.'],
      ['Options in a word bank are usually ___.', 'paraphrases of words in the text', ['copied exactly from the text', 'unrelated to the text', 'always in the same order as the text'], 'Look for synonyms.'],
      ['Text: “numbers doubled”. Which option matches?', 'increased significantly', ['remained stable', 'fell slightly', 'disappeared'], 'Doubling is a significant increase.'],
    ],
  },
]);

export const libraryPart3 = Object.fromEntries([...academicReading, ...academicWriting, ...exam, ...ielts]);

export const libraryLessons = { ...libraryPart1, ...libraryPart2, ...libraryPart3 };
