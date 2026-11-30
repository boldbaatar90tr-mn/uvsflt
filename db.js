const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'database.sqlite');

let db = null;

function saveDb() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function sanitizeParams(params) {
  return params.map((p) => (p === undefined ? null : p));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(sanitizeParams(params));
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || null;
}

function execute(sql, params = []) {
  db.run(sql, sanitizeParams(params));
  const res = queryOne('SELECT last_insert_rowid() AS id');
  saveDb();
  return res ? res.id : null;
}

async function initDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run([
    'CREATE TABLE IF NOT EXISTS users (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  full_name TEXT NOT NULL,',
    '  username TEXT NOT NULL UNIQUE,',
    '  password_hash TEXT NOT NULL,',
    "  role TEXT NOT NULL DEFAULT 'teacher',",
    "  school TEXT DEFAULT '',",
    "  degree TEXT DEFAULT '',",
    "  email TEXT DEFAULT '',",
    "  phone TEXT DEFAULT '',",
    '  is_active INTEGER NOT NULL DEFAULT 1,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS posts (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  title TEXT NOT NULL,',
    '  category_slug TEXT NOT NULL,',
    "  summary TEXT DEFAULT '',",
    '  content TEXT NOT NULL,',
    '  image_path TEXT DEFAULT NULL,',
    "  image_url TEXT DEFAULT '',",
    '  file_path TEXT DEFAULT NULL,',
    '  file_name TEXT DEFAULT NULL,',
    "  external_url TEXT DEFAULT '',",
    "  visibility TEXT NOT NULL DEFAULT 'public',",
    '  author_id INTEGER,',
    '  views INTEGER NOT NULL DEFAULT 0,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,',
    '  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,',
    '  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS forum_posts (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  author_id INTEGER,',
    '  author_name TEXT NOT NULL,',
    "  category TEXT NOT NULL DEFAULT 'Асуулт Хариулт',",
    '  title TEXT NOT NULL,',
    '  content TEXT NOT NULL,',
    '  likes INTEGER NOT NULL DEFAULT 0,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS forum_comments (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  post_id INTEGER NOT NULL,',
    '  author_id INTEGER,',
    '  author_name TEXT NOT NULL,',
    '  content TEXT NOT NULL,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS forum_likes (',
    '  post_id INTEGER NOT NULL,',
    '  user_id INTEGER NOT NULL,',
    '  PRIMARY KEY (post_id, user_id)',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS gallery_photos (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    "  title TEXT DEFAULT '',",
    '  image_path TEXT DEFAULT NULL,',
    "  image_url TEXT DEFAULT '',",
    "  source TEXT NOT NULL DEFAULT 'upload',",
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS site_settings (',
    '  key TEXT PRIMARY KEY,',
    "  value TEXT DEFAULT ''",
    ');'
  ].join('\n'));

  db.run([
    'CREATE TABLE IF NOT EXISTS videos (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  title TEXT NOT NULL,',
    "  description TEXT DEFAULT '',",
    "  video_type TEXT NOT NULL DEFAULT 'youtube',",
    "  youtube_id TEXT DEFAULT '',",
    "  youtube_url TEXT DEFAULT '',",
    '  video_path TEXT DEFAULT NULL,',
    '  video_name TEXT DEFAULT NULL,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');'
  ].join('\n'));

  const postCols = queryAll('PRAGMA table_info(posts)');
  const colNames = new Set(postCols.map((c) => c.name));
  if (!colNames.has('image_path')) {
    db.run('ALTER TABLE posts ADD COLUMN image_path TEXT DEFAULT NULL');
  }
  if (!colNames.has('image_url')) {
    db.run("ALTER TABLE posts ADD COLUMN image_url TEXT DEFAULT ''");
  }

  const userCount = queryOne('SELECT COUNT(*) AS count FROM users');
  if (!userCount || userCount.count === 0) {
    const adminHash = bcrypt.hashSync('Admin123!', 10);
    const adminId = execute(
      'INSERT INTO users (full_name, username, password_hash, role, school, degree, email, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        'Б. Болормаа (Админ)',
        'admin',
        adminHash,
        'admin',
        'Увс аймаг БШУГ',
        'Ахлах аргазүйч, CELTA',
        'admin@flthub-uvs.mn',
        '99110000',
        1
      ]
    );

    const teacherHash = bcrypt.hashSync('Teacher123!', 10);
    execute(
      'INSERT INTO users (full_name, username, password_hash, role, school, degree, email, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        'Б. Сарантуяа',
        'sarantuya',
        teacherHash,
        'teacher',
        'Улаангом 1-р сургууль',
        'Тэргүүлэх багш',
        'sarantuya@school.mn',
        '99887766',
        1
      ]
    );

    const samplePosts = [
      {
        title: 'Англи хэлний сургалтад AI хиймэл оюун ба Пийрсон хөтөлбөрийг хослуулах нь',
        category_slug: 'argazui',
        summary: 'Сурагч бүрийн түвшинд тохирсон дасгал бэлтгэх, хичээлийн төлөвлөгөөг богино хугацаанд боловсруулах орчин үеийн арга зүй.',
        content: 'Орчин үеийн Англи хэлний заах арга зүйд дижитал хэрэглэгдэхүүн болон хиймэл оюун ухааны тусламжтайгаар CEFR A1-C1 түвшний унших, ярих дасгалуудыг ялгавартай бэлтгэх нь өндөр үр дүн өгч байна.\n\nАдмин самбараас та зураг болон PDF, Word файлуудыг шууд хавсарган нийтлэх боломжтой.',
        image_url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80',
        visibility: 'public'
      },
      {
        title: 'Элсэлтийн шалгалт (ЭЕШ)-ын даалгаврын бүтэц ба бэлтгэх зөвлөмж',
        category_slug: 'elselt',
        summary: 'ЭЕШ-ын сонсох болон уншин ойлгох хэсгийн даалгаврын задаргаа, багш нарт зориулсан чиглүүлэг.',
        content: 'Элсэлтийн шалгалтад сурагчдыг амжилттай бэлтгэхийн тулд цагийн менежмент, үгийн сангийн контекст шинжилгээ болон сонсох даалгаврын тэмдэглэл хөтлөх арга барилыг тогтмол дадлагажуулах шаардлагатай.',
        image_url: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=800&auto=format&fit=crop&q=80',
        visibility: 'public'
      },
      {
        title: 'CEFR B1-B2 түвшний ярианы чадварыг хөгжүүлэх 10 бүтээлч дасгал',
        category_slug: 'zovlomj',
        summary: 'Сурагчдыг хичээл дээр биеэ барилгүй Англиар чөлөөтэй ярихад туслах практик тоглоом ба дасгалууд.',
        content: 'Тав тухтай орчин бүрдүүлэх Speed Debating, Alibi Game, Story Chain зэрэг 10 шинэлэг аргыг хичээлдээ шууд хэрэгжүүлээрэй.',
        image_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&auto=format&fit=crop&q=80',
        visibility: 'public'
      },
      {
        title: 'Пийрсон (Pearson) хөтөлбөрийн хэрэгжилт ба үнэлгээний рубрик',
        category_slug: 'pearson',
        summary: 'Зөвхөн бүртгэлтэй багш нарт зориулсан Пийрсон хөтөлбөрийн ээлжит хичээлийн төлөвлөлтийн жишиг.',
        content: 'Энэхүү хэсэгт Пийрсон хөтөлбөрийн хичээлийн төлөвлөлт, сурагчийн ахиц дэвшлийг үнэлэх рубрик болон нэмэлт ажлын хуудасны заавар орсон болно.',
        image_url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop&q=80',
        visibility: 'teachers_only'
      }
    ];

    for (const p of samplePosts) {
      execute(
        'INSERT INTO posts (title, category_slug, summary, content, image_url, visibility, author_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [p.title, p.category_slug, p.summary, p.content, p.image_url, p.visibility, adminId]
      );
    }
  }

  const forumCount = queryOne('SELECT COUNT(*) AS count FROM forum_posts');
  if (!forumCount || forumCount.count === 0) {
    const f1 = execute(
      'INSERT INTO forum_posts (author_id, author_name, category, title, content, likes) VALUES (?, ?, ?, ?, ?, ?)',
      [
        null,
        'Оюунцэцэг Б. (1-р сургууль)',
        'Заах арга туршлага',
        'Бага ангийн 3-р ангид ярианы хичээлийг хэрхэн сонирхолтой явуулах вэ?',
        'Манай сурагчид үг цээжилдэг ч ярихаас эмээгээд байх юм. Та бүхэн хичээл дээрээ ямар хөгжилтэй тоглоом ашигладаг вэ?',
        14
      ]
    );
    execute(
      'INSERT INTO forum_comments (post_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
      [f1, null, 'Баатар М.', 'Бөмбөг шидэж асуулт асуух тоглоом болон Role-play маш сайн нөлөөлдөг шүү.']
    );
    execute(
      'INSERT INTO forum_comments (post_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
      [f1, null, 'Сэргэлэн багш', 'Аудио дуу болон хөдөлгөөнт TPR аргыг зөвлөж байна.']
    );

    const f2 = execute(
      'INSERT INTO forum_posts (author_id, author_name, category, title, content, likes) VALUES (?, ?, ?, ?, ?, ?)',
      [
        null,
        'Бат-Эрдэнэ багш',
        'ЭЕШ-ын бэлтгэл зөвлөмж',
        '2026 оны ЭЕШ-ын сонсох дасгалын аудионууд хаанаас авах вэ?',
        'Өнгөрсөн жилийн жишиг аудионууд дээр нэмээд сурагчдад зориулсан шинэ сонсголын материал хайж байна.',
        22
      ]
    );
    execute(
      'INSERT INTO forum_comments (post_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
      [f2, null, 'FLT Admin', 'Дээрх цэснээс "Элсэлтийн шалгалт" булан руу орж аудио болон дасгалуудыг татаж авч болно.']
    );
  }

  const galleryCount = queryOne('SELECT COUNT(*) AS count FROM gallery_photos');
  if (!galleryCount || galleryCount.count === 0) {
    const sampleGallery = [
      {
        title: 'Англи хэлний багш нарын арга зүйн сургалт',
        image_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&auto=format&fit=crop&q=80'
      },
      {
        title: 'Багш нарын хамтын ажиллагаа, туршлага солилцоо',
        image_url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80'
      },
      {
        title: 'Танхимын нээлттэй хичээл ба хэлэлцүүлэг',
        image_url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop&q=80'
      },
      {
        title: 'Сурагчдын олимпиад, уралдааны мөчүүд',
        image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&auto=format&fit=crop&q=80'
      }
    ];
    for (const g of sampleGallery) {
      execute(
        'INSERT INTO gallery_photos (title, image_url, source) VALUES (?, ?, ?)',
        [g.title, g.image_url, 'sample']
      );
    }
  }

  const videoCount = queryOne('SELECT COUNT(*) AS count FROM videos');
  if (!videoCount || videoCount.count === 0) {
    const sampleVideos = [
      {
        title: 'Reported Speech: The Grammar Gameshow (BBC Learning English)',
        description: 'Шууд бус яриа (Reported Speech)-г сурагчдад хөгжилтэй байдлаар заах хичээлийн жишиг видео.',
        youtube_id: 'cetrtFDN2Zg',
        youtube_url: 'https://youtu.be/cetrtFDN2Zg'
      },
      {
        title: 'More Reported Speech — Дүрмийн тайлбар ба дасгал',
        description: 'Англи хэлний дунд болон ахлах ангийн дүрмийн хичээлд ашиглах богино видео хичээл.',
        youtube_id: 'COEZy0ekdJY',
        youtube_url: 'https://youtu.be/COEZy0ekdJY'
      },
      {
        title: 'Ярианы чадварыг сайжруулах зөвлөгөө (BBC Learning English)',
        description: 'Сурагчдын ярианы итгэлийг нэмэгдүүлж, чөлөөтэй харилцах дадал олгох арга зүй.',
        youtube_id: 'u6QrbYDsj1g',
        youtube_url: 'https://youtu.be/u6QrbYDsj1g'
      }
    ];
    for (const v of sampleVideos) {
      execute(
        "INSERT INTO videos (title, description, video_type, youtube_id, youtube_url) VALUES (?, ?, 'youtube', ?, ?)",
        [v.title, v.description, v.youtube_id, v.youtube_url]
      );
    }
  }

  saveDb();
}

module.exports = {
  initDb,
  queryAll,
  queryOne,
  execute
};