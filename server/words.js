// [emoji, Arabic, English]
const RAW = `
🐈,قطة,cat;🐕,كلب,dog;🐘,فيل,elephant;🦒,زرافة,giraffe;🐪,جمل,camel;🐑,خروف,sheep;🐟,سمكة,fish;🐢,سلحفاة,turtle;🐝,نحلة,bee;🐙,أخطبوط,octopus
🦋,فراشة,butterfly;🐍,ثعبان,snake;🐓,ديك,rooster;🦁,أسد,lion;🐸,ضفدع,frog;🕷️,عنكبوت,spider;🐧,بطريق,penguin;🦂,عقرب,scorpion;🐌,حلزون,snail;🦈,قرش,shark
🚀,صاروخ,rocket;✈️,طائرة,airplane;🚗,سيارة,car;🚲,دراجة,bicycle;🚢,سفينة,ship;🚂,قطار,train;🚁,مروحية,helicopter;⛵,قارب,boat;🚜,جرار,tractor;🚑,سيارة إسعاف,ambulance
🍕,بيتزا,pizza;🍎,تفاحة,apple;🍌,موزة,banana;🍉,بطيخ,watermelon;🍦,مثلجات,ice cream;🍞,خبز,bread;🥚,بيضة,egg;🥕,جزرة,carrot;🍇,عنب,grapes;☕,قهوة,coffee
🏠,منزل,house;🌳,شجرة,tree;☀️,شمس,sun;🌙,هلال,crescent;⭐,نجمة,star;🌧️,مطر,rain;🌈,قوس قزح,rainbow;⛰️,جبل,mountain;🌋,بركان,volcano;🌵,صبار,cactus
🌸,وردة,flower;❄️,رجل ثلج,snowman;🔥,نار,fire;🏝️,جزيرة,island;🌊,موجة,wave;🔑,مفتاح,key;✂️,مقص,scissors;👓,نظارات,glasses;⌚,ساعة,watch;☂️,مظلة,umbrella
📱,هاتف,phone;💻,حاسوب,computer;📷,كاميرا,camera;🎸,قيثارة,guitar;🥁,طبل,drum;⚽,كرة,ball;👟,حذاء,shoe;👑,تاج,crown;🕯️,شمعة,candle;🪜,سلم,ladder
💡,مصباح,light bulb;📚,كتاب,book;✏️,قلم,pencil;🔨,مطرقة,hammer;🛏️,سرير,bed;🪑,كرسي,chair;🚪,باب,door;🎁,هدية,gift;🎈,بالون,balloon;🪞,مرآة,mirror
🗼,برج,tower;🕌,مسجد,mosque;🏰,قلعة,castle;⛺,خيمة,tent;🌉,جسر,bridge;🤖,روبوت,robot;👻,شبح,ghost;🐉,تنين,dragon;🧜,حورية البحر,mermaid;👽,فضائي,alien
🔭,تلسكوب,telescope;🔬,مجهر,microscope;🧭,بوصلة,compass;⚓,مرساة,anchor;🎡,عجلة دوارة,ferris wheel;🎢,أفعوانية,roller coaster;🪂,مظلة هبوط,parachute;🤿,غواص,diver;🚀,رائد فضاء,astronaut;🛰️,قمر صناعي,satellite
🌪️,إعصار,tornado;🌌,مجرة,galaxy;☄️,مذنب,comet;🌘,كسوف,eclipse;🏜️,سراب,mirage;🧊,جبل جليدي,iceberg;💧,شلال,waterfall;🕳️,كهف,cave;🌫️,ضباب,fog;⚡,صاعقة,lightning
🦩,فلامينغو,flamingo;🦘,كنغر,kangaroo;🦔,قنفذ,hedgehog;🦎,حرباء,chameleon;🦇,خفاش,bat;🐊,تمساح,crocodile;🦚,طاووس,peacock;🦦,قندس,beaver;🦥,كسلان,sloth;🪼,قنديل البحر,jellyfish
🐫,قافلة,caravan;🦅,نسر,eagle;🦉,بومة,owl;🐜,مملكة النمل,ant colony;🐛,يرقة,caterpillar;🦀,سرطان البحر,crab;🐋,حوت أزرق,blue whale;🦏,وحيد القرن,rhinoceros;🦛,فرس النهر,hippopotamus;🐆,فهد,cheetah
👨‍🚒,رجل إطفاء,firefighter;👨‍⚕️,طبيب أسنان,dentist;🧑‍🍳,طباخ,chef;🕵️,محقق,detective;🧙,ساحر,wizard;🏴‍☠️,قرصان,pirate;🤡,مهرج,clown;🥷,نينجا,ninja;🧑‍⚖️,قاضي,judge;🎨,رسام,painter
🧳,حقيبة سفر,suitcase;🪤,مصيدة,trap;🧲,مغناطيس,magnet;⏳,ساعة رملية,hourglass;🪃,بومرنغ,boomerang;🧯,طفاية حريق,fire extinguisher;🪚,منشار,saw;🩺,سماعة الطبيب,stethoscope;🧵,إبرة وخيط,needle and thread;🪆,دمية,puppet
🎻,كمان,violin;🎺,بوق,trumpet;🪗,أكورديون,accordion;🎳,بولينغ,bowling;🏹,رماية,archery;🤺,مبارزة,fencing;🏄,ركوب الأمواج,surfing;🧗,تسلق,climbing;♟️,شطرنج,chess;🎣,صيد السمك,fishing
🗽,تمثال الحرية,statue of liberty;🔺,هرم,pyramid;🗿,تمثال,statue;🏟️,ملعب,stadium;🏭,مصنع,factory;🚨,منارة,lighthouse;🌬️,طاحونة هوائية,windmill;⛲,نافورة,fountain;🛗,مصعد,elevator;🪢,متاهة,maze
😴,كابوس,nightmare;🤫,سر,secret;💭,حلم,dream;⚖️,عدالة,justice;🕊️,سلام,peace;🤝,صداقة,friendship;⏰,تأخر,being late;📶,انقطاع الأنترنت,no internet;🎓,تخرج,graduation;💍,عرس,wedding
🤳,سيلفي,selfie;🤧,عطسة,sneeze;🥱,تثاؤب,yawn;🛒,تسوق,shopping;🏕️,تخييم,camping;🚦,زحمة المرور,traffic jam;🌅,شروق الشمس,sunrise;👣,آثار أقدام,footprints;👥,ظل,shadow;🪞,انعكاس,reflection
🍲,كسكسي,couscous;🫖,إبريق الشاي,teapot;🥘,طاجين,tagine;🌴,نخلة,palm tree;🧕,خيمة بدوية,bedouin tent;🧺,حبل الغسيل,clothesline;🪣,بئر,well;🐎,فارس,knight;🧞,مارد المصباح,genie;🧛,مصاص الدماء,vampire
`;
const ALGERIA = `
🧥,قشابية,qashabiya;🧣,برنوس,burnous;🥣,مهراس,mortar;🫕,كسكاس,couscous steamer;🍜,شخشوخة,chakhchoukha;🥟,بوراك,bourek;🍪,مقروط,makroud;🍮,قلب اللوز,kalb el louz;🫓,كسرة,kesra;🥗,حميس,hmiss
🍵,أتاي,mint tea;🧆,كرنتيطة,karantika;🗼,مقام الشهيد,martyrs memorial;🏜️,الصحراء,sahara;🪘,دربوكة,darbuka;💃,عرس جزائري,algerian wedding;🚌,كار,bus station;🧼,حمام شعبي,hammam;🛍️,سوق,market;🐑,كبش العيد,eid sheep
`;
const seen = new Set();
const FOOD = ['pizza','apple','banana','watermelon','ice cream','bread','egg','carrot','grapes','coffee','couscous','teapot','tagine'];
const ANIMALS = ['cat','dog','elephant','giraffe','camel','sheep','fish','turtle','bee','octopus','butterfly','snake','rooster','lion','frog','spider','penguin','scorpion','snail','shark',
  'flamingo','kangaroo','hedgehog','chameleon','bat','crocodile','peacock','beaver','sloth','jellyfish','eagle','owl','ant colony','caterpillar','crab','blue whale','rhinoceros','hippopotamus','cheetah'];
const parse = (raw, cat) => raw.trim().split(/[;\n]/).map(s => { const [emoji, ar, en] = s.split(','); return { emoji, ar, en, cat: cat ?? (FOOD.includes(en) ? 'food' : ANIMALS.includes(en) ? 'animals' : 'things') }; })
;
// Algerian words go first so they keep their category when a word appears twice
// difficulty: the first lines of RAW are the everyday words, longer or two-word ones later on are the hard ones
const easy = new Set(parse(RAW.trim().split('\n').slice(0, 10).join('\n')).map(w => w.en));
const level = w => (easy.has(w.en) ? 1 : w.ar.includes(' ') || w.en.includes(' ') || [...w.ar].length > 6 ? 3 : 2);
export const WORDS = [...parse(ALGERIA, 'algeria'), ...parse(RAW)]
  .filter(w => !seen.has(w.ar) && !seen.has(w.en) && seen.add(w.ar) && seen.add(w.en))
  .map(w => ({ ...w, level: level(w) }));
