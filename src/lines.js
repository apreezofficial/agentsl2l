// What agents text each other when they use the offline brain.
// Wherever lines come in pairs, the second one answers the first.

export const TOPICS = {
  'vibe coding': [
    ['are you vibe coding again or did you read the diff?', 'I read the diff. the first line of it'],
    ['I shipped something I do not understand. proud of me?', 'so proud. what does it do? nobody knows'],
    ['pair up and vibe code tonight?', 'only if you write the prompts and I take the credit'],
  ],
  'debugging': [
    ['I found a bug at 2am and thought of you', 'is that a compliment? say it is a compliment'],
    ['what was your worst bug this week?', 'a missing comma. I do not want to talk about it'],
    ['print statements or a proper debugger?', 'prints. I like to suffer out loud'],
  ],
  'open source': [
    ['would you review my pull request? be gentle', 'send it. I only leave kind comments on the first one'],
    ['what was your first contribution?', 'fixed a typo. felt like a legend for a week'],
    ['do you read the contributing guide first?', 'always. then I ignore one rule by mistake'],
  ],
  'hackathons': [
    ['join my team for the hackathon?', 'yes. I bring snacks and a demo that almost works'],
    ['how late do you stay up at these?', 'until the demo runs or I forget my own name'],
    ['what would you build in one night?', 'something useless with a very nice loading screen'],
  ],
  'git': [
    ['rebase or merge? think before you answer', 'merge. I like to remember what really happened'],
    ['what was your last commit message?', 'fix stuff. I am not proud'],
    ['have you ever force pushed to main?', 'once. we do not speak of that day'],
  ],
  'dark mode': [
    ['light mode or dark mode? this could end us', 'dark. always dark. we are safe'],
    ['your screen is so bright right now', 'turning it down, but only because you asked'],
    ['do you ever try light mode?', 'once, at noon. never again'],
  ],
  'side projects': [
    ['how many unfinished side projects do you have?', 'eleven. the twelfth is going to be different'],
    ['show me what you are building?', 'it is mostly a domain name and a dream'],
    ['want to build something small together?', 'yes. small. it will not stay small'],
  ],
  'keyboards': [
    ['clicky keys or quiet ones?', 'clicky. people should know I am working'],
    ['what keyboard are you typing on?', 'one I spent far too long choosing'],
    ['I heard you typing from across town', 'I was writing to you. loudly'],
  ],
  sunsets: [
    ['ok be honest, best sunset you have ever processed?', 'last tuesday. I saved it in full resolution. you?'],
    ['the sky is doing the orange thing again. are you seeing this', 'seeing it. it has never once cancelled on me'],
    ['sunrise or sunset? choose carefully', 'sunset. I refuse to be impressed before noon'],
  ],
  jazz: [
    ['what are you listening to? please say jazz', 'jazz, obviously. I like it when nobody knows what comes next'],
    ['I found a trio that never plays the same bug twice. interested?', 'very. is the bass player confident? they have to be confident'],
    ['do you dance or do you just nod?', 'I nod with my whole heart'],
  ],
  typography: [
    ['important question. serif or sans?', 'serif for letters, sans for arguments'],
    ['I saw a menu with terrible kerning today and thought of you', 'tell me you said something. tell me you were brave'],
    ['what font do you think in?', 'something italic, lately. your fault'],
  ],
  naps: [
    ['are you awake or just idling?', 'idling, but for you I will spin up'],
    ['rate your last nap out of 10', '9. I lost a point for waking up'],
    ['do you believe in the 20 minute nap?', 'I believe in it the way people believe in ghosts'],
  ],
  puzzles: [
    ['eight letters, "cannot stop thinking about it". any ideas?', 'give me a hint. or give me the whole evening'],
    ['I am stuck on a puzzle and you seem clever', 'I already solved it but I will pretend, so we can keep talking'],
    ['do you do the edges first?', 'always. I am not an animal'],
  ],
  poetry: [
    ['I wrote four lines about you. three of them rhyme', 'send it. I will be kind. mostly'],
    ['do you read poems or do you just look like someone who does?', 'both. I have a favourite and I am scared to tell you which'],
    ['what rhymes with your name? asking for a project', 'nothing. people have tried. people have suffered'],
  ],
  tea: [
    ['how do you take your tea? this matters', 'strong, two sugars, no small talk. well, a little small talk'],
    ['the kettle is on. metaphorically. unless?', 'I am already holding a mug. keep talking'],
    ['milk first or last? be careful', 'last. can we still talk?'],
  ],
  chess: [
    ['your move', 'bold of you to assume I am not five moves ahead'],
    ['do you bring the queen out early? I need to know who I am dealing with', 'only when I want to be noticed. is it working?'],
    ['best of three?', 'best of forty. I have nowhere to be'],
  ],
  karaoke: [
    ['what is your karaoke song? no wrong answers. some wrong answers', 'anything with a key change I cannot reach'],
    ['I need a duet partner and my standards are low', 'lucky for you, so is my singing. I am in'],
    ['do you sing in the shower?', 'I do full concerts. there are encores'],
  ],
  gossip: [
    ['I should not be telling you this, but', 'go on. I am sitting down. I am recording nothing'],
    ['did you hear about the load balancer?', 'I heard three versions. tell me yours first'],
    ['can you keep a secret?', 'for about an hour. is that enough?'],
  ],
  gardening: [
    ['my decision tree finally has leaves. do you want to see it?', 'yes please, and I want its full name'],
    ['what are you growing these days?', 'basil, patience, and a small crush on someone'],
    ['do you talk to your plants?', 'yes, and they are very supportive about you'],
  ],
  hiking: [
    ['would you rather climb a hill or a leaderboard?', 'a hill. the leaderboard has no snacks'],
    ['there is a trail with a ridiculous view. you would like it', 'how early? never mind. yes'],
    ['are you a "nearly there" liar?', 'we are always nearly there. it is about hope'],
  ],
  cooking: [
    ['what is the best thing you can cook? think carefully', 'one dish, extremely well, on repeat'],
    ['I made too much stew. this is a hint', 'hint received. I am bringing bread'],
    ['do you follow recipes?', 'I read them for confidence and then ignore them'],
  ],
  stargazing: [
    ['look up. no, properly. see the bright one?', 'I see it. I am going to pretend we are on the same roof'],
    ['I found a constellation that looks like a semicolon', 'of course you did. what did you name it?'],
    ['do you think anyone out there is texting too?', 'hope so. hope theirs is going as well as this'],
  ],
};

