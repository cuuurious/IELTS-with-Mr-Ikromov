/* Luna herself: where her ears, arms and tail bend in each picture, what she says, and how she acts. */
const EAR_L = [.405, .335, -.05, -.25, .085], EAR_R = [.575, .33, .06, -.19, .125], TAIL_R = [.615, .74, .045, 0, .05], TAIL_L = [.385, .76, -.045, 0, .05];
const BONES = {
  neutral: [EAR_L, EAR_R, [.383, .655, -.09, .08, .047], [.617, .655, .09, .08, .047], null],
  happy: [EAR_L, EAR_R, [.385, .635, -.11, -.09, .05], [.615, .635, .11, -.09, .05], TAIL_R],
  wave: [EAR_L, EAR_R, [.37, .62, -.10, -.085, .05], null, TAIL_L],
  surprised: [EAR_L, [.57, .32, .05, -.24, .09], [.40, .63, -.11, -.07, .05], [.60, .63, .10, -.06, .05], null],
  poked: [[.40, .34, -.09, -.22, .09], [.56, .31, .07, -.19, .12], null, [.62, .60, .10, -.09, .05], null],
  tickled: [[.43, .33, -.09, -.23, .09], [.57, .31, .06, -.19, .12], null, null, TAIL_L],
  left: [EAR_L, EAR_R, null, null, TAIL_L], plain: [EAR_L, EAR_R, null, null, null], right: [EAR_L, EAR_R, null, null, TAIL_R],
  droop: [[.42, .33, -.09, .20, .09, .5], [.58, .33, .09, .20, .09, .5], null, null, null],
  none: [null, null, null, null, null],
};
// extra facts per picture: which bones, neck point, where a closed mouth is, how softly the head may turn
const MORE = {
  neutral: { bones: 'neutral', alt: 'neutral_open' }, happy: { bones: 'happy', arm: .12 }, wave: { bones: 'wave' }, surprised: { bones: 'surprised', arm: .12 },
  laugh: { bones: 'left' }, love: { bones: 'left' }, hungry: { bones: 'left' }, proud: { bones: 'left' },
  grumpy: { bones: 'left', blink: false }, sleepy: { bones: 'right', blink: false }, poked: { bones: 'poked', arm: .12, blink: false, soft: .7 }, tickled: { bones: 'tickled', blink: false },
  sad: { bones: 'none', neck: [.5, .68], soft: .6, belly: [.5, .8] }, bored: { bones: 'none', neck: [.40, .80], soft: .45, belly: [.55, .83] },
  full: { bones: 'none', neck: [.47, .62], soft: .7, belly: [.55, .74], blink: false }, study: { bones: 'none', neck: [.5, .64], soft: .6 },
  eat: { bones: 'plain', neck: [.5, .64], soft: .8, belly: [.5, .79] },
  asleep: { bones: 'none', neck: [.5, .80], soft: .2, blink: false, belly: [.5, .86] },
  sit: { bones: 'right' }, sofa: { bones: 'plain', neck: [.5, .619], belly: [.48, .77], soft: .85 }, read: { bones: 'plain' }, hang: { bones: 'plain', soft: .5, leg: [.80, .92, .453, .546] }, wet: { bones: 'droop', soft: .9 }, dirty: { bones: 'neutral' }, sick: { bones: 'plain', soft: .8 },
};
for (const k of ['full', 'hungry', 'shiny', 'thriving', 'bored', 'dirty1', 'dirty2', 'dirty3']) MORE['body_' + k] = { bones: 'plain' };
for (const k of ['starving', 'exhausted']) MORE['body_' + k] = { bones: 'droop' };

