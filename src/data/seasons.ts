import type { Scene } from '../lib/scene.ts';
// What the Bible says to people in different seasons and challenges of life: a short summary and the passages to read.

export interface SeasonVerse {
  book: string;
  chapter: number;
  verse?: number;
  /** One line on what it says, in plain words. */
  note: string;
}
export interface Season {
  id: string;
  title: string;
  /** Short line on the card. */
  tagline: string;
  /** What the word says in this season. */
  summary: string;
  verses: SeasonVerse[];
  /** A short prayer to finish with. */
  prayer: string;
  tone: string;
  /** The drawn scene on its card. */
  scene: Scene;
}

export const SEASONS: Season[] = [
  {
    id: 'grief',
    scene: 'tomb',
    title: 'Grief and loss',
    tagline: 'When someone or something is gone',
    summary:
      'The Bible never asks you to hide your tears. Jesus wept at his friend’s grave, and whole psalms are honest laments. God draws near to the brokenhearted, carries what you cannot, and promises a day when death itself is undone. Grief is not a lack of faith; it is love with nowhere to go, and God holds it with you.',
    verses: [
      { book: 'PSA', chapter: 34, verse: 18, note: 'The Lord is close to the brokenhearted.' },
      { book: 'JHN', chapter: 11, verse: 35, note: 'Jesus wept with those who mourned.' },
      { book: 'MAT', chapter: 5, verse: 4, note: 'Those who mourn will be comforted.' },
      { book: 'REV', chapter: 21, verse: 4, note: 'God will wipe away every tear.' },
    ],
    prayer: 'Lord, stay close in my sorrow. Hold what I cannot carry, and give me hope for the day you make all things new.',
    tone: '#a7b4c2',
  },
  {
    id: 'anxiety',
    scene: 'sea',
    title: 'Anxiety and worry',
    tagline: 'When your mind will not rest',
    summary:
      'Scripture meets worry with an invitation, not a scolding: bring every care to God in prayer, with thanks, and his peace will guard your heart. Jesus points to the birds and the flowers your Father feeds and clothes. You are not asked to carry tomorrow, only today, and you never carry it alone.',
    verses: [
      { book: 'PHP', chapter: 4, verse: 6, note: 'Pray about everything; peace will guard you.' },
      { book: 'MAT', chapter: 6, verse: 34, note: 'Do not worry about tomorrow.' },
      { book: '1PE', chapter: 5, verse: 7, note: 'Cast your cares on him, because he cares for you.' },
      { book: 'ISA', chapter: 41, verse: 10, note: 'Do not fear, for I am with you.' },
    ],
    prayer: 'Father, I give you what is weighing on me. Quiet my mind and guard my heart with your peace.',
    tone: '#b9c9b0',
  },
  {
    id: 'money',
    scene: 'bread',
    title: 'Money trouble and job loss',
    tagline: 'When there is not enough',
    summary:
      'God knows what you need before you ask. The Bible tells of widows fed in famine and a people given bread each morning in the desert. It calls us to work faithfully, live simply and share, and it warns that money makes a poor master. Seek God first; he has promised to provide what you truly need.',
    verses: [
      { book: 'MAT', chapter: 6, verse: 33, note: 'Seek God’s kingdom first; the rest will be given.' },
      { book: 'PHP', chapter: 4, verse: 19, note: 'God will meet all your needs.' },
      { book: 'PSA', chapter: 37, verse: 25, note: 'The righteous are not forsaken.' },
      { book: 'HEB', chapter: 13, verse: 5, note: 'Be content: I will never leave you.' },
    ],
    prayer: 'Provider God, give me today what I need, open the right doors, and keep my heart trusting you more than money.',
    tone: '#e3c9a0',
  },
  {
    id: 'illness',
    scene: 'dove',
    title: 'Sickness and pain',
    tagline: 'When your body is struggling',
    summary:
      'Jesus spent much of his time with the sick, touching those others avoided. The Bible invites you to pray, to ask others to pray for you, and to trust that God’s grace is enough even when weakness remains. Your body is not the end of the story: God promises strength for today and a resurrection body to come.',
    verses: [
      { book: 'JAS', chapter: 5, verse: 14, note: 'Call others to pray over you.' },
      { book: '2CO', chapter: 12, verse: 9, note: 'My grace is sufficient for you.' },
      { book: 'PSA', chapter: 73, verse: 26, note: 'God is the strength of my heart.' },
      { book: 'ISA', chapter: 40, verse: 31, note: 'Those who wait on the Lord renew their strength.' },
    ],
    prayer: 'Healer, touch my body and my heart. Where healing is slow, let your grace be enough for me today.',
    tone: '#d9b8b8',
  },
  {
    id: 'loneliness',
    scene: 'desert',
    title: 'Loneliness',
    tagline: 'When you feel unseen',
    summary:
      'From Hagar in the desert, who called God “the One who sees me”, to Jesus promising “I am with you always”, the Bible tells lonely people they are seen and known. God sets the lonely in families, and he made you for community. Ask him for one friend, and be one to someone else.',
    verses: [
      { book: 'GEN', chapter: 16, verse: 13, note: 'You are the God who sees me.' },
      { book: 'PSA', chapter: 68, verse: 6, note: 'God sets the lonely in families.' },
      { book: 'MAT', chapter: 28, verse: 20, note: 'I am with you always.' },
      { book: 'DEU', chapter: 31, verse: 6, note: 'He will never leave you nor forsake you.' },
    ],
    prayer: 'God who sees me, be near in the quiet. Lead me to people who will walk with me, and make me a friend to others.',
    tone: '#c3b5d6',
  },
  {
    id: 'waiting',
    scene: 'lamp',
    title: 'Waiting',
    tagline: 'When the answer is “not yet”',
    summary:
      'Abraham waited for a son, Joseph for freedom, Israel for a Saviour. In Scripture, waiting is never wasted: God is working while you wait, shaping patience and trust. Waiting on the Lord is not sitting still but leaning on him, honest about your longing and confident in his timing.',
    verses: [
      { book: 'PSA', chapter: 27, verse: 14, note: 'Wait for the Lord; be strong and take heart.' },
      { book: 'LAM', chapter: 3, verse: 25, note: 'The Lord is good to those who wait for him.' },
      { book: 'ROM', chapter: 8, verse: 28, note: 'God works all things together for good.' },
      { book: 'HAB', chapter: 2, verse: 3, note: 'Though it lingers, wait for it.' },
    ],
    prayer: 'Lord, while I wait, teach me to trust your timing and to notice what you are doing now.',
    tone: '#bcd3d6',
  },
  {
    id: 'new-start',
    scene: 'mountain',
    title: 'New beginnings',
    tagline: 'A new job, home, school or chapter',
    summary:
      'God is the God of new things. He led Abraham into an unknown land and told Joshua to be strong and courageous before entering a new country. Change can be exciting and frightening at once; the word calls you to commit your plans to the Lord, to go with courage, and to trust that he goes before you.',
    verses: [
      { book: 'ISA', chapter: 43, verse: 19, note: 'See, I am doing a new thing.' },
      { book: 'JOS', chapter: 1, verse: 9, note: 'Be strong and courageous; God is with you.' },
      { book: 'PRO', chapter: 3, verse: 5, note: 'Trust the Lord; he will make your paths straight.' },
      { book: '2CO', chapter: 5, verse: 17, note: 'In Christ, the new has come.' },
    ],
    prayer: 'Lord of new beginnings, go before me. Give me courage, wisdom and joy in what is ahead.',
    tone: '#f0cfa0',
  },
  {
    id: 'family',
    scene: 'heart',
    title: 'Marriage and family',
    tagline: 'Love at home, in good days and hard',
    summary:
      'The Bible pictures home as a place of patient, kind love that keeps no record of wrongs. It calls husbands and wives to serve one another, parents to raise children gently, and everyone to forgive as God forgave them. No family is perfect in Scripture, yet God works through each one.',
    verses: [
      { book: '1CO', chapter: 13, verse: 4, note: 'Love is patient, love is kind.' },
      { book: 'EPH', chapter: 4, verse: 32, note: 'Be kind and forgive one another.' },
      { book: 'COL', chapter: 3, verse: 14, note: 'Put on love, which binds everything together.' },
      { book: 'JOS', chapter: 24, verse: 15, note: 'As for me and my house, we will serve the Lord.' },
    ],
    prayer: 'Father, fill our home with your love. Make us quick to forgive, slow to anger and generous with each other.',
    tone: '#e7b9a8',
  },
  {
    id: 'forgiveness',
    scene: 'cross',
    title: 'Hurt and forgiveness',
    tagline: 'When someone has wronged you',
    summary:
      'Jesus takes hurt seriously and forgiveness seriously. He tells us to forgive as we have been forgiven, not because the wrong was small but because God’s mercy to us is great. Forgiveness releases the debt to God; it does not mean pretending, and trust can be rebuilt slowly. Joseph shows that God can turn harm into good.',
    verses: [
      { book: 'COL', chapter: 3, verse: 13, note: 'Forgive as the Lord forgave you.' },
      { book: 'MAT', chapter: 18, verse: 21, note: 'Forgive not seven times, but seventy-seven.' },
      { book: 'GEN', chapter: 50, verse: 20, note: 'You meant it for harm; God meant it for good.' },
      { book: 'ROM', chapter: 12, verse: 19, note: 'Leave room for God’s justice.' },
    ],
    prayer: 'Lord, you know how I was hurt. Help me release this to you, heal my heart and show me the way forward.',
    tone: '#c9c0b0',
  },
  {
    id: 'guilt',
    scene: 'shepherd',
    title: 'Guilt and failure',
    tagline: 'When you have fallen',
    summary:
      'Peter denied Jesus three times and was restored three times. The Bible is full of people who failed and were welcomed back. Confess honestly and God is faithful to forgive; there is no condemnation for those in Christ. His mercies are new every morning, and your failure is not your name.',
    verses: [
      { book: '1JN', chapter: 1, verse: 9, note: 'If we confess, he forgives and cleanses.' },
      { book: 'ROM', chapter: 8, verse: 1, note: 'No condemnation in Christ Jesus.' },
      { book: 'PSA', chapter: 51, verse: 10, note: 'Create in me a clean heart.' },
      { book: 'LUK', chapter: 15, verse: 20, note: 'The father ran to his returning son.' },
    ],
    prayer: 'Merciful God, I am sorry. Wash me clean, lift my head and help me walk in your ways again.',
    tone: '#b7c4d9',
  },
  {
    id: 'doubt',
    scene: 'fire',
    title: 'Doubt and questions',
    tagline: 'When faith feels thin',
    summary:
      'Doubters are not shut out of the Bible. Thomas asked for proof and Jesus showed him his hands. A father cried, “I believe; help my unbelief!”, and Jesus answered him. Bring your honest questions to God; seek and you will find. Faith is not having no questions, but trusting the One who holds them.',
    verses: [
      { book: 'MRK', chapter: 9, verse: 24, note: 'I believe; help my unbelief.' },
      { book: 'JHN', chapter: 20, verse: 27, note: 'Jesus meets Thomas in his doubt.' },
      { book: 'JER', chapter: 29, verse: 13, note: 'Seek me with all your heart and you will find me.' },
      { book: 'JAS', chapter: 1, verse: 5, note: 'Ask God for wisdom; he gives generously.' },
    ],
    prayer: 'Lord, I bring you my questions. Meet me in them and help my unbelief.',
    tone: '#cfc6e0',
  },
  {
    id: 'study',
    scene: 'scroll',
    title: 'Exams, studies and work pressure',
    tagline: 'When the load is heavy',
    summary:
      'The Bible honours hard work done “as for the Lord”, and it also commands rest. Daniel studied in a foreign land and God gave him wisdom. Do your best, ask God for understanding, and leave the outcome with him. Your worth is not your results; you are loved before you achieve anything.',
    verses: [
      { book: 'COL', chapter: 3, verse: 23, note: 'Work with all your heart, as for the Lord.' },
      { book: 'DAN', chapter: 1, verse: 17, note: 'God gave them knowledge and understanding.' },
      { book: 'MAT', chapter: 11, verse: 28, note: 'Come to me, and I will give you rest.' },
      { book: 'PRO', chapter: 16, verse: 3, note: 'Commit your work to the Lord.' },
    ],
    prayer: 'Lord, give me focus, wisdom and calm. Help me do my best and trust you with the results.',
    tone: '#a9c7c0',
  },
  {
    id: 'thanks',
    scene: 'harp',
    title: 'Joy and thanksgiving',
    tagline: 'When life is good',
    summary:
      'Good seasons are gifts to enjoy and to give thanks for. The psalms overflow with praise, and every good gift comes from the Father. Remember where blessings come from, share them freely, and let gratitude keep your heart close to God, so that you stay rooted when seasons change.',
    verses: [
      { book: 'PSA', chapter: 103, verse: 2, note: 'Forget not all his benefits.' },
      { book: 'JAS', chapter: 1, verse: 17, note: 'Every good gift is from above.' },
      { book: '1TH', chapter: 5, verse: 18, note: 'Give thanks in all circumstances.' },
      { book: 'PSA', chapter: 118, verse: 24, note: 'This is the day the Lord has made.' },
    ],
    prayer: 'Thank you, Lord, for every good gift. Keep my heart grateful and my hands open to share.',
    tone: '#f2d58f',
  },
];

export const SEASON_BY_ID: Record<string, Season> = Object.fromEntries(SEASONS.map((s) => [s.id, s]));
