// Starter reading plans, bundled with the app. Readers can also make and share their own (saved on the server).
// Each one opens with what it is about and how it helps, and every day comes with a short guide to the passage
// (what is happening, the key verses and what they say together), written once by the server's AI (server/guides.mjs).
// Keep id, title and description first and in that order: scripts/prerender.mjs reads them for the plan pages.
import { chaptersOf, spread, type Plan, type Reading } from '../lib/plan.ts';

const ch = (book: string, chapter: number, from?: number, to?: number): Reading => ({ book, chapter, ...(from ? { from, to } : {}) });
const oneADay = (book: string) => chaptersOf([book]).map((r) => [r]);

const NEW_TESTAMENT = ['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV'];
const OLD_TESTAMENT = ['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL'];

export const STARTER_PLANS: Plan[] = [
  {
    id: 'john-21',
    title: 'The Gospel of John',
    description: 'Meet Jesus through the eyes of his close friend. One chapter a day for three weeks.',
    about:
      'John was one of Jesus’ closest friends. He wrote so that readers “may believe that Jesus is the Christ, the Son of God” (John 20:31). His Gospel is built around seven signs and seven “I am” sayings, and it slows right down to spend five chapters on Jesus’ last night with his friends. A chapter a day, you meet Jesus up close, as John knew him.',
    helps: ['Get to know who Jesus is, through the eyes of a friend', 'Understand the signs and the “I am” sayings, and what they show', 'A good first book for anyone new to the Bible'],
    illustration: 'john',
    days: oneADay('JHN'),
  },
  {
    id: 'joseph-8',
    title: 'Joseph: from the pit to the palace',
    description: 'Betrayed by his brothers, sold as a slave, then raised to rule Egypt. God’s hidden hand in a hard life. Eight days.',
    about:
      'Joseph is his father’s favourite, and his brothers hate him for it. They sell him as a slave, and for years his life goes from bad to worse: falsely accused, then forgotten in prison. Yet God is with him in every place. In the end Joseph saves Egypt, his own family, and the very brothers who betrayed him. It is the story of how God can use even the worst things people do for good.',
    helps: ['Trust that God is at work even when life seems to be going wrong', 'See what real forgiveness looks like, from someone deeply hurt', 'Understand how Israel came to be in Egypt, which sets up the rest of the Bible'],
    illustration: 'joseph',
    dayTitles: ['The dreamer and the pit', 'Faithful in Potiphar’s house', 'Forgotten in prison', 'From prison to Pharaoh’s right hand', 'The brothers come for grain', 'Benjamin and the silver cup', '“I am Joseph”', '“You meant evil, God meant it for good”'],
    days: [[ch('GEN', 37)], [ch('GEN', 39)], [ch('GEN', 40)], [ch('GEN', 41)], [ch('GEN', 42)], [ch('GEN', 43), ch('GEN', 44)], [ch('GEN', 45)], [ch('GEN', 50)]],
  },
  {
    id: 'ruth-4',
    title: 'Ruth: loyal love',
    description: 'A short, beautiful story of loss, loyalty and a new beginning. Four days, one chapter each.',
    about:
      'Ruth is set in the days of the judges, a dark and messy time in Israel. Naomi loses her husband and both sons and comes home bitter, with her foreign daughter-in-law Ruth refusing to leave her side. Through ordinary kindness in a barley field, God quietly restores them both. The story ends with a baby who becomes the great-grandfather of King David.',
    helps: ['See how God works through ordinary days and quiet kindness', 'Understand the “redeemer” and why it points to Jesus', 'Find hope when life feels empty, as Naomi did'],
    illustration: 'ruth',
    dayTitles: ['Naomi comes home empty', 'Ruth gleans in Boaz’s field', 'A night at the threshing floor', 'Redeemed: a new family'],
    days: oneADay('RUT'),
  },
  {
    id: 'jonah-4',
    title: 'Jonah: running from God',
    description: 'A prophet runs, a storm hits, and God shows mercy to everyone, even the enemy. Four days.',
    about:
      'God tells Jonah to warn Nineveh, the capital of Assyria, Israel’s cruel enemy. Jonah runs the other way. A storm, a great fish and a second chance follow. When Nineveh turns to God, Jonah is angry. The book ends with a question that is still asked of every reader: should God not care about people we would rather he didn’t?',
    helps: ['See that you can’t outrun God, and that he gives second chances', 'Understand why Jonah was angry, and what that shows about mercy', 'Ask honestly who you find hard to forgive'],
    illustration: 'jonah',
    dayTitles: ['Running, and the storm', 'A prayer from inside the fish', 'Nineveh turns back', 'God’s question to Jonah'],
    days: oneADay('JON'),
  },
  {
    id: 'david-8',
    title: 'David: shepherd to king',
    description: 'The shepherd boy who faced a giant, waited years to be king, failed badly and found mercy. Eight days.',
    about:
      'Israel’s first king, Saul, looks the part but turns away from God. So God sends the prophet Samuel to anoint a shepherd boy instead. David trusts God against a giant, waits for years while Saul hunts him, and finally becomes king. Then he falls into terrible sin. He is called a man after God’s own heart, not because he was perfect, but because he kept coming back to God.',
    helps: ['See that God looks at the heart, not at appearances', 'Learn to wait for God’s timing, as David did with Saul', 'Know how to come back to God after failing, with Psalm 51'],
    illustration: 'david',
    dayTitles: ['God looks at the heart', 'David and Goliath', 'Sparing Saul in the cave', 'King at last', 'God’s promise of a forever king', 'David’s great failure', 'Nathan: “You are the man”', 'A prayer for a clean heart'],
    days: [[ch('1SA', 16)], [ch('1SA', 17)], [ch('1SA', 24)], [ch('2SA', 5)], [ch('2SA', 7)], [ch('2SA', 11)], [ch('2SA', 12)], [ch('PSA', 51)]],
  },
  {
    id: 'first-easter-6',
    title: 'The first Easter',
    description: 'The last days of Jesus: the supper, the cross and the empty tomb. Six days.',
    about:
      'In one week Jesus rides into Jerusalem to cheers, shares a last meal with his friends, and is betrayed, tried and crucified. Three days later the tomb is empty. These chapters are the heart of the Christian faith, told by eyewitnesses. You walk through that week, then meet the risen Jesus with Mary, the disciples, doubting Thomas, and Peter, who had denied him.',
    helps: ['Understand what happened in Jesus’ last week, and why it matters', 'See why the cross and the empty tomb are the centre of the faith', 'Find, with Peter, that failure is not the end'],
    illustration: 'easter',
    dayTitles: ['The king rides into Jerusalem', 'The last supper and the garden', 'The cross', 'The empty tomb and the road to Emmaus', 'Mary, the disciples and Thomas', 'Breakfast by the lake'],
    days: [[ch('MRK', 11)], [ch('MRK', 14)], [ch('MRK', 15)], [ch('LUK', 24)], [ch('JHN', 20)], [ch('JHN', 21)]],
  },
  {
    id: 'psalms-hard-days',
    title: 'Psalms for hard days',
    description: 'Seven psalms for when life is heavy: comfort, courage and quiet trust.',
    about:
      'The Psalms are the Bible’s prayer book: 150 songs and prayers written over hundreds of years, many by King David. They are honest. They cry, complain and ask why, and then they turn to trust. These seven were chosen for heavy days: the shepherd psalm, God our refuge, help from the hills, courage in fear, and being fully known and loved.',
    helps: ['Find words to pray when you have none', 'Learn that you can bring honest feelings to God', 'Have seven psalms to come back to whenever you need them'],
    illustration: 'psalms',
    dayTitles: ['The Lord is my shepherd', 'God is our refuge and strength', 'My help comes from the Lord', 'Whom shall I fear?', 'Taste and see', 'Under his wings', 'You know me'],
    days: [[ch('PSA', 23)], [ch('PSA', 46)], [ch('PSA', 121)], [ch('PSA', 27)], [ch('PSA', 34)], [ch('PSA', 91)], [ch('PSA', 139)]],
  },
  {
    id: 'sermon-on-the-mount',
    title: 'The Sermon on the Mount',
    description: 'Jesus’ best-known teaching, a short passage a day for a week.',
    about:
      'Early on, Jesus sat on a hillside by the Sea of Galilee and taught what life in God’s kingdom looks like. It turns ordinary values upside down: blessed are the poor in spirit, love your enemies, do not worry about tomorrow. It includes the Lord’s Prayer and ends with the wise man who built his house on the rock.',
    helps: ['Understand Jesus’ core teaching on how to live', 'Learn the Lord’s Prayer and what each line means', 'Find practical help with worry, anger and forgiveness'],
    illustration: 'sermon',
    dayTitles: ['Blessed are…; salt and light', 'Anger, honesty and loving enemies', 'Giving, praying and fasting', 'Treasure in heaven; do not worry', 'Do not judge; ask, seek, knock', 'The narrow gate and the house on the rock', 'Luke’s shorter version'],
    days: [[ch('MAT', 5, 1, 16)], [ch('MAT', 5, 17, 48)], [ch('MAT', 6, 1, 18)], [ch('MAT', 6, 19, 34)], [ch('MAT', 7, 1, 12)], [ch('MAT', 7, 13, 29)], [ch('LUK', 6, 17, 49)]],
  },
  {
    id: 'mark-16',
    title: 'Mark: the fast-moving Gospel',
    description: 'The shortest Gospel, full of action. Sixteen days, one chapter each.',
    about:
      'Mark is the shortest Gospel and probably the first written, likely from Peter’s memories. It moves fast: “immediately” comes again and again. Jesus heals, teaches, calms a storm and stands up to the powerful. Halfway through, everything turns on one question, “Who do you say I am?”, and the second half walks steadily toward the cross.',
    helps: ['See the whole life of Jesus in just over two weeks', 'Understand why the disciples struggled to grasp who he was', 'Feel the pace and urgency of the good news'],
    illustration: 'mark',
    days: oneADay('MRK'),
  },
  {
    id: 'genesis-25',
    title: 'Genesis: in the beginning',
    description: 'Creation, Abraham, Jacob and Joseph. Two chapters a day.',
    about:
      'Genesis is the book of beginnings: the world, people, sin, and God’s promise to put things right. It starts with creation and the fall, then follows one family, Abraham, Isaac, Jacob and Joseph, through whom God promises to bless every nation on earth. Two chapters a day takes you through the whole story in under a month.',
    helps: ['Understand where the Bible’s big story begins', 'Meet Abraham, Jacob and Joseph, and watch God keep his promises', 'Make sense of ideas that run through the whole Bible: covenant, blessing, sacrifice'],
    illustration: 'genesis',
    days: spread(chaptersOf(['GEN']), 25),
  },
  {
    id: 'romans-16',
    title: 'Romans: grace explained',
    description: 'Paul’s clearest letter on faith and grace, one chapter a day.',
    about:
      'Paul wrote to the church in Rome, a mix of Jewish and non-Jewish believers, before he had ever visited. Romans is the Bible’s fullest explanation of the good news: everyone has fallen short, God makes people right with him as a gift through faith in Jesus, and his Spirit gives new life. The last chapters show how that grace changes the way we live together.',
    helps: ['Understand grace, faith and what it means to be made right with God', 'Find assurance in Romans 8: nothing can separate you from God’s love', 'See how what you believe shapes everyday life (Romans 12)'],
    illustration: 'romans',
    days: oneADay('ROM'),
  },
  {
    id: 'proverbs-31',
    title: 'Proverbs: a month of wisdom',
    description: 'One chapter of Proverbs for each day of the month. Practical wisdom for everyday life.',
    about:
      'Proverbs is a collection of short, wise sayings, mostly from King Solomon, written to teach young people how to live well. It talks about work, money, words, friendship, anger and family, all rooted in one idea: “The fear of the Lord is the beginning of wisdom.” With 31 chapters, you can read the one that matches the date each day.',
    helps: ['Practical wisdom for work, money, words and relationships', 'Learn what “the fear of the Lord” really means', 'A habit you can repeat every month'],
    illustration: 'proverbs',
    days: oneADay('PRO'),
  },
  {
    id: 'new-testament-90',
    title: 'The New Testament in 90 days',
    description: 'All 27 books, about three chapters a day.',
    about:
      'The New Testament tells the story of Jesus and the first Christians: four Gospels about his life, Acts on how the church began, letters to the first churches, and Revelation’s vision of the end. In 90 days you read it all, about three chapters a day, and see how the pieces fit together.',
    helps: ['See the whole New Testament as one connected story', 'Build a daily habit that lasts three months', 'Know where to find things for the rest of your life'],
    illustration: 'new-testament',
    days: spread(chaptersOf(NEW_TESTAMENT), 90),
  },
  {
    id: 'bible-in-a-year',
    title: 'The whole Bible in a year',
    description: 'Genesis to Revelation in 365 days, three or four chapters a day.',
    about:
      'The whole Bible, Genesis to Revelation, in one year. You read creation, Israel’s story, the kings and prophets, the poets and the wise, then Jesus, the church and the hope of a new creation. About fifteen minutes a day. Missing a day is fine: just pick up where you left off.',
    helps: ['See the one big story that runs through all 66 books', 'Understand how the Old Testament leads to Jesus', 'Read every word at least once'],
    illustration: 'whole-bible',
    days: spread(chaptersOf([...OLD_TESTAMENT, ...NEW_TESTAMENT]), 365),
  },
];

export const STARTER_BY_ID: Record<string, Plan> = Object.fromEntries(STARTER_PLANS.map((p) => [p.id, p]));
