// How to read each kind of writing in the Bible. Every chapter's reading plan takes its guidance from the type of its book.

export type Genre = 'narrative' | 'law' | 'poetry' | 'wisdom' | 'prophecy' | 'gospel' | 'letter' | 'vision';

export interface GenreGuide {
  label: string;
  /** One or two sentences on how this kind of writing works. */
  intro: string;
  /** The steps for reading a whole chapter of this kind. */
  steps: string[];
  /** Question pools; each lesson picks one from each. */
  observe: string[];
  reflect: string[];
  respond: string[];
  /** Placeholder for the note box. */
  notePrompt: string;
}

export const GENRES: Record<Genre, GenreGuide> = {
  narrative: {
    label: 'Story',
    intro: 'This is a story. Read it the way you follow any good story: notice who is there, what happens, and what changes.',
    steps: [
      'Read the whole chapter once through to get the shape of the story.',
      'Then take the lessons one at a time. Notice the people, the places, and what each person says and does.',
      'Ask what the story shows about God, and about people.',
    ],
    observe: [
      'Who is in this part, and what does each person want?',
      'What happens, in order? Say it in one sentence.',
      'Where does the scene change, and what changes with it?',
      'What does God do or say here, and what do people say about him?',
    ],
    reflect: [
      'Why do you think the writer included this scene?',
      'What does this show about the character of God?',
      'Which person do you understand best here, and why?',
    ],
    respond: [
      'Is there a choice here that you face in your own way?',
      'What is one thing you can do today because of this?',
      'Who could you tell this story to?',
    ],
    notePrompt: 'Who did what, and what stood out to you?',
  },
  law: {
    label: 'Law and instruction',
    intro: 'These are instructions given to a particular people at a particular time. Read to learn what God cares about, not only the rule itself.',
    steps: [
      'Read slowly and mark each command or instruction.',
      'Ask what each rule protects: worship, people, the poor, the whole community.',
      'Look for the reason given, which is often stated beside the command.',
    ],
    observe: [
      'What is commanded or forbidden here?',
      'Who is it for, and in what situation?',
      'What reason or promise is attached?',
    ],
    reflect: [
      'What does this show that God values?',
      'What problem in life is this rule guarding against?',
      'How does this connect to loving God and loving your neighbour?',
    ],
    respond: [
      'What value behind this still applies to how you treat people today?',
      'Where do you need to be more careful, generous or honest?',
      'What is one practical step you can take this week?',
    ],
    notePrompt: 'What does this show that God cares about?',
  },
  poetry: {
    label: 'Poetry and prayer',
    intro: 'Poems speak in pictures and feelings. Read slowly, out loud if you can, and let the words become your own.',
    steps: [
      'Read it aloud and slowly.',
      'Notice the feeling in each part: praise, pain, trust, longing.',
      'Pray it back to God in your own words.',
    ],
    observe: [
      'What feeling does this part carry?',
      'What pictures or images does the writer use?',
      'Does the mood change anywhere? What causes it?',
    ],
    reflect: [
      'What does the writer believe about God here?',
      'What does this say about being honest with God?',
      'Which line would you want to remember?',
    ],
    respond: [
      'Turn one line into your own prayer.',
      'What do you need to bring to God today in this spirit?',
      'Who could you share one of these lines with?',
    ],
    notePrompt: 'Write the line that stayed with you, or your own prayer.',
  },
  wisdom: {
    label: 'Wisdom',
    intro: 'Wisdom writing gives short, memorable lessons about how life works. They are general truths, not promises, and Job and Ecclesiastes wrestle with hard questions.',
    steps: [
      'Read one saying or speech at a time.',
      'Ask what a wise person would do here, and what a foolish person would do.',
      'Choose one line to live out today.',
    ],
    observe: [
      'What contrast or comparison is being made?',
      'What does the writer say leads to life, and what leads to harm?',
      'Who is speaking, and to whom?',
    ],
    reflect: [
      'When have you seen this to be true?',
      'What would be hard about living this out?',
      'What does this say about trusting God?',
    ],
    respond: [
      'What decision this week does this speak to?',
      'What habit would this change?',
      'Pick one line to learn by heart.',
    ],
    notePrompt: 'Which line will you carry into today?',
  },
  prophecy: {
    label: 'Prophecy',
    intro: 'The prophets spoke God’s message to real people in a real time: warning, comfort and hope. Ask first what it meant to them.',
    steps: [
      'Notice who is speaking and who is being spoken to.',
      'Find the warning and the hope. They often sit side by side.',
      'Note what God asks of people in response.',
    ],
    observe: [
      'Who is being addressed, and what is their situation?',
      'What does God accuse, warn or promise?',
      'What pictures or symbols are used?',
    ],
    reflect: [
      'What does this show about what God cares about?',
      'How is hope offered, even inside a warning?',
      'What would this have meant to the first people who heard it?',
    ],
    respond: [
      'Is there something like this in your life or community to bring to God?',
      'What comfort or call do you take from this?',
      'What is one way you can act on it?',
    ],
    notePrompt: 'What is God saying, and to whom?',
  },
  gospel: {
    label: 'Gospel',
    intro: 'The Gospels tell of the life and words of Jesus. Read as if you are there: watch what he does, listen to what he says, and see how people respond.',
    steps: [
      'Picture the scene: the place, the people, and who is listening.',
      'Pay attention to what Jesus says and does, and how people react.',
      'Ask what this shows about who Jesus is.',
    ],
    observe: [
      'Where is Jesus, and who is with him?',
      'What does Jesus say or do, and how do people respond?',
      'What question, need or conflict starts this off?',
    ],
    reflect: [
      'What does this show about who Jesus is?',
      'Why do you think people responded as they did?',
      'What surprises you here?',
    ],
    respond: [
      'What would following Jesus look like in this today?',
      'Who is like the person Jesus meets here, and how could you help?',
      'What do you want to say to Jesus after reading this?',
    ],
    notePrompt: 'What did Jesus say or do, and what does it mean for you?',
  },
  letter: {
    label: 'Letter',
    intro: 'These are letters written to real churches and people. Follow the thinking: what is the writer saying, and why?',
    steps: [
      'Read it like a letter: who wrote it, to whom, and why?',
      'Follow the flow of thought. Watch for words such as “therefore”, “because” and “so that”.',
      'Separate what God has done from what readers are asked to do.',
    ],
    observe: [
      'What is the main point of these verses?',
      'Which words link the ideas (therefore, because, so that, but)?',
      'What does the writer say God has done, and what are readers asked to do?',
    ],
    reflect: [
      'How does this change the way you see yourself or others?',
      'What is the reason behind the instruction?',
      'What question would you ask the writer?',
    ],
    respond: [
      'What is one thing to believe more firmly after this?',
      'What is one thing to do differently this week?',
      'Who could you encourage with this?',
    ],
    notePrompt: 'What is the main point, in your own words?',
  },
  vision: {
    label: 'Vision',
    intro: 'Visionary writing uses bold symbols to show that God is in charge and that justice and hope are coming. Look for the big message before the details.',
    steps: [
      'Read for the big picture before the details.',
      'Notice repeated symbols and numbers, and what they point to.',
      'Hold on to the main message: God is faithful and has the last word.',
    ],
    observe: [
      'What is seen or heard in this vision?',
      'Which images or numbers repeat?',
      'What is God, or the Lamb, shown doing?',
    ],
    reflect: [
      'What does this say about who is truly in charge?',
      'What comfort or warning was this for the first readers?',
      'What is the central message under the images?',
    ],
    respond: [
      'What would staying faithful look like for you today?',
      'What hope can you hold on to?',
      'What is worth praying about in light of this?',
    ],
    notePrompt: 'What is the big message of this vision?',
  },
};

const OF: Record<Genre, string[]> = {
  narrative: ['GEN', 'EXO', 'NUM', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'ACT'],
  law: ['LEV', 'DEU'],
  poetry: ['PSA', 'SNG', 'LAM'],
  wisdom: ['JOB', 'PRO', 'ECC'],
  prophecy: ['ISA', 'JER', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL'],
  gospel: ['MAT', 'MRK', 'LUK', 'JHN'],
  letter: ['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD'],
  vision: ['REV'],
};

export const GENRE_BY_BOOK: Record<string, Genre> = Object.fromEntries(
  (Object.entries(OF) as [Genre, string[]][]).flatMap(([genre, books]) => books.map((code) => [code, genre])),
);