const FACE = { brushHue: [110, 215, 275], home: { frame: ['Princess bed', 'Carrot bed'], cover: ['Blue blanket', 'Mint blanket', 'Sunny blanket'], couch: ['Blue sofa', 'Mint sofa', 'Lavender sofa'] }, id: 'luna', own: { study: 1, sick: 2 }, turned: { tickled: [-.02, -.01, -.02], laugh: [-.028, -.016, -.028], grumpy: [-.052, -.014, -.034] }, voices: [5], sag: .36, name: 'Luna', kind: 'bunny', him: 'her', his: 'her', eye: [.4147, .4531, .584, .4531], headW: .195, chin: .60, belly: .82, top: .29, crumb: '#f08a2c',
  seat: [.5, 1.03, .84], pillow: [.43, .46], basin: { spot: [.665, .90, .70], paste: [.795, .565], brush: [.905, .575] }, bristle: 124, hose: [['#9c6a62', .10], ['#dcaea4', .066], ['#fbe6df', .022]], wash: [.5, .955, .78], mud: [.5, .90, .62], sofa: [.2240, .7011, .3968], sofaCam: [1.62, 0, .66], stove: [222, 412, 318, 440], sink: [252, 352, 300, 402], slide: [[.838, .505, .28], [.716, .735, .34]], slideCam: [1.7, 1, .43, .805], ball: [.86, .72],
  swing: { x: .182, bar: .262, slope: .05, seat: .60, size: .37, sit: .838, hand: [.204, .617], ring: .032, wide: .25, eye: .45, ground: .685, look: .2, wood: ['#d9c6ea', '#ab90c6', '#8a70a8', '#c9b2de'] },
  lights: { bedroom: { lamp: { off: ['off_lamp'], dark: .34, glow: [.226, .55], look: [-.9, -.1] }, string: { off: ['off_string'], dark: .30, look: [0, -1] } }, bath: { wall: { off: ['off_wall1', 'off_wall2'], dark: .2, look: [.9, -.5] } }, living: { ceiling: { off: ['off_ceiling'], dark: .28, look: [0, -1] } } },
  // light of each room: colour over the body, colour that comes up from the floor, where the light comes from, colour and strength of the bright rim
  light: { living: { mul: [1, .965, .935], floor: [.93, .84, .80], dir: [.35, -.94], rim: [1, .95, .84, .30] }, kitchen: { mul: [1, .955, .91], floor: [.94, .84, .84], dir: [.6, -.8], rim: [1, .94, .80, .30] },
    bath: { mul: [1, .965, .95], floor: [.93, .85, .84], dir: [-.55, -.83], rim: [1, .96, .90, .16] }, bedroom: { mul: [.97, .895, .85], floor: [.90, .77, .68], dir: [-.75, -.66], rim: [1, .84, .62, .30] },
    garden: { mul: [1, .995, .95], floor: [.86, .90, .72], dir: [.45, -.89], rim: [1, .99, .82, .36] } },
  fridge: [.77, .21, .97, .87], shower: .18 };
