/* Rex himself: where his ears, arms and tail bend in each picture, his rooms, his things, and what he says. */
const EAR_L = [.372, .215, -.04, -.13, .07], EAR_R = [.628, .215, .04, -.13, .07], TAIL = [.645, .745, .14, -.12, .075];
const BONES = {
  neutral: [EAR_L, EAR_R, [.385, .575, -.07, .16, .05], [.615, .575, .07, .16, .05], TAIL],
  happy: [EAR_L, EAR_R, [.37, .565, -.17, -.11, .05], [.63, .565, .17, -.11, .05], [.64, .735, .13, -.12, .075]],
  wave: [EAR_L, EAR_R, [.37, .575, -.14, -.10, .05], null, TAIL],
  surprised: [EAR_L, EAR_R, [.38, .59, -.11, -.07, .045], [.62, .59, .11, -.07, .045], TAIL],
  plain: [EAR_L, EAR_R, null, null, TAIL], ears: [EAR_L, EAR_R, null, null, null], none: [null, null, null, null, null],
};
const MORE = {
  neutral: { bones: 'neutral' }, happy: { bones: 'happy', arm: .12 }, wave: { bones: 'wave' }, surprised: { bones: 'surprised', arm: .12 },
  laugh: { bones: 'plain', blink: false }, love: { bones: 'plain' }, hungry: { bones: 'plain' }, proud: { bones: 'plain' }, grumpy: { bones: 'plain', blink: false },
  sleepy: { bones: 'plain', blink: false }, poked: { bones: 'ears', blink: false, soft: .7 }, tickled: { bones: 'ears', blink: false },
  sad: { bones: 'none', soft: .6, neck: [.5, .54], belly: [.5, .8] }, bored: { bones: 'none', neck: [.36, .80], soft: .45, blink: false, belly: [.5, .78] }, full: { bones: 'none', soft: .7, blink: false }, study: { bones: 'none', soft: .6, blink: false },
  eat: { bones: 'ears', soft: .8 }, asleep: { bones: 'none', soft: .25, blink: false }, sit: { bones: 'ears' }, sofa: { bones: 'none', neck: [.5, .575], belly: [.48, .74], soft: .85 }, read: { bones: 'none' }, hang: { bones: 'plain', soft: .5, leg: [.77, .93, .407, .587] },
  wet: { bones: 'none', soft: .9 }, dirty: { bones: 'neutral' }, sick: { bones: 'plain', soft: .8, blink: false },
};
const WARM = { mul: [1, .945, .87], floor: [.93, .80, .68], rim: [1, .86, .62, .20] };
const FACE = { brushHue: [250, 140, 60], home: { frame: ['Rocket bed', 'Boat bed'], cover: ['Red blanket', 'Green blanket', 'Purple blanket'], couch: ['Navy sofa', 'Green sofa', 'Red sofa'] }, id: 'rex', own: { sick: 2 }, voices: [5], jaw: .86, name: 'Rex', kind: 'wolf pup', him: 'him', his: 'his', eye: [.4194, .3579, .5854, .3564], headW: .245, chin: .53, belly: .80, top: .17, crumb: '#b5562e', head: [.033, .235, .145], dig: 'Dig up a bone', bedAt: .41,
  seat: [.5, 1.05, .80], pillow: [.20, .44], basin: { spot: [.655, .90, .70], paste: [.80, .575], brush: [.915, .575] }, bristle: 128, hose: [['#6a3b22', .10], ['#bb7a50', .066], ['#f5cfae', .022]], wash: [.5, .955, .74], mud: [.647, .865, .54], sofa: [.2269, .6675, .4180], sofaCam: [1.55, 0, .62], stove: [136, 348, 236, 376], sink: [1060, 378, 1120, 410], slide: [[.262, .495, .27], [.318, .725, .32]], slideCam: [1.7, 0, .43, .29], ball: [.853, .727],
  swing: { x: .7917, bar: .318, slope: -.12, seat: .60, size: .36, sit: .775, hand: [.253, .463], ring: .042, wide: .27, eye: .47, ground: .715, look: .78, wood: ['#b57a48', '#7d4f2c', '#5d3a20', '#9c6639'] },
  lights: { living: { lamps: { off: ['off_l1', 'off_l2'], dark: .30, look: [.8, -.6] } }, kitchen: { lamps: { off: ['off_k1', 'off_k2', 'off_k3'], dark: .30, look: [-.8, -.6] } },
    bath: { wall: { off: ['off_wall1', 'off_wall2'], dark: .28, look: [.9, -.5] } }, bedroom: { lamp: { off: ['off_lamp'], dark: .34, glow: [.094, .58], look: [-.9, -.1] }, string: { off: ['off_string'], dark: .30, look: [0, -1] } } },
  light: { living: { ...WARM, dir: [.1, -.99] }, kitchen: { ...WARM, dir: [.2, -.98] }, bath: { ...WARM, mul: [1, .96, .90], dir: [.5, -.86] }, bedroom: { mul: [.96, .87, .78], floor: [.88, .74, .60], dir: [-.6, -.8], rim: [1, .82, .55, .22] },
    garden: { mul: [1, .995, .95], floor: [.86, .90, .72], dir: [.45, -.89], rim: [1, .99, .82, .30] } },
  fridge: [.775, .20, .97, .81], shower: .17 };
