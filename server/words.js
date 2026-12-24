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
`;
export const WORDS = RAW.trim().split(/[;\n]/).map(s => { const [emoji, ar, en] = s.split(','); return { emoji, ar, en }; });
