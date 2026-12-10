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
    topic: 'book',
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
    topic: 'story',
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
    topic: 'story',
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
    topic: 'story',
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
    topic: 'story',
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
    topic: 'story',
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
    topic: 'life',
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
    topic: 'life',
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
    topic: 'book',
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
    topic: 'book',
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
    topic: 'book',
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
    topic: 'life',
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
    topic: 'big',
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
    topic: 'big',
    about:
      'The whole Bible, Genesis to Revelation, in one year. You read creation, Israel’s story, the kings and prophets, the poets and the wise, then Jesus, the church and the hope of a new creation. About fifteen minutes a day. Missing a day is fine: just pick up where you left off.',
    helps: ['See the one big story that runs through all 66 books', 'Understand how the Old Testament leads to Jesus', 'Read every word at least once'],
    illustration: 'whole-bible',
    days: spread(chaptersOf([...OLD_TESTAMENT, ...NEW_TESTAMENT]), 365),
  },
  {
    id: 'peace-7',
    title: 'Peace when you’re anxious',
    description: 'Seven short passages for worried minds: where real peace comes from, and how to rest in it. Seven days.',
    topic: 'life',
    about:
      'Worry is as old as people. The Bible doesn’t pretend life is easy, and it never tells anxious people to just cheer up. Instead it keeps pointing to a God who is near, who cares about small things like birds and flowers, and who invites us to hand our worries over to him. Each day is a short passage you can read slowly, perhaps twice, and then sit with for a minute.',
    helps: ['Learn what to do with worry instead of carrying it alone', 'Have a few verses to hold on to on anxious days', 'Understand that feeling afraid is not the same as having no faith'],
    illustration: 'peace',
    dayTitles: ['Do not be anxious about anything', 'Look at the birds', 'When I am afraid', 'Cast all your cares on him', 'Do not fear, for I am with you', 'Let not your hearts be troubled', 'Nothing can separate us'],
    days: [[ch('PHP', 4, 4, 9)], [ch('MAT', 6, 25, 34)], [ch('PSA', 56)], [ch('1PE', 5, 6, 11)], [ch('ISA', 41, 8, 13)], [ch('JHN', 14, 1, 27)], [ch('ROM', 8, 28, 39)]],
  },
  {
    id: 'prayer-7',
    title: 'Learning to pray',
    description: 'How Jesus taught his friends to pray, and the honest prayers of people who walked with God. Seven days.',
    topic: 'life',
    about:
      'Jesus’ disciples watched him pray and then asked, “Lord, teach us to pray.” This plan starts with his answer, the Lord’s Prayer, and his stories about praying and not giving up. Then you listen in on real prayers: Hannah weeping at the temple, Nehemiah praying for his broken city, a song of praise, and Jesus himself praying for everyone who would believe in him, including you.',
    helps: ['Learn the Lord’s Prayer and how to use it as a pattern', 'Find the courage to pray honestly, even when it’s messy', 'Build a short daily habit of talking with God'],
    illustration: 'prayer',
    dayTitles: ['The Lord’s Prayer', 'Ask, seek, knock', 'Keep praying, and pray humbly', 'Hannah pours out her heart', 'Nehemiah prays for his city', 'A song of praise', 'Jesus prays for you'],
    days: [[ch('MAT', 6, 5, 15)], [ch('LUK', 11, 1, 13)], [ch('LUK', 18, 1, 14)], [ch('1SA', 1)], [ch('NEH', 1)], [ch('PSA', 145)], [ch('JHN', 17)]],
  },
  {
    id: 'forgiveness-7',
    title: 'Forgiveness: received and given',
    description: 'How completely God forgives, and how he helps us forgive people who hurt us. Seven days.',
    topic: 'life',
    about:
      'Forgiveness runs through the whole Bible. First it is a gift: God forgives completely, “as far as the east is from the west.” Then it becomes a calling: forgiven people learn to forgive. This plan is honest that forgiving can be very hard. It walks through Jesus’ stories of the lost son and the unforgiving servant, two brothers who meet again after twenty years, and Jesus praying for the people who crucified him.',
    helps: ['Know that you are fully forgiven, not just tolerated', 'Understand what forgiving someone does and doesn’t mean', 'Take one small step toward someone you find hard to forgive'],
    illustration: 'forgiveness',
    dayTitles: ['As far as the east is from the west', 'The father runs to meet his son', 'Seventy-seven times', 'Jacob and Esau meet again', 'Forgiven much, she loved much', 'Forgive as the Lord forgave you', '“Father, forgive them”'],
    days: [[ch('PSA', 103)], [ch('LUK', 15)], [ch('MAT', 18, 21, 35)], [ch('GEN', 33)], [ch('LUK', 7, 36, 50)], [ch('COL', 3, 1, 17)], [ch('LUK', 23, 26, 49)]],
  },
  {
    id: 'love-7',
    title: 'What love really is',
    description: 'Patient, kind, costly and faithful: love as the Bible describes it, and where it comes from. Seven days.',
    topic: 'life',
    about:
      '“Love” is one of the most used and least understood words there is. The Bible fills it with meaning: love is patient and kind, it crosses lines to help a stranger, it kneels to wash feet, and it refuses to let go. Above all, “we love because he first loved us.” This week you read the great love passages, and see that they all point back to God’s own love.',
    helps: ['See what real love looks like in everyday actions', 'Understand that God’s love comes first, and ours flows from it', 'Find one practical way to love someone this week'],
    illustration: 'love',
    dayTitles: ['Love is patient, love is kind', 'God is love', 'Who is my neighbour?', 'Jesus washes their feet', 'Love must be sincere', 'A love that won’t let go', 'Remain in my love'],
    days: [[ch('1CO', 13)], [ch('1JN', 4, 7, 21)], [ch('LUK', 10, 25, 37)], [ch('JHN', 13, 1, 17)], [ch('ROM', 12, 9, 21)], [ch('HOS', 11, 1, 11)], [ch('JHN', 15, 9, 17)]],
  },
  {
    id: 'big-story-14',
    title: 'The big story of the Bible',
    description: 'From creation to the new creation in fourteen key passages. See how the whole Bible fits together. Two weeks.',
    topic: 'big',
    about:
      'The Bible is 66 books written over more than a thousand years, yet it tells one story. God makes a good world, people turn away, and God sets out to rescue them: through a promise to Abraham, a rescue from Egypt, a king like David, and prophets who point ahead. Then Jesus comes, dies and rises, the Spirit is given, and the story ends with everything made new. Two weeks, one key passage a day.',
    helps: ['See the one story that holds all 66 books together', 'Know where the big moments are, so the rest of the Bible makes sense', 'A great first plan before reading a whole book'],
    illustration: 'big-story',
    dayTitles: ['In the beginning', 'Paradise lost', 'A promise to Abraham', 'Rescued through the sea', 'God’s people, God’s ways', 'A king forever', 'The suffering servant', 'A new covenant', 'A baby in Bethlehem', 'The cross', 'He is risen', 'The Spirit comes', 'New life in the Spirit', 'All things new'],
    days: [
      [ch('GEN', 1)], [ch('GEN', 3)], [ch('GEN', 12, 1, 9)], [ch('EXO', 14)], [ch('EXO', 20, 1, 21)], [ch('2SA', 7)], [ch('ISA', 53)],
      [ch('JER', 31, 31, 34)], [ch('LUK', 2, 1, 20)], [ch('MRK', 15)], [ch('LUK', 24, 1, 35)], [ch('ACT', 2)], [ch('ROM', 8)], [ch('REV', 21)],
    ],
  },
  {
    id: 'parables-10',
    title: 'The parables of Jesus',
    description: 'Ten of the stories Jesus told: seeds, sheep, lost sons, treasure and a feast. Ten days.',
    topic: 'life',
    about:
      'Jesus often taught in parables: short stories from everyday life, farming, money, weddings and family, with a twist that makes you think. They were easy to remember and hard to forget, and they still surprise people today. Each day is one or two parables. Read it, then ask: who am I in this story?',
    helps: ['Understand what Jesus meant by “the kingdom of God”', 'See how his stories turn our ideas of who matters upside down', 'Have stories you can easily retell to children and friends'],
    illustration: 'parables',
    dayTitles: ['The sower and the seed', 'Weeds, a mustard seed and hidden treasure', 'The good Samaritan', 'The rich fool', 'The lost sheep, the lost coin, the lost son', 'The rich man and Lazarus', 'Workers in the vineyard', 'The great banquet', 'Ten bridesmaids and the talents', 'The sheep and the goats'],
    days: [[ch('MAT', 13, 1, 23)], [ch('MAT', 13, 24, 52)], [ch('LUK', 10, 25, 37)], [ch('LUK', 12, 13, 34)], [ch('LUK', 15)], [ch('LUK', 16, 19, 31)], [ch('MAT', 20, 1, 16)], [ch('LUK', 14, 15, 35)], [ch('MAT', 25, 1, 30)], [ch('MAT', 25, 31, 46)]],
  },
  {
    id: 'moses-10',
    title: 'Moses: out of Egypt',
    description: 'A baby in a basket, a burning bush, ten plagues and a road through the sea. The great rescue. Ten days.',
    topic: 'story',
    about:
      'Joseph’s family has grown into a nation, and now they are slaves in Egypt. God hears their cry and calls an unlikely leader: Moses, a man who had run away and who didn’t want the job. Through Moses, God sets his people free, leads them through the sea and the desert, and gives them his law at Mount Sinai. It is the Bible’s great picture of rescue, and Jesus’ last supper was a Passover meal.',
    helps: ['See that God hears people who are suffering, and acts', 'Understand the Passover and why it points to Jesus', 'Take heart from a leader who felt unqualified'],
    illustration: 'moses',
    dayTitles: ['A baby in a basket', 'The burning bush', 'Bricks without straw', 'The Passover', 'Through the sea', 'Bread from heaven', 'The Ten Commandments', 'The golden calf', '“Show me your glory”', 'Moses sees the promised land'],
    days: [[ch('EXO', 2)], [ch('EXO', 3)], [ch('EXO', 5)], [ch('EXO', 12)], [ch('EXO', 14)], [ch('EXO', 16)], [ch('EXO', 20)], [ch('EXO', 32)], [ch('EXO', 33)], [ch('DEU', 34)]],
  },
  {
    id: 'elijah-5',
    title: 'Elijah: fire and a gentle whisper',
    description: 'A drought, a showdown on a mountain, and a tired prophet who meets God in a quiet voice. Five days.',
    topic: 'story',
    about:
      'Israel has turned to Baal, and King Ahab and Queen Jezebel lead the way. God sends Elijah, a fearless prophet, to stand against them. There is a drought, a widow who shares her last bread, and fire from heaven on Mount Carmel. Then, exhausted and afraid, Elijah runs for his life and asks to die. God feeds him, lets him sleep, and speaks to him not in the storm but in a gentle whisper.',
    helps: ['Take courage to stand for what is right', 'Know that God cares for you when you are worn out', 'Learn to listen for God in quiet places'],
    illustration: 'elijah',
    dayTitles: ['The widow’s flour and oil', 'Fire on Mount Carmel', 'A gentle whisper', 'Naboth’s vineyard', 'Taken up in a whirlwind'],
    days: [[ch('1KI', 17)], [ch('1KI', 18)], [ch('1KI', 19)], [ch('1KI', 21)], [ch('2KI', 2)]],
  },
  {
    id: 'esther-5',
    title: 'Esther: for such a time as this',
    description: 'A young queen risks her life to save her people. God is never named, yet he is everywhere. Five days.',
    topic: 'story',
    about:
      'In Persia, far from home, a young Jewish woman named Esther becomes queen. When the king’s right-hand man plots to destroy every Jew in the empire, her cousin Mordecai asks her to go to the king, though it could cost her life. “Who knows whether you have come to the kingdom for such a time as this?” The book never names God, yet every “coincidence” shows his hand.',
    helps: ['See how God works quietly through ordinary events', 'Find courage to speak up when it is risky', 'Think about why you might be where you are right now'],
    illustration: 'esther',
    dayTitles: ['A new queen', 'Haman’s plot and Mordecai’s plea', 'A sleepless night', 'The tables turn', 'Sorrow turned to joy'],
    days: [[ch('EST', 1), ch('EST', 2)], [ch('EST', 3), ch('EST', 4)], [ch('EST', 5), ch('EST', 6)], [ch('EST', 7), ch('EST', 8)], [ch('EST', 9), ch('EST', 10)]],
  },
  {
    id: 'daniel-6',
    title: 'Daniel: faithful in a foreign land',
    description: 'Young exiles in Babylon who stay true to God: a king’s dream, a fiery furnace and a den of lions. Six days.',
    topic: 'story',
    about:
      'Jerusalem has fallen, and young Daniel and his friends are taken to Babylon to serve the king. They learn its language and do their work well, but they will not give up their God. The stories that follow are some of the best known in the Bible: the king’s dream, three friends in a fiery furnace, the writing on the wall, and Daniel in the lions’ den. Their God is with them in every fire.',
    helps: ['Learn how to stay faithful when everyone around you lives differently', 'See that God is in charge even of powerful kings', 'Take courage from friends who stood together'],
    illustration: 'daniel',
    dayTitles: ['Faithful from the start', 'The king’s dream', 'The fiery furnace', 'The proud king humbled', 'The writing on the wall', 'The lions’ den'],
    days: oneADay('DAN').slice(0, 6),
  },
  {
    id: 'acts-28',
    title: 'Acts: the church is born',
    description: 'From a room in Jerusalem to the heart of Rome: how the good news spread. One chapter a day for four weeks.',
    topic: 'book',
    about:
      'Acts was written by Luke as the second part of his Gospel. It begins with Jesus going up to heaven and the Holy Spirit coming at Pentecost. Then the good news spreads, “in Jerusalem, in all Judea and Samaria, and to the ends of the earth”: through Peter, through Stephen, and through Paul, who goes from persecuting Christians to planting churches across the Roman world.',
    helps: ['See how the first Christians lived, prayed and shared everything', 'Understand who Paul was and where his letters came from', 'Be encouraged that the good news can reach anyone'],
    illustration: 'acts',
    days: oneADay('ACT'),
  },
  {
    id: 'philippians-4',
    title: 'Philippians: joy in every season',
    description: 'A letter about joy, written from prison. One chapter a day for four days.',
    topic: 'book',
    about:
      'Paul wrote this warm thank-you letter to his friends in Philippi while he was in chains, not knowing if he would live or die. Yet the word that comes up again and again is joy. Philippians shows where that joy comes from: knowing Jesus, who humbled himself even to death on a cross. It also has some of the Bible’s best-loved lines on peace and contentment.',
    helps: ['Find joy that doesn’t depend on how things are going', 'Learn the secret of being content', 'Know God’s peace, which guards your heart and mind'],
    illustration: 'philippians',
    dayTitles: ['He who began a good work in you', 'The mind of Christ', 'Knowing Christ is worth everything', 'Rejoice, and the peace of God'],
    days: oneADay('PHP'),
  },
  {
    id: 'james-5',
    title: 'James: faith that works',
    description: 'Practical, direct wisdom on trials, words, money and prayer. One chapter a day for five days.',
    topic: 'book',
    about:
      'James was probably Jesus’ own brother, who did not believe in him until after the resurrection, then became a leader of the church in Jerusalem. His letter is short and direct, a bit like Proverbs for Christians. Real faith, he says, shows up in everyday life: in how we handle hard times, how we speak, how we treat the poor, and how we pray.',
    helps: ['Find practical help for trials, temptation and your words', 'Understand how faith and actions fit together', 'Learn to pray with confidence for others'],
    illustration: 'james',
    dayTitles: ['Trials, wisdom and doing the word', 'Faith without works', 'Taming the tongue', 'Come near to God', 'Patience and the prayer of faith'],
    days: oneADay('JAS'),
  },
];

export const STARTER_BY_ID: Record<string, Plan> = Object.fromEntries(STARTER_PLANS.map((p) => [p.id, p]));