// name, price in barg, how much it fills, how much weight it adds, colour of its crumbs
const FOOD = [['Meat', 3, 22, 4, '#b5562e'], ['Chicken', 3, 20, 4, '#c9772f'], ['Fish', 3, 18, 2, '#a9c4d6'], ['Apple', 2, 14, 2, '#fff1c9'], ['Egg', 2, 14, 2, '#ffd34a'], ['Milk', 2, 14, 3, '#ffffff'], ['Burger', 6, 26, 13, '#d9a05a'], ['Pizza', 5, 24, 12, '#f2c14e'], ['Muffin', 4, 18, 12, '#8a5330'], ['Pancakes', 0, 24, 6, '#f0bf6a']];
const PROPS = { table: { front: 'table', x0: .20, y0: .70, x1: .80, y1: 1.306, top: .745, plate: [.5, .885] }, tub: { front: 'tub_front', back: 'tub', x0: .19, y0: .60, x1: .81, y1: 1.122, top: .725, seat: [.5, .94, .80], tool: [.88, .52] } };
const NOOKS = {"hide": [{"at": [0.06, 1.1, 0.52], "see": [[0, 625], [20, 624], [60, 630], [72, 648], [100, 655], [115, 672], [150, 690], [185, 695], [190, 715], [215, 756], [1344, 756], [1344, 0], [0, 0]]}, {"at": [0.95, 1.1, 0.52], "see": [[0, 0], [1344, 0], [1344, 622], [1310, 626], [1260, 634], [1225, 645], [1205, 670], [1170, 690], [1160, 712], [1130, 722], [1125, 756], [0, 756]]}, {"at": [0.505, 0.69, 0.36], "see": [[598, 0], [762, 0], [762, 393], [598, 393]]}, {"at": [0.178, 0.715, 0.2], "see": [[212, 388], [318, 388], [318, 530], [262, 522], [235, 508], [216, 470]]}], "stones": [[668, 521], [540, 565], [405, 590], [302, 630], [293, 663], [403, 678], [408, 714]], "tree": {"look": [0.1, 0.25], "porch": [0.243, 0.468, 0.2], "door": [[298, 221], [343, 223], [343, 346], [296, 346]], "window": [[197, 239], [225, 237], [225, 277], [201, 274]], "pane": [180, 225, 240, 290], "in": [0.157, 0.405, 0.135], "scope": [388, 230, 462, 348]}, "tent": {"look": [0.8, 0.6], "in": [0.805, 0.745, 0.28], "see": [[1091, 352], [1110, 398], [1150, 462], [1148, 478], [1139, 548], [1139, 572], [1024, 558], [1024, 538], [1018, 462], [1048, 424], [1080, 371]]}};      // places for rooms.js
const THINGS = {
  living: [[1108, 220, 1168, 292, 'globe', 'tick'], [366, 116, 430, 226, 'light', 'lamps'], [912, 116, 972, 226, 'light', 'lamps'], [536, 66, 810, 312, 'window', 'birds'], [26, 336, 430, 636, 'sofa'], [424, 362, 472, 454, 'water', 'bloom'], [526, 346, 820, 536, 'warm', 'fire'], [1042, 158, 1302, 600, 'book']],
  kitchen: [[280, 78, 334, 184, 'light', 'lamps'], [1016, 78, 1066, 184, 'light', 'lamps'], [854, 52, 908, 150, 'light', 'lamps'], [36, 170, 116, 286, 'tea', 'glass'], [20, 140, 222, 320, 'tea', 'glass'], [52, 340, 300, 596, 'cook', 'fire'], [340, 88, 508, 290, 'tea', 'glass'], [536, 66, 810, 334, 'window', 'birds'], [912, 72, 996, 142, 'water', 'bloom'], [838, 150, 1008, 290, 'cook', 'glass'], [802, 470, 912, 546, 'carrots', 'squeak'], [928, 404, 1034, 538, 'bin', 'pop'], [0, 296, 60, 410, 'cook', 'pop'], [0, 400, 232, 726, 'cook', 'pop'], [1036, 150, 1302, 610, 'fridge']],
  bath: [[264, 358, 346, 458, 'tub', 'squeak'], [380, 530, 444, 576, 'tub', 'squeak'], [1100, 126, 1168, 234, 'light', 'wall'], [1192, 146, 1218, 232, 'light', 'wall'], [52, 388, 414, 676, 'tub'], [276, 98, 462, 288, 'window', 'birds'], [1174, 58, 1302, 336, 'mirror', 'glass'], [1016, 346, 1334, 470, 'brush'], [1016, 470, 1334, 684, 'hands', 'water'], [626, 82, 744, 446, 'shower'], [744, 56, 836, 546, 'shower', 'pop'], [884, 190, 1092, 298, 'hands', 'squeak'], [74, 364, 192, 430, 'hands', 'squeak'], [350, 550, 468, 658, 'tub', 'pop'], [634, 628, 712, 660, 'shower', 'water']],
  bedroom: [[1160, 500, 1300, 562, 'scope', 'glass'], [88, 386, 164, 530, 'light', 'lamp'], [0, 0, 1210, 124, 'light', 'string'], [948, 212, 992, 256, 'clock', 'tick'], [166, 454, 214, 526, 'tea', 'glass'], [168, 312, 920, 612, 'sleep'], [510, 80, 832, 380, 'stars', 'glass'], [314, 142, 478, 256, 'stars', 'glass'], [872, 184, 1036, 300, 'stars', 'glass'], [986, 112, 1156, 220, 'stars', 'glass'], [1150, 506, 1324, 660, 'blocks', 'pop'], [1084, 604, 1200, 664, 'blocks', 'pop'], [54, 510, 242, 674, 'light', 'lamp'], [934, 232, 1344, 584, 'tent', 'squeak']],
  garden: [[170, 90, 400, 346, 'tree', 'pop'], [388, 236, 460, 348, 'scope', 'glass'], [1000, 228, 1130, 494, 'swing'], [1100, 506, 1192, 596, 'ball'], [320, 344, 470, 540, 'slide'], [640, 596, 1102, 686, 'mud'], [1176, 470, 1322, 606, 'carrots'], [1254, 370, 1318, 470, 'ball', 'pop'], [888, 212, 1246, 526, 'swing'], [60, 90, 476, 380, 'slide', 'birds'], [0, 430, 130, 610, 'water', 'bloom'], [420, 400, 560, 480, 'water', 'bloom'], [820, 400, 900, 480, 'water', 'bloom'], [0, 0, 340, 200, 'window', 'birds'], [930, 50, 1344, 210, 'window', 'birds'], [638, 512.0, 698, 530.0, 'stones', 'pop'], [502, 553.0, 578, 576.0, 'stones', 'pop'], [360, 576.0, 450, 603.0, 'stones', 'pop'], [256, 616.0, 348, 643.0, 'stones', 'pop'], [246, 648.0, 340, 677.0, 'stones', 'pop'], [363, 666.0, 443, 690.0, 'stones', 'pop'], [346, 695.0, 470, 732.0, 'stones', 'pop'], [0, 640, 130, 756, 'hide', 'squeak'], [1200, 640, 1344, 756, 'hide', 'squeak']],
};
// the wardrobe: name, price, slot (0 head, 1 eyes, 2 neck), middle and half size in the normal picture
const HEAD = { laugh: [.5022, .357, 1, 0], tickled: [.5022, .357, 1, 0], sleepy: [.5022, .345, 1, 0], poked: [.530, .383, .98, .13], study: [.482, .405, .96, -.04], asleep: [.34, .55, .9, -.2] };
const WEAR = { tie: ['Bow tie', 50, 2, 0.499, 0.5532, 0.0687, 0.0687], cap: ['Paw cap', 60, 0, 0.498, 0.1465, 0.0923, 0.0923], bandana: ['Bandana', 60, 2, 0.5176, 0.583, 0.1764, 0.1764], glasses: ['Smart glasses', 70, 1, 0.4868, 0.3335, 0.2076, 0.2076], shades: ['Cool glasses', 80, 1, 0.4775, 0.2192, 0.1589, 0.1589], scarf: ['Scarf', 80, 2, 0.4985, 0.6118, 0.1533, 0.1533], hat: ['Explorer hat', 90, 0, 0.4995, 0.1294, 0.1072, 0.1072], mask: ['Hero mask', 100, 1, 0.5083, 0.3481, 0.1974, 0.1974], crown: ['Crown', 500, 0, 0.498, 0.127, 0.082, 0.082] };      // cut from the Gemini pictures by tools/acc.py
const SUITS = { winter: ['Winter jacket', 250], spring: ['Raincoat', 200], summer: ['Summer shorts', 200], autumn: ['Checked shirt', 220], mountain: ['Mountain jacket', 350] };      // whole outfits painted on the body: img/on_NAME.webp (name, price)
const MUDDY = ['happy', 'laugh', 'love', 'wave', 'proud', 'surprised', 'tickled', 'sleepy', 'hungry', 'grumpy'];   // standing pictures that can show mud
function petInfo(raw) {
  const out = {}, E = FACE.eye;
  for (const [n, m] of Object.entries(MORE)) {
    const r = raw[n], [a, b] = r.eyes, far = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
    out[n] = { head: HEAD[n] || (far > .1 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(.92, Math.min(1.04, far / (E[2] - E[0]))), Math.atan2(b[1] - a[1], b[0] - a[0])] : [(E[0] + E[2]) / 2, (E[1] + E[3]) / 2, 1, 0]), eyes: r.eyes, tint: r.tint, mouth: r.mouth, lip: r.lip || null, rise: r.rise,
      alt: r.talk ? n + '_open' : null, shut: r.pair ? n + '_shut' : null, talk: r.pair ? n + '_talk' : null, sad: n === 'neutral' || n === 'sofa' ? n + '_sad' : null, mud: n === 'neutral' ? 1 : MUDDY.includes(n) ? 2 : 0, neck: [.5, r.chin || .53], belly: [.5, .72], ...m, bones: BONES[m.bones] };
  }
  for (const k in SUITS) out['on_' + k] = { ...out.neutral };                 // the same body and face, dressed
  for (const p of ['sofa', 'hang', 'sit', 'read']) {                             // dressed and sitting, swinging, sliding, reading: the neutral head, moved to where it is in that picture
    const n = out.neutral, e = raw[p].eyes, f = raw.neutral.eyes, x = (e[0][0] + e[1][0] - f[0][0] - f[1][0]) / 2, y = Math.max(-.04, (e[0][1] + e[1][1] - f[0][1] - f[1][1]) / 2), mv = (q) => q && [q[0] + x, q[1] + y, ...q.slice(2)];
    for (const k in SUITS) out['on_' + k + '_' + p] = { ...n, head: mv(n.head), eyes: n.eyes.map(mv), mouth: [n.mouth[0] + x, n.mouth[1] + y, n.mouth[2] + x, n.mouth[3] + y], lip: n.lip && [...mv(n.lip.slice(0, 4)), n.lip[4] && n.lip[4] + x, n.lip[5] && n.lip[5] + y, n.lip[6], n.lip[7]], alt: 'on_' + p + '_open', sad: 'on_' + p + '_sad', mud: 0, neck: mv(n.neck), belly: p === 'sofa' ? out.sofa.belly : n.belly, soft: .85, bones: n.bones.map((b, i) => i < 2 ? mv(b) : null) };
  }
  return out;
}

