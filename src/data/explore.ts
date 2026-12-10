// Short reads for the Explore section: plain, warm articles that help people find their way around the Bible.
// Each section can quote a passage; its words are loaded from the Bible text, so they are always exact.
// Keep slug, title and summary first and in that order: scripts/prerender.mjs reads them for the article pages.
import type { Reading } from '../lib/plan.ts';

export interface ArticleSection {
  heading?: string;
  body: string;
  /** A passage shown in full under the text, with a link to read it in context. */
  passage?: Reading;
}

export interface Article {
  slug: string;
  title: string;
  summary: string;
  /** A one-word label above the title. */
  kind: 'Start here' | 'Understand' | 'Pray' | 'Promises' | 'Meet Jesus' | 'Live it';
  illustration: string;
  minutes: number;
  sections: ArticleSection[];
  /** A plan to carry on with. */
  plan?: string;
}

const p = (book: string, chapter: number, from?: number, to?: number): Reading => ({ book, chapter, ...(from ? { from, to: to ?? from } : {}) });

export const ARTICLES: Article[] = [
  {
    slug: 'where-to-start',
    title: 'Where to start reading the Bible',
    summary: 'It is a library, not a novel. Here is a simple way in, and what to do when a part is hard to understand.',
    kind: 'Start here',
    illustration: 'new-testament',
    minutes: 3,
    plan: 'big-story-14',
    sections: [
      {
        body: 'The Bible is not one book but a library of 66, written over more than a thousand years: history, poetry, wise sayings, letters, biographies and visions. Very few people enjoy reading it straight through from page one the first time. It helps to start in the right place.',
      },
      {
        heading: 'Start with Jesus',
        body: 'The whole Bible points to Jesus, so the Gospels are the best door in. Mark is short and fast. John is slower and deeper, written “so that you may believe”. Read a chapter a day and ask three questions: What happens? What does it show me about God? What would change if I took it seriously?',
        passage: p('JHN', 20, 30, 31),
      },
      {
        heading: 'Then see the big story',
        body: 'Once you know Jesus a little, step back and see the whole sweep: creation, the fall, God’s promise to Abraham, the rescue from Egypt, the kings and prophets, then Jesus, the church and the new creation. The plan “The big story of the Bible” does exactly that in two weeks.',
      },
      {
        heading: 'When it is hard',
        body: 'Every reader hits passages that are confusing or troubling. That is normal. Tap a verse and choose Ask more for a short explanation, read the chapter overview before you start, and remember that it is fine to move on and come back later. Understanding grows with time.',
        passage: p('PSA', 119, 105),
      },
    ],
  },
  {
    slug: 'the-bible-in-one-page',
    title: 'The whole Bible on one page',
    summary: 'Creation, rebellion, rescue and a new creation: the one story that holds 66 books together, in five minutes.',
    kind: 'Understand',
    illustration: 'big-story',
    minutes: 5,
    plan: 'big-story-14',
    sections: [
      { heading: '1. A good world', body: 'God makes everything and calls it good. People are made in his image, to know him and care for his world.', passage: p('GEN', 1, 27, 28) },
      { heading: '2. Things go wrong', body: 'The first people choose their own way instead of God’s. Trust is broken, and shame, pain and death come into the world. Every page after this is about putting it right.' },
      { heading: '3. A promise and a people', body: 'God chooses Abraham and promises that through his family “all the families of the earth will be blessed”. He rescues Abraham’s descendants from slavery in Egypt, gives them his law, and brings them into their land. They keep failing, but God keeps his promise alive through kings like David and prophets who speak of a coming king.', passage: p('GEN', 12, 1, 3) },
      { heading: '4. The king arrives', body: 'Jesus is born in David’s town. He heals, forgives and teaches about God’s kingdom, then dies on a cross to take the weight of the world’s wrong, and rises again on the third day.', passage: p('JHN', 3, 16, 17) },
      { heading: '5. Everything made new', body: 'The risen Jesus sends his Spirit, and the good news spreads from Jerusalem to every nation. The Bible ends not with escape from the world but with its renewal: God living with his people, and no more tears.', passage: p('REV', 21, 3, 5) },
    ],
  },
  {
    slug: 'how-we-got-the-bible',
    title: 'Who wrote the Bible, and how did we get it?',
    summary: 'Around forty writers, three languages, many centuries. A short, honest guide to where the Bible came from.',
    kind: 'Understand',
    illustration: 'romans',
    minutes: 4,
    sections: [
      {
        body: 'The Bible was written by many people over a very long time: shepherds and kings, prophets and fishermen, a doctor and a tax collector. Christians believe God was at work through their words, so the Bible is both fully human and God’s word.',
      },
      {
        heading: 'Two testaments',
        body: 'The Old Testament was written mostly in Hebrew, with a few parts in Aramaic. It is the Bible Jesus himself read. The New Testament was written in Greek in the decades after Jesus, by his followers and those who knew them: four accounts of his life, the story of the first church, letters, and the vision of Revelation.',
        passage: p('2TI', 3, 16, 17),
      },
      {
        heading: 'Copied with care',
        body: 'Before printing, scribes copied the texts by hand. Thousands of ancient copies survive, some very old, and comparing them lets scholars recover the original wording with great confidence. Where copies differ, most differences are small, like spelling, and many Bibles note them at the foot of the page.',
      },
      {
        heading: 'Many translations',
        body: 'Translations try to carry the meaning into our own language. Some stay close to the original word order; others aim for natural, everyday speech. Reading more than one can help. You can switch translations in this app at any time.',
      },
    ],
  },
  {
    slug: 'i-am-sayings',
    title: 'Who Jesus said he was: the seven “I am” sayings',
    summary: 'Bread, light, the door, the shepherd, the resurrection, the way, the vine. Seven pictures Jesus used for himself.',
    kind: 'Meet Jesus',
    illustration: 'john',
    minutes: 4,
    plan: 'john-21',
    sections: [
      {
        body: 'In John’s Gospel Jesus describes himself seven times with the words “I am”. It echoes the name God gave Moses at the burning bush, “I AM WHO I AM”, and each picture meets a deep human need.',
      },
      { heading: 'The bread of life', body: 'For the hungry heart that nothing else fills.', passage: p('JHN', 6, 35) },
      { heading: 'The light of the world', body: 'For anyone who feels lost in the dark.', passage: p('JHN', 8, 12) },
      { heading: 'The door and the good shepherd', body: 'For those who need safety, and someone who knows them by name.', passage: p('JHN', 10, 9, 11) },
      { heading: 'The resurrection and the life', body: 'Spoken at a friend’s grave, for everyone who grieves.', passage: p('JHN', 11, 25, 26) },
      { heading: 'The way, the truth and the life', body: 'For the night before the cross, when his friends were afraid and confused.', passage: p('JHN', 14, 6) },
      { heading: 'The true vine', body: 'For anyone trying to grow on their own strength.', passage: p('JHN', 15, 5) },
    ],
  },
  {
    slug: 'praying-the-psalms',
    title: 'How to pray the Psalms',
    summary: 'The Bible’s own prayer book gives you words when you have none. A simple way to use it.',
    kind: 'Pray',
    illustration: 'psalms',
    minutes: 3,
    plan: 'story-song-6',
    sections: [
      {
        body: 'The Psalms are 150 songs and prayers. They are honest: they praise, they complain, they ask why, they say sorry, they say thank you. People have prayed them for three thousand years, and Jesus prayed them on the cross.',
      },
      {
        heading: 'Read slowly, then make it yours',
        body: 'Choose one psalm. Read it aloud, slowly. Then read it again, and turn each line into your own words: where it says “my enemies”, name what is troubling you; where it says “you are my refuge”, tell God what you need shelter from.',
        passage: p('PSA', 62, 1, 2),
      },
      {
        heading: 'A psalm for each kind of day',
        body: 'Afraid: Psalm 27. Guilty: Psalm 51. Thankful: Psalm 103. Tired: Psalm 23. Lonely or forgotten: Psalm 13. Full of joy: Psalm 150. Keep the list and come back to it.',
      },
    ],
  },
  {
    slug: 'promises-for-hard-days',
    title: 'Promises for hard days',
    summary: 'Seven promises to hold on to when you are anxious, grieving, tired or afraid.',
    kind: 'Promises',
    illustration: 'peace',
    minutes: 3,
    plan: 'peace-7',
    sections: [
      { body: 'The Bible does not promise an easy life. It promises something better: that God will be with you in it. Read these slowly. Pick one and carry it with you today.' },
      { heading: 'When you are afraid', body: '', passage: p('ISA', 41, 10) },
      { heading: 'When you are tired', body: '', passage: p('MAT', 11, 28, 30) },
      { heading: 'When you are anxious', body: '', passage: p('PHP', 4, 6, 7) },
      { heading: 'When you are grieving', body: '', passage: p('PSA', 34, 18) },
      { heading: 'When you feel alone', body: '', passage: p('DEU', 31, 8) },
      { heading: 'When you have failed', body: '', passage: p('1JN', 1, 9) },
      { heading: 'When nothing makes sense', body: '', passage: p('ROM', 8, 28) },
    ],
  },
  {
    slug: 'fruit-of-the-spirit',
    title: 'The fruit of the Spirit',
    summary: 'Love, joy, peace, patience, kindness, goodness, faithfulness, gentleness and self-control: what they are, and how they grow.',
    kind: 'Live it',
    illustration: 'love',
    minutes: 3,
    plan: 'love-7',
    sections: [
      {
        body: 'Paul describes the life God grows in people as fruit, not as a checklist. Fruit is not forced; it grows when a branch stays connected to the vine. It is one fruit with nine flavours: all of them belong together.',
        passage: p('GAL', 5, 22, 23),
      },
      {
        heading: 'How fruit grows',
        body: 'Jesus said, “Remain in me.” Fruit grows through the ordinary things: reading his words, praying, being honest about failure, and living alongside other believers who encourage you. It grows slowly, and usually you notice it looking back rather than at the time.',
        passage: p('JHN', 15, 4, 5),
      },
      {
        heading: 'Try this',
        body: 'Pick one fruit for this week, maybe the one you find hardest. Each morning ask God to grow it in you; each evening notice one moment where you saw it, or missed it.',
      },
    ],
  },
  {
    slug: 'why-jesus-told-stories',
    title: 'Why Jesus told stories',
    summary: 'Seeds, sheep, coins and a runaway son. Why the parables work, and how to read them.',
    kind: 'Meet Jesus',
    illustration: 'parables',
    minutes: 3,
    plan: 'parables-10',
    sections: [
      {
        body: 'Jesus could have taught in lists. Instead he told stories about farmers, wedding parties, lost things and family arguments. Stories slip past our defences: we are halfway into the story before we realise it is about us.',
      },
      {
        heading: 'Look for the twist',
        body: 'Most parables have a surprise: the hated Samaritan is the hero, the workers hired last are paid the same, the father runs to the son who wasted everything. The twist is usually where the meaning is.',
        passage: p('LUK', 15, 20),
      },
      {
        heading: 'Ask who you are',
        body: 'In the story of the lost son, are you the younger brother who ran away, or the older brother who stayed and grew bitter? Many parables have more than one person to identify with, and the answer may change over the years.',
      },
    ],
  },
];

export const ARTICLE_BY_SLUG: Record<string, Article> = Object.fromEntries(ARTICLES.map((a) => [a.slug, a]));
