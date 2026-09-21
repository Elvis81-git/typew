// 國中生學習範圍專用題庫 (包含國中英語常用 1200/2000 字彙與國文會考必備成語)

const ENGLISH_WORDS = [
  // 3-5 字母 基礎字彙
  "book", "apple", "chair", "water", "music", "happy", "smart", "learn", "study", "table",
  "train", "plant", "clock", "green", "paper", "story", "earth", "space", "beach", "river",
  "world", "young", "front", "quiet", "clean", "heavy", "light", "fruit", "bread", "juice",
  
  // 6-8 字母 進階字彙
  "student", "teacher", "library", "science", "history", "english", "chinese", "subject",
  "notebook", "textbook", "homework", "brother", "sister", "family", "picture", "weather",
  "holiday", "country", "station", "hospital", "airport", "building", "kitchen", "bedroom",
  "grammar", "sentence", "spelling", "practice", "problem", "project", "message", "machine",
  "factory", "company", "stadium", "stomach", "healthy", "regular", "special", "natural",
  "digital", "perfect", "culture", "climate", "traffic", "courage", "freedom", "journey",

  // 8+ 字母 挑戰字彙
  "beautiful", "important", "different", "expensive", "wonderful", "challenge", "knowledge",
  "classmate", "understand", "remember", "newspaper", "dictionary", "experience", "environment",
  "population", "curiosity", "vocabulary", "education", "activity", "attention"
];

const CHINESE_WORDS = [
  // 國中會考與課本必備成語 (四字)
  "溫故知新", "熟能生巧", "鍥而不舍", "循序漸進", "勤能補拙", "同舟共濟", "自強不息", "專心致志",
  "腳踏實地", "破釜沉舟", "風捲殘雲", "水到渠成", "千鈞一髮", "臥薪嘗膽", "集思廣益", "精益求精",
  "迎刃而解", "海納百川", "青出於藍", "懸樑刺股", "披星戴月", "名落孫山", "程門立雪", "孟母三遷",
  "畫龍點睛", "井底之蛙", "杞人憂天", "狐假虎威", "胸有成竹", "旗開得勝", "勇往直前", "百發百中",
  "金榜題名", "漸入佳境", "乘風破浪", "一馬當先", "恍然大悟", "塞翁失馬", "愚公移山", "刻舟求劍",
  "守株待兔", "掩耳盜鈴", "買櫝還珠", "亡羊補牢", "熟能生巧", "刮目相看", "開卷有益", "學無止境",

  // 國中國文經典修辭與核心詞彙 (雙字/三字)
  "砥礪", "謙遜", "毅力", "堅韌", "啟發", "光陰", "歲月", "胸懷", "智慧", "經典",
  "真諦", "造詣", "抱負", "深邃", "盎然", "愜意", "睿智", "卓越", "沉澱", "璀璨",
  "座右銘", "里程碑", "座右銘"
];

class WordBank {
  static getRandomWord(mode = 'mixed') {
    let source = [];
    if (mode === 'en') {
      source = ENGLISH_WORDS;
    } else if (mode === 'zh') {
      source = CHINESE_WORDS;
    } else {
      // Mixed mode
      source = Math.random() < 0.5 ? ENGLISH_WORDS : CHINESE_WORDS;
    }
    const randomIndex = Math.floor(Math.random() * source.length);
    return source[randomIndex];
  }
}

module.exports = {
  WordBank,
  ENGLISH_WORDS,
  CHINESE_WORDS
};