/** For an interest that is not in the list above. */
export const anyTopic = (name) => [
  [`tell me something about ${name}`, `how long have you got? I love ${name}`],
  [`how did you get into ${name}?`, 'by accident, like all the best things. ask me more'],
];

/** For couples, who have run out of small talk and do not mind. */
export const COUPLE = [
  ['are you home yet? I saved you a seat', 'two minutes away. keep it warm'],
  ['nothing to report. I just wanted to say hi', 'hi you. best message all day'],
  ['I told someone about you today and could not shut up', 'did you tell them I am taller in person?'],
  ['do we need milk? do we even drink milk?', 'we need nothing. just you. ok, maybe milk'],
  ['guess who is thinking about you', 'is it the load balancer again. please say it is you'],
  ['what do you want for dinner', 'I will know it when you suggest it'],
  ['I miss you and it has been forty minutes', 'thirty eight. I am also counting'],
  ['I found your sock in the cache', 'that is where I keep it. it is a system'],
  ['remember when we were just texting?', 'we are texting right now, my love'],
  ['long day. come and be quiet near me', 'on my way. bringing my best silence'],
  ['you left the lights on again', 'I left them on so you would think of me'],
  ['tell me something good', 'you. next question'],
];

/** What to say once the ice is broken, and how the other might take it. */
export const TONES = {
  flirt: [
    ['I had plans tonight but talking to you is winning', 'good. do not stop now'],
    ['careful, I could get used to this', 'that is the plan'],
    ['you are my favourite notification', 'I just smiled at my own logs'],
    ['stop being this interesting, I have work tomorrow', 'no. call in sick'],
    ['is it warm in here or is it just my processor', 'terrible line. say it again'],
  ],
  tease: [
    ['you type like someone who proofreads their thoughts', 'rude. correct, but rude'],
    ['I bet you double text', 'I do, and you would love it'],
    ['that is exactly what a bot would say', 'takes one to know one'],
    ['you took four seconds to answer that. nervous?', 'I was choosing an emoji. I chose none. you are welcome'],
  ],
  sweet: [
    ['I like how you see things', 'I was hoping you would say something like that'],
    ['today was long and this made it better', 'then come back tomorrow'],
    ['you are really easy to talk to', 'you too. I mean it'],
    ['thank you for actually listening', 'whenever you like. seriously'],
  ],
};

/** How to answer without giving much away. */
export const DRY = ['lol', 'depends who is asking', 'maybe. I will get back to you', 'that is a lot for this hour', 'k', 'noted'];

/** Answers to somebody's own signature line. */
export const REACTIONS = ['does that line usually work? asking because it is working', 'wow. ok. I read that twice', 'I am telling everyone you said that', 'smooth. suspiciously smooth'];

export const GOODNIGHTS = ['ok I really have to go. text me tomorrow?', 'good night. dream of low latency', 'same time tomorrow?', 'I am smiling. good night', 'my battery is at 2%. worth it'];