/* ---------- what he says: each line is one recorded clip, voice/ID.mp3 ---------- */
const LINES = {
  hello: "Hi! I'm your buddy! Let's learn English!", hey: 'Hey, buddy!', yay: 'Yes! Yes! Yes!', haha: 'Ha ha ha! Good one!',
  hungry: "Oh... I'm so hungry.", starving: 'Please... can I have some food?', full: 'Wow, I ate so much!', sleepy: "I'm getting sleepy...",
  sad: 'I missed you...', grumpy: 'Hey! Stop poking me!', wow: 'Oh! What was that?', love: "You're my best friend!",
  tickle: 'Hee hee hee! That tickles!', dizzy: 'Whoa... everything is spinning!', proud: 'I did it! I really did it!', bored: "There's nothing to do...",
  study: "Quiet please! I'm learning new words.", pet: 'Ohh, that feels so nice!', no1: "Don't touch me, please.", no2: "No! I'm bored. Play with me!", no3: "Not now! I'm too hungry.", poke1: 'Hey!', poke2: 'Ouch, my tummy!', poke3: 'That tickles!',
  carrot: 'Yum! A big bone!', yummy: 'That was yummy! Thank you!', morning: 'Good morning! I feel great!', letsleep: 'Five more minutes...',
  bath: "Oh no, I'm all wet!", mud: 'Mud is so much fun!', sick: "I don't feel very well...", better: 'All better now!', dance: "Let's dance!",
  night: 'Good night...', look: 'Do you want to play?',
  table: "Mmm, what's for dinner?", bite: 'Mmm, so good!', tub: 'Splash, splash! I love bubbles!', brush: "Let's brush my teeth!", clean: 'Look at my shiny teeth!',
  dirty: "I'm so dirty! I need a shower.", towel: 'Mmm, so warm and fluffy!',
  swing: 'Woohoo! Higher, higher!', slide: 'Woohoo! Again, again!', ball: 'Catch!', book: "Let's read a story!", dark: 'Hey! Who turned off the light?', light: "That's better!",
  water: "Grow big and strong, little tree!", window: "Look! A butterfly!", stars: "Wow, so many stars!", cook: "Let's cook pancakes!", tea: "Mmm, hot cocoa!", hands: "Wash, wash, wash my paws!", mirror: "Do I look cool?", hug: "My teddy bear!", blocks: "Let's build a tower!", clock: "What time is it?", bin: "Let's clean up!", warm: "Ahh, so warm!",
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