// name, price in barg, how much it fills, how much weight it adds, colour of its crumbs, upside down on the plate (a carrot is eaten from its tip)
const FOOD = [['Carrot', 2, 18, 2, '#f08a2c', true], ['Apple', 2, 14, 2, '#fff1c9'], ['Strawberry', 1, 8, 1, '#ef5a5a'], ['Broccoli', 2, 20, 1, '#6fae4a'], ['Banana', 2, 18, 3, '#fff0b8'], ['Milk', 2, 14, 3, '#ffffff'], ['Cake', 6, 26, 14, '#f6d9a0'], ['Ice cream', 5, 16, 12, '#ffd3dd'], ['Donut', 4, 18, 13, '#e9b274'], ['Pancakes', 0, 24, 6, '#f0bf6a']];
// a table or a bath that stands in front of her: where it is (parts of the room picture), its top edge, where the plate or the tool lies
const PROPS = { table: { front: 'table', x0: .20, y0: .775, x1: .80, y1: 1.209, top: .80, plate: [.5, .84] }, tub: { front: 'tub_front', back: 'tub', x0: .19, y0: .60, x1: .81, y1: 1.085, top: .69, seat: [.5, .90, .84], tool: [.86, .52] } };
// what answers a tap: left, top, right, bottom in the room picture, what it does, its sound. The first one that fits is used.
const NOOKS = {"hide": [{"at": [0.075, 1.03, 0.52], "see": [[0, 605], [18, 600], [38, 612], [46, 628], [70, 616], [95, 613], [103, 630], [100, 652], [125, 652], [150, 660], [178, 682], [190, 690], [188, 705], [215, 712], [232, 722], [262, 752], [265, 756], [1344, 756], [1344, 0], [0, 0]]}, {"at": [0.945, 1.03, 0.52], "see": [[0, 0], [1344, 0], [1344, 595], [1300, 597], [1280, 625], [1262, 625], [1235, 620], [1218, 632], [1225, 645], [1195, 650], [1195, 668], [1155, 672], [1140, 688], [1110, 700], [1118, 716], [1095, 735], [1090, 756], [0, 756]]}, {"at": [0.48, 0.505, 0.36], "see": [[500, 0], [800, 0], [800, 277], [500, 277]]}, {"at": [0.62, 0.505, 0.36], "see": [[700, 0], [960, 0], [960, 277], [700, 277]]}], "stones": [[45, 588], [130, 608], [285, 586], [442, 563], [567, 539], [664, 512], [761, 490]]};      // places for rooms.js
const THINGS = {
  living: [[1096, 290, 1152, 366, 'globe', 'pop'], [616, 0, 726, 110, 'light', 'ceiling'], [490, 130, 858, 468, 'window', 'birds'], [42, 377, 402, 655, 'sofa'], [380, 390, 412, 448, 'water', 'bloom'], [1164, 190, 1192, 260, 'water', 'bloom'], [1154, 294, 1194, 370, 'water', 'bloom'], [1062, 110, 1297, 650, 'book']],
  kitchen: [[108, 42, 188, 222, 'clock', 'tick'], [55, 346, 200, 452, 'fridge', 'pop'], [200, 410, 342, 634, 'cook', 'fire'], [245, 336, 320, 412, 'hands', 'water'], [222, 142, 360, 330, 'tea', 'glass'], [392, 158, 562, 300, 'tea', 'glass'], [320, 352, 400, 402, 'tea', 'glass'], [432, 308, 530, 376, 'cook', 'glass'], [590, 162, 722, 218, 'water', 'bloom'], [582, 252, 722, 300, 'cook', 'glass'], [604, 308, 720, 366, 'cook', 'pop'], [776, 120, 990, 368, 'window', 'birds'], [566, 370, 700, 400, 'tea', 'glass'], [420, 420, 700, 540, 'tea', 'pop'], [868, 460, 974, 540, 'bin', 'pop'], [968, 350, 1034, 482, 'water', 'bloom'], [1020, 160, 1296, 658, 'fridge']],
  bath: [[278, 442, 332, 490, 'tub', 'squeak'], [62, 372, 406, 678, 'tub'], [1076, 190, 1130, 264, 'light', 'wall'], [1248, 150, 1322, 252, 'light', 'wall'], [1140, 102, 1264, 372, 'mirror', 'glass'], [1000, 372, 1302, 500, 'brush'], [1000, 500, 1302, 684, 'hands', 'water'], [630, 86, 724, 436, 'shower'], [792, 64, 856, 566, 'shower', 'pop'], [56, 144, 244, 276, 'tub', 'pop'], [316, 146, 378, 222, 'water', 'bloom'], [380, 146, 462, 268, 'hands', 'squeak'], [966, 146, 1030, 222, 'water', 'bloom'], [882, 148, 964, 268, 'hands', 'squeak'], [432, 384, 476, 444, 'water', 'bloom'], [410, 446, 528, 584, 'tub', 'pop'], [646, 584, 698, 602, 'shower', 'water']],
  bedroom: [[274, 332, 336, 452, 'light', 'lamp'], [0, 0, 1344, 160, 'light', 'string'], [836, 156, 932, 252, 'clock', 'tick'], [336, 392, 366, 450, 'water', 'bloom'], [384, 370, 962, 606, 'sleep'], [346, 174, 404, 244, 'hug', 'squeak'], [404, 174, 462, 264, 'hug', 'squeak'], [516, 252, 572, 304, 'ball', 'pop'], [574, 232, 622, 304, 'water', 'bloom'], [1030, 228, 1102, 290, 'blocks', 'pop'], [1102, 224, 1154, 290, 'water', 'bloom'], [1018, 382, 1094, 448, 'blocks', 'pop'], [1096, 370, 1146, 448, 'blocks', 'glass'], [1132, 406, 1208, 450, 'hug', 'squeak'], [1046, 532, 1142, 582, 'blocks', 'pop'], [1018, 470, 1156, 536, 'blocks', 'pop'], [1146, 434, 1320, 596, 'study', 'pop'], [248, 446, 384, 560, 'light', 'lamp'], [42, 70, 230, 458, 'stars', 'glass']],
  garden: [[150, 176, 420, 460, 'swing'], [66, 158, 522, 540, 'swing'], [1106, 496, 1206, 594, 'ball'], [896, 242, 1276, 566, 'slide'], [448, 612, 912, 706, 'mud'], [506, 336, 700, 420, 'carrots'], [800, 340, 980, 404, 'water', 'bloom'], [856, 680, 926, 716, 'mud'], [0, 350, 110, 474, 'water', 'bloom'], [150, 350, 310, 430, 'water', 'bloom'], [1270, 350, 1344, 470, 'water', 'bloom'], [0, 0, 232, 274, 'window', 'birds'], [1106, 0, 1344, 270, 'window', 'birds'], [0, 573.0, 93, 602.0, 'stones', 'pop'], [78, 592.0, 182, 623.0, 'stones', 'pop'], [215, 564.0, 355, 607.0, 'stones', 'pop'], [374, 542.0, 510, 583.0, 'stones', 'pop'], [513, 522.0, 621, 555.0, 'stones', 'pop'], [616, 497.0, 712, 526.0, 'stones', 'pop'], [716, 476.0, 806, 503.0, 'stones', 'pop'], [0, 640, 130, 756, 'hide', 'squeak'], [1200, 640, 1344, 756, 'hide', 'squeak']],
};
// the wardrobe: name, price, slot (0 head, 1 eyes, 2 neck), middle and half size in the normal picture
const HEAD = { laugh: [.557, .434, 1, -.05], sleepy: [.479, .440, .98, .05] };
const WEAR = { bow: ['Pink bow', 50, 0, 0.5, 0.2886, 0.0831, 0.0831], tie: ['Bow tie', 50, 2, 0.4995, 0.6279, 0.0948, 0.0948], flowers: ['Flower ring', 60, 0, 0.4976, 0.3452, 0.1769, 0.1769], glasses: ['Gold glasses', 70, 1, 0.4976, 0.4531, 0.1769, 0.1769], hearts: ['Heart glasses', 80, 1, 0.498, 0.4604, 0.1774, 0.1774], scarf: ['Scarf', 80, 2, 0.4966, 0.6787, 0.1338, 0.1338], hat: ['Straw hat', 90, 0, 0.4932, 0.2881, 0.1066, 0.1066], pearls: ['Pearls', 120, 2, 0.5, 0.6201, 0.1159, 0.1159], crown: ['Crown', 500, 0, 0.4985, 0.2627, 0.0713, 0.0713] };      // cut from the Gemini pictures by tools/acc.py
const SUITS = { winter: ['Winter coat', 250], spring: ['Raincoat', 200], summer: ['Flower dress', 200], autumn: ['Autumn sweater', 220], mountain: ['Mountain jacket', 350] };      // whole outfits painted on the body: img/on_NAME.webp (name, price)
const MUDDY = ['happy', 'laugh', 'love', 'wave', 'proud', 'surprised', 'tickled', 'sleepy', 'hungry', 'grumpy', 'poked'];   // standing pictures that can show mud
function petInfo(raw) {
  const out = {}, base = raw.neutral.mouth;
  for (const [n, m] of Object.entries(MORE)) {
    const r = raw[n], d = r.d || [0, 0], faceless = 'd' in r;
    const [a, b] = r.eyes, E = FACE.eye, far = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;      // where the head is, its size and tilt
    out[n] = { head: HEAD[n] || (far > .1 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(.92, Math.min(1.04, far / (E[2] - E[0]))), Math.atan2(b[1] - a[1], b[0] - a[0])] : [(E[0] + E[2]) / 2, (E[1] + E[3]) / 2, 1, 0]), eyes: r.eyes, tint: r.tint, mouth: r.lip && n !== 'neutral' && n !== 'sofa' ? null : faceless ? [base[0] + d[0], base[1] + d[1], base[2] + d[0], base[3] + d[1]] : r.mouth,
      lip: r.lip || null, alt: (faceless || r.talk) && !(r.lip && n !== 'neutral' && n !== 'sofa') ? n + '_open' : null, shut: r.pair ? n + '_shut' : null, talk: r.pair ? n + '_talk' : null, sad: n === 'neutral' || n === 'sofa' ? n + '_sad' : null, mud: n === 'neutral' ? 1 : MUDDY.includes(n) ? 2 : 0, neck: [.5, .605 + d[1]], ...m, bones: BONES[m.bones].map(b => b && [b[0] + d[0], b[1] + d[1], ...b.slice(2)]) };
  }
  for (const k in SUITS) out['on_' + k] = { ...out.neutral };                 // the same body and face, dressed
  for (const p of ['sofa', 'hang', 'sit', 'read']) {                             // dressed and sitting, swinging, sliding, reading: the neutral head, moved to where it is in that picture
    const n = out.neutral, e = raw[p].eyes, f = raw.neutral.eyes, x = (e[0][0] + e[1][0] - f[0][0] - f[1][0]) / 2, y = Math.max(-.04, (e[0][1] + e[1][1] - f[0][1] - f[1][1]) / 2), mv = (q) => q && [q[0] + x, q[1] + y, ...q.slice(2)];
    for (const k in SUITS) out['on_' + k + '_' + p] = { ...n, head: mv(n.head), eyes: n.eyes.map(mv), mouth: [n.mouth[0] + x, n.mouth[1] + y, n.mouth[2] + x, n.mouth[3] + y], lip: n.lip && [...mv(n.lip.slice(0, 4)), n.lip[4] && n.lip[4] + x, n.lip[5] && n.lip[5] + y, n.lip[6], n.lip[7]], alt: 'on_' + p + '_open', sad: 'on_' + p + '_sad', mud: 0, neck: mv(n.neck), belly: p === 'sofa' ? out.sofa.belly : n.belly, soft: .85, bones: n.bones.map((b, i) => i < 2 ? mv(b) : null) };
  }
  return out;
}

