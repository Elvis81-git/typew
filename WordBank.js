// 零基礎到進階分級題庫（去重 + 中文注音提示 + 國中必備字彙與成語）

const ENGLISH_TIERS = {
  easy: [
    "cat", "dog", "sun", "pen", "red", "cup", "box", "hat", "run", "fun",
    "bus", "car", "key", "map", "egg", "tea", "book", "milk", "tree", "fish",
    "star", "home", "hand", "love", "time", "good", "blue", "desk", "door", "lamp",
    "cake", "bird", "rain", "wind", "play", "read", "walk", "jump", "rice", "snow"
  ],
  normal: [
    "apple", "chair", "water", "music", "happy", "smart", "learn", "study", "table", "train",
    "plant", "clock", "green", "paper", "story", "earth", "space", "beach", "river", "world",
    "young", "front", "quiet", "clean", "heavy", "light", "fruit", "bread", "juice", "student",
    "teacher", "library", "science", "history", "english", "chinese", "subject", "brother", "sister", "family",
    "picture", "weather", "holiday", "country", "station", "kitchen", "bedroom", "grammar", "problem", "project",
    "message", "machine", "healthy", "regular", "special", "natural", "digital", "perfect", "culture", "climate",
    "traffic", "courage", "freedom", "journey"
  ],
  hard: [
    "notebook", "textbook", "homework", "hospital", "airport", "building", "sentence", "spelling", "practice", "factory",
    "company", "stadium", "stomach", "beautiful", "important", "different", "expensive", "wonderful", "challenge", "knowledge",
    "classmate", "understand", "remember", "newspaper", "dictionary", "experience", "environment", "population", "curiosity", "vocabulary",
    "education", "activity", "attention"
  ]
};

const CHINESE_TIERS = {
  easy: [
    { text: "早安", zhuyin: "ㄗㄠˇ ㄢ" },
    { text: "老師", zhuyin: "ㄌㄠˇ ㄕ" },
    { text: "同學", zhuyin: "ㄊㄨㄥˊ ㄒㄩㄝˊ" },
    { text: "學校", zhuyin: "ㄒㄩㄝˊ ㄒㄧㄠˋ" },
    { text: "電腦", zhuyin: "ㄉㄧㄢˋ ㄋㄠˇ" },
    { text: "鍵盤", zhuyin: "ㄐㄧㄢˋ ㄆㄢˊ" },
    { text: "滑鼠", zhuyin: "ㄏㄨㄚˊ ㄕㄨˇ" },
    { text: "螢幕", zhuyin: "ㄧㄥˊ ㄇㄨˋ" },
    { text: "教室", zhuyin: "ㄐㄧㄠˋ ㄕˋ" },
    { text: "書包", zhuyin: "ㄕㄨ ㄅㄠ" },
    { text: "課本", zhuyin: "ㄎㄜˋ ㄅㄣˇ" },
    { text: "作業", zhuyin: "ㄗㄨㄛˋ ㄧㄝˋ" },
    { text: "運動", zhuyin: "ㄩㄣˋ ㄉㄨㄥˋ" },
    { text: "音樂", zhuyin: "ㄧㄣ ㄩㄝˋ" },
    { text: "快樂", zhuyin: "ㄎㄨㄞˋ ㄌㄜˋ" },
    { text: "朋友", zhuyin: "ㄆㄥˊ ㄧㄡˇ" },
    { text: "家人", zhuyin: "ㄐㄧㄚ ㄖㄣˊ" },
    { text: "天氣", zhuyin: "ㄊㄧㄢ ㄑㄧˋ" },
    { text: "陽光", zhuyin: "ㄧㄤˊ ㄍㄨㄤ" },
    { text: "下雨", zhuyin: "ㄒㄧㄚˋ ㄩˇ" },
    { text: "早餐", zhuyin: "ㄗㄠˇ ㄘㄢ" },
    { text: "午餐", zhuyin: "ㄨˇ ㄘㄢ" },
    { text: "晚餐", zhuyin: "ㄨㄢˇ ㄘㄢ" },
    { text: "喝水", zhuyin: "ㄏㄜ ㄕㄨㄟˇ" },
    { text: "水果", zhuyin: "ㄕㄨㄟˇ ㄍㄨㄛˇ" },
    { text: "蘋果", zhuyin: "ㄆㄧㄥˊ ㄍㄨㄛˇ" },
    { text: "台灣", zhuyin: "ㄊㄞˊ ㄨㄢ" },
    { text: "台北", zhuyin: "ㄊㄞˊ ㄅㄟˇ" },
    { text: "時間", zhuyin: "ㄕˊ ㄐㄧㄢ" },
    { text: "今天", zhuyin: "ㄐㄧㄣ ㄊㄧㄢ" },
    { text: "明天", zhuyin: "ㄇㄧㄥˊ ㄊㄧㄢ" },
    { text: "練習", zhuyin: "ㄌㄧㄢˋ ㄒㄧˊ" },
    { text: "進步", zhuyin: "ㄐㄧㄣˋ ㄅㄨˋ" },
    { text: "加油", zhuyin: "ㄐㄧㄚ ㄧㄡˊ" },
    { text: "努力", zhuyin: "ㄋㄨˇ ㄌㄧˋ" },
    { text: "微笑", zhuyin: "ㄨㄟˊ ㄒㄧㄠˋ" }
  ],
  normal: [
    { text: "毅力", zhuyin: "ㄧˋ ㄌㄧˋ" },
    { text: "堅韌", zhuyin: "ㄐㄧㄢ ㄖㄣˋ" },
    { text: "啟發", zhuyin: "ㄑㄧˇ ㄈㄚ" },
    { text: "光陰", zhuyin: "ㄍㄨㄤ ㄧㄣ" },
    { text: "歲月", zhuyin: "ㄙㄨㄟˋ ㄩㄝˋ" },
    { text: "胸懷", zhuyin: "ㄒㄩㄥ ㄏㄨㄞˊ" },
    { text: "智慧", zhuyin: "ㄓˋ ㄏㄨㄟˋ" },
    { text: "經典", zhuyin: "ㄐㄧㄥ ㄉㄧㄢˇ" },
    { text: "抱負", zhuyin: "ㄅㄠˋ ㄈㄨˋ" },
    { text: "卓越", zhuyin: "ㄓㄨㄛˊ ㄩㄝˋ" },
    { text: "沉澱", zhuyin: "ㄔㄣˊ ㄉㄧㄢˋ" },
    { text: "謙遜", zhuyin: "ㄑㄧㄢ ㄒㄩㄣˋ" },
    { text: "座右銘", zhuyin: "ㄗㄨㄛˋ ㄧㄡˋ ㄇㄧㄥˊ" },
    { text: "里程碑", zhuyin: "ㄌㄧˇ ㄔㄥˊ ㄅㄟ" },
    { text: "溫故知新", zhuyin: "ㄨㄣ ㄍㄨˋ ㄓ ㄒㄧㄣ" },
    { text: "熟能生巧", zhuyin: "ㄕㄡˊ ㄋㄥˊ ㄕㄥ ㄑㄧㄠˇ" },
    { text: "專心致志", zhuyin: "ㄓㄨㄢ ㄒㄧㄣ ㄓˋ ㄓˋ" },
    { text: "腳踏實地", zhuyin: "ㄐㄧㄠˇ ㄊㄚˋ ㄕˊ ㄉㄧˋ" },
    { text: "水到渠成", zhuyin: "ㄕㄨㄟˇ ㄉㄠˋ ㄑㄩˊ ㄔㄥˊ" },
    { text: "畫龍點睛", zhuyin: "ㄏㄨㄚˋ ㄌㄨㄥˊ ㄉㄧㄢˇ ㄐㄧㄥ" },
    { text: "井底之蛙", zhuyin: "ㄐㄧㄥˇ ㄉㄧˇ ㄓ ㄨㄚ" },
    { text: "勇往直前", zhuyin: "ㄩㄥˇ ㄨㄤˇ ㄓˊ ㄑㄧㄢˊ" },
    { text: "百發百中", zhuyin: "ㄅㄞˇ ㄈㄚ ㄅㄞˇ ㄓㄨㄥˋ" },
    { text: "一馬當先", zhuyin: "ㄧ ㄇㄚˇ ㄉㄤ ㄒㄧㄢ" },
    { text: "亡羊補牢", zhuyin: "ㄨㄤˊ ㄧㄤˊ ㄅㄨˇ ㄌㄠˊ" },
    { text: "開卷有益", zhuyin: "ㄎㄞ ㄐㄩㄢˋ ㄧㄡˇ ㄧˋ" },
    { text: "學無止境", zhuyin: "ㄒㄩㄝˊ ㄨˊ ㄓˇ ㄐㄧㄥˋ" },
    { text: "刮目相看", zhuyin: "ㄍㄨㄚ ㄇㄨˋ ㄒㄧㄤ ㄎㄢˋ" }
  ],
  hard: [
    { text: "鍥而不舍", zhuyin: "ㄑㄧㄝˋ ㄦˊ ㄅㄨˋ ㄕㄜˇ" },
    { text: "循序漸進", zhuyin: "ㄒㄩㄣˊ ㄒㄩˋ ㄐㄧㄢˋ ㄐㄧㄣˋ" },
    { text: "勤能補拙", zhuyin: "ㄑㄧㄣˊ ㄋㄥˊ ㄅㄨˇ ㄓㄨㄛˊ" },
    { text: "同舟共濟", zhuyin: "ㄊㄨㄥˊ ㄓㄡ ㄍㄨㄥˋ ㄐㄧˋ" },
    { text: "自強不息", zhuyin: "ㄗˋ ㄑㄧㄤˊ ㄅㄨˋ ㄒㄧˊ" },
    { text: "破釜沉舟", zhuyin: "ㄆㄛˋ ㄈㄨˇ ㄔㄣˊ ㄓㄡ" },
    { text: "風捲殘雲", zhuyin: "ㄈㄥ ㄐㄩㄢˇ ㄘㄢˊ ㄩㄣˊ" },
    { text: "千鈞一髮", zhuyin: "ㄑㄧㄢ ㄐㄩㄣ ㄧ ㄈㄚˇ" },
    { text: "臥薪嘗膽", zhuyin: "ㄨㄛˋ ㄒㄧㄣ ㄔㄤˊ ㄉㄢˇ" },
    { text: "集思廣益", zhuyin: "ㄐㄧˊ ㄙ ㄍㄨㄤˇ ㄧˋ" },
    { text: "精益求精", zhuyin: "ㄐㄧㄥ ㄧˋ ㄑㄧㄡˊ ㄐㄧㄥ" },
    { text: "迎刃而解", zhuyin: "ㄧㄥˊ ㄖㄣˋ ㄦˊ ㄐㄧㄝˇ" },
    { text: "海納百川", zhuyin: "ㄏㄞˇ ㄋㄚˋ ㄅㄞˇ ㄔㄨㄢ" },
    { text: "青出於藍", zhuyin: "ㄑㄧㄥ ㄔㄨ ㄩˊ ㄌㄢˊ" },
    { text: "懸樑刺股", zhuyin: "ㄒㄩㄢˊ ㄌㄧㄤˊ ㄘˋ ㄍㄨˇ" },
    { text: "披星戴月", zhuyin: "ㄆㄧ ㄒㄧㄥ ㄉㄞˋ ㄩㄝˋ" },
    { text: "名落孫山", zhuyin: "ㄇㄧㄥˊ ㄌㄨㄛˋ ㄙㄨㄣ ㄕㄢ" },
    { text: "程門立雪", zhuyin: "ㄔㄥˊ ㄇㄣˊ ㄌㄧˋ ㄒㄩㄝˇ" },
    { text: "孟母三遷", zhuyin: "ㄇㄥˋ ㄇㄨˇ ㄙㄢ ㄑㄧㄢ" },
    { text: "杞人憂天", zhuyin: "ㄑㄧˇ ㄖㄣˊ ㄧㄡ ㄊㄧㄢ" },
    { text: "狐假虎威", zhuyin: "ㄏㄨˊ ㄐㄧㄚˇ ㄏㄨˇ ㄨㄟ" },
    { text: "胸有成竹", zhuyin: "ㄒㄩㄥ ㄧㄡˇ ㄔㄥˊ ㄓㄨˊ" },
    { text: "旗開得勝", zhuyin: "ㄑㄧˊ ㄎㄞ ㄉㄜˊ ㄕㄥˋ" },
    { text: "金榜題名", zhuyin: "ㄐㄧㄣ ㄅㄤˇ ㄊㄧˊ ㄇㄧㄥˊ" },
    { text: "漸入佳境", zhuyin: "ㄐㄧㄢˋ ㄖㄨˋ ㄐㄧㄚ ㄐㄧㄥˋ" },
    { text: "乘風破浪", zhuyin: "ㄔㄥˊ ㄈㄥ ㄆㄛˋ ㄌㄤˋ" },
    { text: "恍然大悟", zhuyin: "ㄏㄨㄤˇ ㄖㄢˊ ㄉㄚˋ ㄨˋ" },
    { text: "塞翁失馬", zhuyin: "ㄙㄞˋ ㄨㄥ ㄕ ㄇㄚˇ" },
    { text: "愚公移山", zhuyin: "ㄩˊ ㄍㄨㄥ ㄧˊ ㄕㄢ" },
    { text: "刻舟求劍", zhuyin: "ㄎㄜˋ ㄓㄡ ㄑㄧㄡˊ ㄐㄧㄢˋ" },
    { text: "守株待兔", zhuyin: "ㄕㄡˇ ㄓㄨ ㄉㄞˋ ㄊㄨˋ" },
    { text: "掩耳盜鈴", zhuyin: "ㄧㄢˇ ㄦˇ ㄉㄠˋ ㄌㄧㄥˊ" },
    { text: "買櫝還珠", zhuyin: "ㄇㄞˇ ㄉㄨˊ ㄏㄨㄢˊ ㄓㄨ" },
    { text: "砥礪", zhuyin: "ㄉㄧˇ ㄌㄧˋ" },
    { text: "真諦", zhuyin: "ㄓㄣ ㄉㄧˋ" },
    { text: "造詣", zhuyin: "ㄗㄠˋ ㄧˋ" },
    { text: "深邃", zhuyin: "ㄕㄣ ㄙㄨㄟˋ" },
    { text: "盎然", zhuyin: "ㄤˋ ㄖㄢˊ" },
    { text: "愜意", zhuyin: "ㄑㄧㄝˋ ㄧˋ" },
    { text: "睿智", zhuyin: "ㄖㄨㄟˋ ㄓˋ" },
    { text: "璀璨", zhuyin: "ㄘㄨㄟˇ ㄘㄢˋ" }
  ]
};