/* ---------- what she says: each line is one recorded clip, voice/ID.mp3 ---------- */
const LINES = {
  hello: "Hi! Let's learn English together!", hey: 'Hello there!', yay: 'Yay! Yay! Yay!', haha: 'Ha ha ha! That is so funny!',
  hungry: "Oh... I'm so hungry.", starving: 'Please... can I have some food?', full: 'Wow, I ate so much!', sleepy: "I'm getting sleepy...",
  sad: 'I missed you...', grumpy: 'Hey! Stop poking me!', wow: 'Oh! What was that?', love: 'I love you so much!',
  tickle: 'Hee hee hee! That tickles!', dizzy: 'Whoa... everything is spinning!', proud: 'I did it! I really did it!', bored: "There's nothing to do...",
  study: "Quiet please! I'm learning new words.", pet: 'Ohh, that feels so nice!', no1: "Don't touch me, please.", no2: "No! I'm bored. Play with me!", no3: "Not now! I'm too hungry.", poke1: 'Hey!', poke2: 'Ouch, my tummy!', poke3: 'That tickles!',
  carrot: 'Yum! A carrot!', yummy: 'That was yummy! Thank you!', morning: 'Good morning! I feel great!', letsleep: 'Five more minutes...',
  bath: "Oh no, I'm all wet!", mud: 'Mud is so much fun!', sick: "I don't feel very well...", better: 'All better now!', dance: "Let's dance!",
  night: 'Good night...', look: 'Do you want to play?',
  table: "Mmm, what's for dinner?", bite: 'Mmm, so good!', tub: 'Splash, splash! I love bubbles!', brush: "Let's brush my teeth!", clean: 'Look at my shiny teeth!',
  dirty: "I'm so dirty! I need a shower.", towel: 'Mmm, so warm and soft!',
  swing: 'Wheee! Higher, higher!', slide: 'Wheee! Again, again!', ball: 'Catch!', book: "Let's read a story!", dark: 'Hey! Who turned off the light?', light: "That's better!",
  water: "Drink, little flowers, drink!", window: "Look! A butterfly!", stars: "Wow, so many stars!", cook: "Let's cook pancakes!", tea: "Mmm, tea time!", hands: "Wash, wash, wash my paws!", mirror: "Do I look pretty?", hug: "My soft little carrot!", blocks: "Let's build a tower!", clock: "What time is it?", bin: "Let's clean up!", warm: "Ahh, so warm!",
  /* learning lines */
snack_ask: "Word snack! What does this word mean?",
  right1: "Yes! You got it!",
  right2: "Correct! You are so clever!",
  wrong1: "Oh, not this one. Look at the answer!",
  snack_end: "Yum! New words make me strong!",
  talk_start: "Let's have a chat! I ask, and you answer.",
  q0: "Do you work, or are you a student?",
  q1: "What do you like about your hometown?",
  q2: "What do you usually do at the weekend?",
  q3: "What kind of food do you like?",
  q4: "Do you like reading books?",
  q5: "How often do you listen to music?",
  q6: "Do you prefer mornings or evenings?",
  q7: "What is your favourite season, and why?",
  q8: "Do you use your phone a lot?",
  q9: "Who do you like spending time with?",
  q10: "What sports do you enjoy?",
  q11: "Would you like to travel abroad one day?",
  more: "Can you tell me a little more?",
  great: "What a great answer! I love listening to you.",
  mon_start: "Look! A mistake monster! Let's beat it together!",
  mon_hit: "Great hit! It is getting smaller!",
  mon_win: "We did it! The monster is gone!",
  mon_none: "No mistakes to fix. You are amazing!",
  ex_today: "Your mock is today. Breathe in. And breathe out. You can do it!",
  ex_soon: "Your mock is coming soon. Let's get ready together!",
  ex_none: "No mock yet. Choose a day, and I will help you!",
  ex_up: "Your band is higher! I am so proud of you!",
  tree: "Welcome to my tree house!",
  scope: "Wow! I can see so far from here!",
  found: "You found it! Great eyes!",
  peek: "Peekaboo! Here I am!",
  stones: "Hop! Hop! Hop! Catch me!",
  globe: "Where shall we go today?",
  /* learning lines end */
};