const ENGLISH_WORDS = [
  ...ENGLISH_TIERS.easy,
  ...ENGLISH_TIERS.normal,
  ...ENGLISH_TIERS.hard
];

const CHINESE_WORDS = [
  ...CHINESE_TIERS.easy.map(w => w.text),
  ...CHINESE_TIERS.normal.map(w => w.text),
  ...CHINESE_TIERS.hard.map(w => w.text)
];

class WordBank {
  static getPool(lang, difficulty = 'normal') {
    if (lang === 'en') {
      if (difficulty === 'easy') return ENGLISH_TIERS.easy.map(t => ({ text: t, lang: 'en', zhuyin: '' }));
      if (difficulty === 'normal') return [...ENGLISH_TIERS.easy, ...ENGLISH_TIERS.normal].map(t => ({ text: t, lang: 'en', zhuyin: '' }));
      return [...ENGLISH_TIERS.normal, ...ENGLISH_TIERS.hard].map(t => ({ text: t, lang: 'en', zhuyin: '' }));
    }
    if (difficulty === 'easy') return CHINESE_TIERS.easy.map(w => ({ ...w, lang: 'zh' }));
    if (difficulty === 'normal') return [...CHINESE_TIERS.easy, ...CHINESE_TIERS.normal].map(w => ({ ...w, lang: 'zh' }));
    return [...CHINESE_TIERS.normal, ...CHINESE_TIERS.hard].map(w => ({ ...w, lang: 'zh' }));
  }

  static getRandomWordEntry(mode = 'mixed', difficulty = 'normal') {
    let lang = mode;
    if (mode !== 'en' && mode !== 'zh') {
      lang = Math.random() < 0.5 ? 'en' : 'zh';
    }
    const pool = this.getPool(lang, difficulty);
    const randomIndex = Math.floor(Math.random() * pool.length);
    return pool[randomIndex];
  }

  static getRandomWord(mode = 'mixed', difficulty = 'normal') {
    return this.getRandomWordEntry(mode, difficulty).text;
  }
}

module.exports = {
  WordBank,
  ENGLISH_WORDS,
  CHINESE_WORDS,
  ENGLISH_TIERS,
  CHINESE_TIERS
};
