const fs = require('fs');
const path = require('path');

(function autoFixFiles() {
  const bad = String.fromCharCode(92, 96);
  const good = String.fromCharCode(96);
  const files = [
    path.join(__dirname, 'db.js'),
    path.join(__dirname, 'public', 'app.js')
  ];
  for (let i = 0; i < files.length; i++) {
    try {
      if (fs.existsSync(files[i])) {
        const text = fs.readFileSync(files[i], 'utf8');
        if (text.indexOf(bad) !== -1) {
          fs.writeFileSync(files[i], text.split(bad).join(good), 'utf8');
          console.log('Автоматаар заслаа:', files[i]);
        }
      }
    } catch (e) {}
  }
})();

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const crypto = require('crypto');
const { initDb, queryAll, queryOne, execute } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOADS_DIR = path.join(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const CATEGORIES = [
  { slug: 'home', name: 'Эхлэл', type: 'home' },
  { slug: 'argazui', name: 'Аргазүй', type: 'posts' },
  { slug: 'olimpiad', name: 'Олимпиад уралдаан', type: 'posts' },
  { slug: 'elselt', name: 'Элсэлтийн шалгалт', type: 'posts' },
  { slug: 'guitsetgel', name: 'Гүйцэтгэлийн үнэлгээ', type: 'posts' },
  { slug: 'khondlongiin', name: 'Хөндлөнгийн үнэлгээ', type: 'posts' },
  { slug: 'ulsyn-shalgalt', name: 'Улсын шалгалт', type: 'posts' },
  { slug: 'angi-devshih', name: 'Анги дэвших шалгалт', type: 'posts' },
  { slug: 'zovlomj', name: 'Зөвлөмж', type: 'posts' },
  { slug: 'surgalt', name: 'Сургалт', type: 'posts' },
  { slug: 'huuli-erhzui', name: 'Хууль эрхзүй', type: 'posts' },
  { slug: 'hutulbur-heregjilt', name: 'Сургалтын хөтөлбөрийн хэрэгжилт', type: 'posts' },
  { slug: 'pearson', name: 'Пийрсон хөтөлбөрийн хэрэгжилт', type: 'posts' },
  { slug: 'medee', name: 'Мэдээ мэдээлэл', type: 'posts' },
  { slug: 'bagsh-nar', name: 'Багш нар', type: 'teachers' }
];

const POST_CATEGORY_SLUGS = new Set(
  CATEGORIES.filter((c) => c.type === 'posts').map((c) => c.slug)
);

const ALLOWED_FILE_EXT = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx',
  '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.webp', '.zip', '.txt', '.mp3',
  '.html', '.htm'
]);
const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.ogg', '.mov', '.m4v']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = Date.now() + '-' + crypto.randomBytes(6).toString('hex') + ext;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'cover_image' || file.fieldname === 'photos') {
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        return cb(new Error('Зураг зөвхөн PNG, JPG, WEBP, GIF форматтай байна.'));
      }
      return cb(null, true);
    }
    if (file.fieldname === 'video_file') {
      if (!ALLOWED_VIDEO_EXT.has(ext)) {
        return cb(new Error('Бичлэг зөвхөн MP4, WEBM, OGG, MOV форматтай байна.'));
      }
      return cb(null, true);
    }
    if (!ALLOWED_FILE_EXT.has(ext)) {
      return cb(new Error('Зөвшөөрөгдөөгүй файлын өргөтгөл байна.'));
    }
    cb(null, true);
  }
});

const uploadPostMedia = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'cover_image', maxCount: 1 }
]);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'flt-hub-uvs-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    }
  })
);

app.use(express.static(path.join(__dirname, 'public')));

function getCurrentUser(req) {
  if (!req.session || !req.session.userId) return null;
  const user = queryOne(
    'SELECT id, full_name, username, role, school, degree, email, phone, is_active FROM users WHERE id = ?',
    [req.session.userId]
  );
  if (!user || user.is_active !== 1) {
    req.session.destroy(() => {});
    return null;
  }
  return user;
}

function requireAuth(req, res, next) {
  const user = getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Та эхлээд системд нэвтэрнэ үү.' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const user = getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Та эхлээд системд нэвтэрнэ үү.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Зөвхөн админ хандах эрхтэй.' });
  }
  req.user = user;
  next();
}

function decodeOriginalName(name) {
  try {
    return Buffer.from(name, 'latin1').toString('utf8');
  } catch {
    return name;
  }
}

function removeUploadedFile(filename) {
  if (!filename) return;
  const fullPath = path.join(UPLOADS_DIR, path.basename(filename));
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

function cleanHttpUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function extractYouTubeId(url) {
  if (!url) return '';
  const str = String(url).trim();
  const reg = new RegExp('(?:youtube\\.com/(?:watch\\?.*v=|embed/|shorts/|live/)|youtu\\.be/)([A-Za-z0-9_-]{11})');
  const m = str.match(reg);
  return m ? m[1] : '';
}

function resolveImageSrc(row) {
  if (row.image_path) {
    return '/api/images/' + row.id + '?v=' + encodeURIComponent(row.updated_at || row.id);
  }
  const url = cleanHttpUrl(row.image_url);
  return url || null;
}

app.get('/api/auth/me', (req, res) => {
  res.json({ user: getCurrentUser(req) });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Нэвтрэх нэр болон нууц үгээ оруулна уу.' });
  }

  const user = queryOne('SELECT * FROM users WHERE username = ?', [username.trim().toLowerCase()]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Нэвтрэх нэр эсвэл нууц үг буруу байна.' });
  }

  if (user.is_active !== 1) {
    return res.status(403).json({ error: 'Таны нэвтрэх эрхийг админ түр хаасан байна.' });
  }

  req.session.userId = user.id;
  res.json({
    user: {
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      role: user.role,
      school: user.school,
      degree: user.degree,
      email: user.email,
      phone: user.phone
    }
  });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.put('/api/auth/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Шинэ нууц үг дор хаяж 6 тэмдэгттэй байна.' });
  }
  const user = queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Одоогийн нууц үг буруу байна.' });
  }
  const newHash = bcrypt.hashSync(newPassword, 10);
  execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
  res.json({ ok: true, message: 'Нууц үг амжилттай солигдлоо.' });
});

app.get('/api/categories', requireAuth, (req, res) => {
  const counts = queryAll('SELECT category_slug, COUNT(*) AS count FROM posts GROUP BY category_slug');
  const countMap = {};
  counts.forEach((c) => {
    countMap[c.category_slug] = c.count;
  });
  const totalPosts = counts.reduce((sum, c) => sum + c.count, 0);
  const teacherCountRow = queryOne('SELECT COUNT(*) AS count FROM users WHERE is_active = 1');

  const list = CATEGORIES.map((cat) => ({
    ...cat,
    count:
      cat.slug === 'home'
        ? totalPosts
        : cat.slug === 'bagsh-nar'
        ? teacherCountRow?.count || 0
        : countMap[cat.slug] || 0
  }));

  res.json({ categories: list });
});

app.get('/api/posts', requireAuth, (req, res) => {
  const { category, q } = req.query;

  let sql = [
    'SELECT p.id, p.title, p.category_slug, p.summary, p.content,',
    'p.image_path, p.image_url,',
    'p.file_path, p.file_name, p.external_url, p.visibility,',
    'p.views, p.created_at, p.updated_at,',
    'u.full_name AS author_name, u.degree AS author_degree',
    'FROM posts p',
    'LEFT JOIN users u ON p.author_id = u.id',
    'WHERE 1=1'
  ].join(' ');
  const params = [];

  if (category && category !== 'home' && category !== 'all') {
    sql += ' AND p.category_slug = ?';
    params.push(category);
  }

  if (q && q.trim()) {
    const search = '%' + q.trim() + '%';
    sql += ' AND (p.title LIKE ? OR p.summary LIKE ? OR p.content LIKE ?)';
    params.push(search, search, search);
  }

  sql += ' ORDER BY p.created_at DESC, p.id DESC';

  const rows = queryAll(sql, params);
  const safeRows = rows.map((row) => ({
    id: row.id,
    title: row.title,
    category_slug: row.category_slug,
    summary: row.summary,
    image_src: resolveImageSrc(row),
    has_file: Boolean(row.file_path),
    file_name: row.file_name,
    has_external_url: Boolean(row.external_url),
    visibility: row.visibility,
    locked: false,
    views: row.views,
    author_name: row.author_name || 'Админ',
    author_degree: row.author_degree || 'Аргазүйч багш',
    created_at: row.created_at
  }));

  res.json({ posts: safeRows });
});

app.get('/api/posts/:id', requireAuth, (req, res) => {
  const post = queryOne(
    [
      'SELECT p.*, u.full_name AS author_name, u.degree AS author_degree',
      'FROM posts p',
      'LEFT JOIN users u ON p.author_id = u.id',
      'WHERE p.id = ?'
    ].join(' '),
    [req.params.id]
  );

  if (!post) {
    return res.status(404).json({ error: 'Мэдээлэл олдсонгүй.' });
  }

  execute('UPDATE posts SET views = views + 1 WHERE id = ?', [post.id]);
  post.views += 1;
  post.image_src = resolveImageSrc(post);
  post.has_cover_image = Boolean(post.image_path);

  res.json({ post });
});

app.get('/api/images/:postId', requireAuth, (req, res) => {
  const post = queryOne('SELECT * FROM posts WHERE id = ?', [req.params.postId]);
  if (!post || !post.image_path) {
    return res.status(404).json({ error: 'Зураг олдсонгүй.' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(post.image_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Зураг олдсонгүй.' });
  }
  res.sendFile(fullPath);
});

app.get('/api/files/:postId', requireAuth, (req, res) => {
  const post = queryOne('SELECT * FROM posts WHERE id = ?', [req.params.postId]);
  if (!post || !post.file_path) {
    return res.status(404).json({ error: 'Файл олдсонгүй.' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(post.file_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Сервер дээр файл олдсонгүй.' });
  }
  res.download(fullPath, post.file_name || 'material');
});

app.get('/api/files/view/:postId', requireAuth, (req, res) => {
  const post = queryOne('SELECT * FROM posts WHERE id = ?', [req.params.postId]);
  if (!post || !post.file_path) {
    return res.status(404).json({ error: 'Файл олдсонгүй.' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(post.file_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Сервер дээр файл олдсонгүй.' });
  }

  if (req.query.format === 'b64') {
    const buf = fs.readFileSync(fullPath);
    if (!buf || buf.length === 0) {
      return res.status(400).json({ error: 'Хадгалсан файл хоосон (0 байт) байна.' });
    }
    return res.json({ size: buf.length, b64: buf.toString('base64') });
  }

  const ext = path.extname(post.file_name || post.file_path).toLowerCase();
  if (ext === '.html' || ext === '.htm') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src 'self' data:;"
    );
    return res.sendFile(fullPath);
  }
  if (ext === '.pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    return res.sendFile(fullPath);
  }
  res.setHeader('Content-Disposition', 'inline');
  return res.sendFile(fullPath);
});

app.get('/api/videos', requireAuth, (req, res) => {
  const rows = queryAll('SELECT * FROM videos ORDER BY id DESC');
  const videos = rows.map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description || '',
    video_type: v.video_type,
    youtube_id: v.youtube_id || '',
    youtube_url: v.youtube_url || '',
    video_name: v.video_name || '',
    embed_url: v.youtube_id ? 'https://www.youtube.com/embed/' + v.youtube_id : '',
    thumb_url: v.youtube_id ? 'https://img.youtube.com/vi/' + v.youtube_id + '/hqdefault.jpg' : '',
    stream_url: v.video_path ? '/api/videos/stream/' + v.id : '',
    created_at: v.created_at
  }));
  res.json({ videos });
});

app.get('/api/videos/stream/:id', requireAuth, (req, res) => {
  const row = queryOne('SELECT * FROM videos WHERE id = ?', [req.params.id]);
  if (!row || !row.video_path) {
    return res.status(404).json({ error: 'Бичлэг олдсонгүй.' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(row.video_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Бичлэгийн файл олдсонгүй.' });
  }
  res.sendFile(fullPath);
});

app.post('/api/admin/videos', requireAdmin, upload.single('video_file'), (req, res) => {
  const { title, description, youtube_url } = req.body;
  if (!title || !title.trim()) {
    if (req.file) removeUploadedFile(req.file.filename);
    return res.status(400).json({ error: 'Бичлэгийн гарчгийг оруулна уу.' });
  }

  const ytId = extractYouTubeId(youtube_url);
  if (!req.file && !ytId) {
    return res.status(400).json({
      error: 'YouTube видеоны зөв холбоос оруулах эсвэл компьютерээс бичлэг сонгоно уу.'
    });
  }

  if (req.file) {
    const newId = execute(
      "INSERT INTO videos (title, description, video_type, video_path, video_name) VALUES (?, ?, 'upload', ?, ?)",
      [title.trim(), (description || '').trim(), req.file.filename, decodeOriginalName(req.file.originalname)]
    );
    return res.status(201).json({ ok: true, id: newId });
  }

  const newId = execute(
    "INSERT INTO videos (title, description, video_type, youtube_id, youtube_url) VALUES (?, ?, 'youtube', ?, ?)",
    [title.trim(), (description || '').trim(), ytId, cleanHttpUrl(youtube_url)]
  );
  res.status(201).json({ ok: true, id: newId });
});

app.put('/api/admin/videos/:id', requireAdmin, upload.single('video_file'), (req, res) => {
  const existing = queryOne('SELECT * FROM videos WHERE id = ?', [req.params.id]);
  if (!existing) {
    if (req.file) removeUploadedFile(req.file.filename);
    return res.status(404).json({ error: 'Засах бичлэг олдсонгүй.' });
  }

  const { title, description, youtube_url } = req.body;
  if (!title || !title.trim()) {
    if (req.file) removeUploadedFile(req.file.filename);
    return res.status(400).json({ error: 'Бичлэгийн гарчгийг оруулна уу.' });
  }

  let videoType = existing.video_type;
  let youtubeId = existing.youtube_id;
  let youtubeUrl = existing.youtube_url;
  let videoPath = existing.video_path;
  let videoName = existing.video_name;

  if (req.file) {
    removeUploadedFile(existing.video_path);
    videoType = 'upload';
    videoPath = req.file.filename;
    videoName = decodeOriginalName(req.file.originalname);
    youtubeId = '';
    youtubeUrl = '';
  } else if (youtube_url && youtube_url.trim()) {
    const ytId = extractYouTubeId(youtube_url);
    if (!ytId) {
      return res.status(400).json({ error: 'YouTube холбоос буруу байна.' });
    }
    removeUploadedFile(existing.video_path);
    videoType = 'youtube';
    youtubeId = ytId;
    youtubeUrl = cleanHttpUrl(youtube_url);
    videoPath = null;
    videoName = null;
  }

  execute(
    'UPDATE videos SET title = ?, description = ?, video_type = ?, youtube_id = ?, youtube_url = ?, video_path = ?, video_name = ? WHERE id = ?',
    [title.trim(), (description || '').trim(), videoType, youtubeId, youtubeUrl, videoPath, videoName, existing.id]
  );

  res.json({ ok: true });
});

app.delete('/api/admin/videos/:id', requireAdmin, (req, res) => {
  const existing = queryOne('SELECT * FROM videos WHERE id = ?', [req.params.id]);
  if (!existing) {
    return res.status(404).json({ error: 'Бичлэг олдсонгүй.' });
  }
  removeUploadedFile(existing.video_path);
  execute('DELETE FROM videos WHERE id = ?', [existing.id]);
  res.json({ ok: true });
});

app.get('/api/gallery', requireAuth, (req, res) => {
  const rows = queryAll('SELECT * FROM gallery_photos ORDER BY id DESC');
  const albumRow = queryOne("SELECT value FROM site_settings WHERE key = 'google_photos_album_url'");
  const photos = rows.map((r) => ({
    id: r.id,
    title: r.title || '',
    source: r.source,
    src: r.image_path ? '/api/gallery/image/' + r.id : cleanHttpUrl(r.image_url),
    created_at: r.created_at
  }));
  res.json({ photos, album_url: albumRow ? albumRow.value : '' });
});

app.get('/api/gallery/image/:id', requireAuth, (req, res) => {
  const row = queryOne('SELECT * FROM gallery_photos WHERE id = ?', [req.params.id]);
  if (!row || !row.image_path) {
    return res.status(404).json({ error: 'Зураг олдсонгүй.' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(row.image_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Зураг олдсонгүй.' });
  }
  res.sendFile(fullPath);
});

app.post('/api/admin/gallery/upload', requireAdmin, upload.array('photos', 12), (req, res) => {
  const files = req.files || [];
  const title = (req.body.title || '').trim();
  const directUrl = cleanHttpUrl(req.body.image_url);

  if (files.length === 0 && !directUrl) {
    return res.status(400).json({ error: 'Зураг эсвэл зургийн холбоос оруулна уу.' });
  }

  for (const f of files) {
    execute(
      'INSERT INTO gallery_photos (title, image_path, source) VALUES (?, ?, ?)',
      [title || decodeOriginalName(f.originalname), f.filename, 'upload']
    );
  }

  if (directUrl) {
    execute(
      'INSERT INTO gallery_photos (title, image_url, source) VALUES (?, ?, ?)',
      [title || 'Зургийн сан', directUrl, 'url']
    );
  }

  res.status(201).json({ ok: true });
});

app.post('/api/admin/gallery/google-sync', requireAdmin, async (req, res) => {
  const albumUrl = cleanHttpUrl(req.body.album_url);
  if (!albumUrl) {
    return res.status(400).json({ error: 'Google Photos цомгийн зөв холбоос (https://...) оруулна уу.' });
  }

  try {
    const response = await fetch(albumUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) {
      return res.status(400).json({ error: 'Google Photos цомог руу хандаж чадсангүй.' });
    }

    const html = await response.text();
    const pwRegex = new RegExp('https://lh3\\.googleusercontent\\.com/pw/[A-Za-z0-9_-]+', 'g');
    const fallbackRegex = new RegExp('https://lh3\\.googleusercontent\\.com/[A-Za-z0-9_-]{35,}', 'g');

    let matches = html.match(pwRegex) || [];
    if (matches.length === 0) {
      matches = html.match(fallbackRegex) || [];
    }

    const uniqueUrls = Array.from(new Set(matches)).slice(0, 40);
    if (uniqueUrls.length === 0) {
      return res.status(400).json({
        error: 'Энэ линкээс зураг олдсонгүй. Цомог нийтэд нээлттэй (Public Share Link) эсэхийг шалгана уу.'
      });
    }

    execute(
      'INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)',
      ['google_photos_album_url', albumUrl]
    );
    execute("DELETE FROM gallery_photos WHERE source IN ('google_photos', 'sample')");

    uniqueUrls.forEach((baseUrl, index) => {
      execute(
        'INSERT INTO gallery_photos (title, image_url, source) VALUES (?, ?, ?)',
        ['Google Photos #' + (index + 1), baseUrl + '=w1000-h750-no', 'google_photos']
      );
    });

    res.json({ ok: true, count: uniqueUrls.length });
  } catch (err) {
    res.status(400).json({ error: 'Холболтын алдаа гарлаа: ' + err.message });
  }
});

app.delete('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const row = queryOne('SELECT * FROM gallery_photos WHERE id = ?', [req.params.id]);
  if (!row) {
    return res.status(404).json({ error: 'Зураг олдсонгүй.' });
  }
  removeUploadedFile(row.image_path);
  execute('DELETE FROM gallery_photos WHERE id = ?', [row.id]);
  res.json({ ok: true });
});

app.get('/api/teachers', requireAuth, (req, res) => {
  const rows = queryAll(
    [
      'SELECT id, full_name, role, school, degree, email, phone',
      'FROM users',
      'WHERE is_active = 1',
      'ORDER BY role ASC, full_name ASC'
    ].join(' ')
  );
  res.json({ teachers: rows });
});

app.get('/api/forum/posts', requireAuth, (req, res) => {
  const posts = queryAll('SELECT * FROM forum_posts ORDER BY id DESC');
  const comments = queryAll('SELECT * FROM forum_comments ORDER BY id ASC');
  const likes = queryAll('SELECT post_id FROM forum_likes WHERE user_id = ?', [req.user.id]);
  const likedSet = new Set(likes.map((l) => l.post_id));

  const commentsByPost = {};
  comments.forEach((c) => {
    if (!commentsByPost[c.post_id]) commentsByPost[c.post_id] = [];
    commentsByPost[c.post_id].push(c);
  });

  const enriched = posts.map((p) => ({
    ...p,
    liked_by_me: likedSet.has(p.id),
    comments: commentsByPost[p.id] || []
  }));

  const contributorMap = {};
  posts.forEach((p) => {
    contributorMap[p.author_name] = (contributorMap[p.author_name] || 0) + 1;
  });
  comments.forEach((c) => {
    contributorMap[c.author_name] = (contributorMap[c.author_name] || 0) + 1;
  });

  const topContributors = Object.entries(contributorMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  res.json({ posts: enriched, top_contributors: topContributors });
});

app.post('/api/forum/posts', requireAuth, (req, res) => {
  const { category, title, content } = req.body;
  if (!title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({ error: 'Гарчиг болон агуулгаа оруулна уу.' });
  }

  const authorDisplay = req.user.school
    ? req.user.full_name + ' (' + req.user.school + ')'
    : req.user.full_name;

  const newId = execute(
    'INSERT INTO forum_posts (author_id, author_name, category, title, content, likes) VALUES (?, ?, ?, ?, ?, 0)',
    [req.user.id, authorDisplay, (category || 'Асуулт Хариулт').trim(), title.trim(), content.trim()]
  );

  res.status(201).json({ ok: true, id: newId });
});

app.post('/api/forum/posts/:id/like', requireAuth, (req, res) => {
  const post = queryOne('SELECT id, likes FROM forum_posts WHERE id = ?', [req.params.id]);
  if (!post) {
    return res.status(404).json({ error: 'Хэлэлцүүлэг олдсонгүй.' });
  }

  const existingLike = queryOne(
    'SELECT post_id FROM forum_likes WHERE post_id = ? AND user_id = ?',
    [post.id, req.user.id]
  );

  if (existingLike) {
    execute('DELETE FROM forum_likes WHERE post_id = ? AND user_id = ?', [post.id, req.user.id]);
    execute('UPDATE forum_posts SET likes = MAX(0, likes - 1) WHERE id = ?', [post.id]);
    return res.json({ ok: true, liked: false });
  } else {
    execute('INSERT INTO forum_likes (post_id, user_id) VALUES (?, ?)', [post.id, req.user.id]);
    execute('UPDATE forum_posts SET likes = likes + 1 WHERE id = ?', [post.id]);
    return res.json({ ok: true, liked: true });
  }
});

app.post('/api/forum/posts/:id/comments', requireAuth, (req, res) => {
  const post = queryOne('SELECT id FROM forum_posts WHERE id = ?', [req.params.id]);
  if (!post) {
    return res.status(404).json({ error: 'Хэлэлцүүлэг олдсонгүй.' });
  }
  const { content } = req.body;
  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Сэтгэгдлээ бичнэ үү.' });
  }
  execute(
    'INSERT INTO forum_comments (post_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
    [post.id, req.user.id, req.user.full_name, content.trim()]
  );
  res.status(201).json({ ok: true });
});

app.delete('/api/forum/posts/:id', requireAuth, (req, res) => {
  const post = queryOne('SELECT * FROM forum_posts WHERE id = ?', [req.params.id]);
  if (!post) {
    return res.status(404).json({ error: 'Хэлэлцүүлэг олдсонгүй.' });
  }
  if (req.user.role !== 'admin' && Number(post.author_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Устгах эрхгүй байна.' });
  }
  execute('DELETE FROM forum_comments WHERE post_id = ?', [post.id]);
  execute('DELETE FROM forum_likes WHERE post_id = ?', [post.id]);
  execute('DELETE FROM forum_posts WHERE id = ?', [post.id]);
  res.json({ ok: true });
});

app.delete('/api/forum/comments/:id', requireAuth, (req, res) => {
  const comment = queryOne('SELECT * FROM forum_comments WHERE id = ?', [req.params.id]);
  if (!comment) {
    return res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
  }
  if (req.user.role !== 'admin' && Number(comment.author_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Устгах эрхгүй байна.' });
  }
  execute('DELETE FROM forum_comments WHERE id = ?', [comment.id]);
  res.json({ ok: true });
});

app.post('/api/admin/posts', requireAdmin, uploadPostMedia, (req, res) => {
  const uploadedFile = req.files?.file?.[0] || null;
  const uploadedCover = req.files?.cover_image?.[0] || null;
  const { title, category_slug, summary, content, external_url, image_url, visibility } = req.body;

  if (!title || !title.trim() || !content || !content.trim()) {
    if (uploadedFile) removeUploadedFile(uploadedFile.filename);
    if (uploadedCover) removeUploadedFile(uploadedCover.filename);
    return res.status(400).json({ error: 'Гарчиг болон агуулгыг заавал оруулна уу.' });
  }

  if (!POST_CATEGORY_SLUGS.has(category_slug)) {
    if (uploadedFile) removeUploadedFile(uploadedFile.filename);
    if (uploadedCover) removeUploadedFile(uploadedCover.filename);
    return res.status(400).json({ error: 'Буруу цэс сонгогдсон байна.' });
  }

  const vis = visibility === 'teachers_only' ? 'teachers_only' : 'public';
  const filePath = uploadedFile ? uploadedFile.filename : null;
  const fileName = uploadedFile ? decodeOriginalName(uploadedFile.originalname) : null;
  const imagePath = uploadedCover ? uploadedCover.filename : null;
  const cleanImageUrl = cleanHttpUrl(image_url);

  const newId = execute(
    'INSERT INTO posts (title, category_slug, summary, content, image_path, image_url, file_path, file_name, external_url, visibility, author_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      title.trim(),
      category_slug,
      (summary || '').trim(),
      content.trim(),
      imagePath,
      cleanImageUrl,
      filePath,
      fileName,
      cleanHttpUrl(external_url),
      vis,
      req.user.id
    ]
  );

  res.status(201).json({ ok: true, id: newId });
});

app.put('/api/admin/posts/:id', requireAdmin, uploadPostMedia, (req, res) => {
  const uploadedFile = req.files?.file?.[0] || null;
  const uploadedCover = req.files?.cover_image?.[0] || null;

  const existing = queryOne('SELECT * FROM posts WHERE id = ?', [req.params.id]);
  if (!existing) {
    if (uploadedFile) removeUploadedFile(uploadedFile.filename);
    if (uploadedCover) removeUploadedFile(uploadedCover.filename);
    return res.status(404).json({ error: 'Засах мэдээлэл олдсонгүй.' });
  }

  const {
    title,
    category_slug,
    summary,
    content,
    external_url,
    image_url,
    visibility,
    remove_file,
    remove_cover
  } = req.body;

  if (!title || !title.trim() || !content || !content.trim()) {
    if (uploadedFile) removeUploadedFile(uploadedFile.filename);
    if (uploadedCover) removeUploadedFile(uploadedCover.filename);
    return res.status(400).json({ error: 'Гарчиг болон агуулгыг оруулна уу.' });
  }

  if (!POST_CATEGORY_SLUGS.has(category_slug)) {
    if (uploadedFile) removeUploadedFile(uploadedFile.filename);
    if (uploadedCover) removeUploadedFile(uploadedCover.filename);
    return res.status(400).json({ error: 'Буруу цэс сонгогдсон байна.' });
  }

  let filePath = existing.file_path;
  let fileName = existing.file_name;
  if (uploadedFile) {
    removeUploadedFile(existing.file_path);
    filePath = uploadedFile.filename;
    fileName = decodeOriginalName(uploadedFile.originalname);
  } else if (remove_file === 'true') {
    removeUploadedFile(existing.file_path);
    filePath = null;
    fileName = null;
  }

  let imagePath = existing.image_path;
  if (uploadedCover) {
    removeUploadedFile(existing.image_path);
    imagePath = uploadedCover.filename;
  } else if (remove_cover === 'true') {
    removeUploadedFile(existing.image_path);
    imagePath = null;
  }

  const vis = visibility === 'teachers_only' ? 'teachers_only' : 'public';

  execute(
    [
      'UPDATE posts SET title = ?, category_slug = ?, summary = ?, content = ?,',
      'image_path = ?, image_url = ?,',
      'file_path = ?, file_name = ?, external_url = ?, visibility = ?,',
      'updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ].join(' '),
    [
      title.trim(),
      category_slug,
      (summary || '').trim(),
      content.trim(),
      imagePath,
      cleanHttpUrl(image_url),
      filePath,
      fileName,
      cleanHttpUrl(external_url),
      vis,
      existing.id
    ]
  );

  res.json({ ok: true });
});

app.delete('/api/admin/posts/:id', requireAdmin, (req, res) => {
  const existing = queryOne('SELECT * FROM posts WHERE id = ?', [req.params.id]);
  if (!existing) {
    return res.status(404).json({ error: 'Мэдээлэл олдсонгүй.' });
  }
  removeUploadedFile(existing.file_path);
  removeUploadedFile(existing.image_path);
  execute('DELETE FROM posts WHERE id = ?', [existing.id]);
  res.json({ ok: true });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const users = queryAll(
    'SELECT id, full_name, username, role, school, degree, email, phone, is_active, created_at FROM users ORDER BY created_at DESC, id DESC'
  );
  res.json({ users });
});

app.post('/api/admin/users', requireAdmin, (req, res) => {
  const { full_name, username, password, role, school, degree, email, phone } = req.body;
  if (!full_name || !username || !password) {
    return res.status(400).json({ error: 'Овог нэр, нэвтрэх нэр, нууц үгийг заавал оруулна уу.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Нууц үг дор хаяж 6 тэмдэгттэй байх ёстой.' });
  }

  const cleanUsername = username.trim().toLowerCase();
  const exists = queryOne('SELECT id FROM users WHERE username = ?', [cleanUsername]);
  if (exists) {
    return res.status(400).json({ error: 'Энэ нэвтрэх нэр бүртгэлтэй байна.' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const validRole = role === 'admin' ? 'admin' : 'teacher';

  const newId = execute(
    'INSERT INTO users (full_name, username, password_hash, role, school, degree, email, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
    [
      full_name.trim(),
      cleanUsername,
      hash,
      validRole,
      (school || '').trim(),
      (degree || '').trim(),
      (email || '').trim(),
      (phone || '').trim()
    ]
  );

  res.status(201).json({ ok: true, id: newId });
});

app.put('/api/admin/users/:id', requireAdmin, (req, res) => {
  const target = queryOne('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!target) {
    return res.status(404).json({ error: 'Хэрэглэгч олдсонгүй.' });
  }

  const { full_name, role, school, degree, email, phone, is_active, new_password } = req.body;

  if (Number(req.params.id) === req.user.id && is_active === 0) {
    return res.status(400).json({ error: 'Өөрийн админ эрхийг хаах боломжгүй.' });
  }

  const validRole = role === 'admin' ? 'admin' : 'teacher';
  const activeFlag = is_active === 0 || is_active === false ? 0 : 1;

  if (new_password && new_password.trim().length > 0) {
    if (new_password.trim().length < 6) {
      return res.status(400).json({ error: 'Шинэ нууц үг дор хаяж 6 тэмдэгттэй байна.' });
    }
    const newHash = bcrypt.hashSync(new_password.trim(), 10);
    execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, target.id]);
  }

  execute(
    'UPDATE users SET full_name = ?, role = ?, school = ?, degree = ?, email = ?, phone = ?, is_active = ? WHERE id = ?',
    [
      (full_name || target.full_name).trim(),
      validRole,
      (school ?? target.school).trim(),
      (degree ?? target.degree).trim(),
      (email ?? target.email).trim(),
      (phone ?? target.phone).trim(),
      activeFlag,
      target.id
    ]
  );

  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'Өөрийн бүртгэлийг устгах боломжгүй.' });
  }
  const target = queryOne('SELECT id FROM users WHERE id = ?', [req.params.id]);
  if (!target) {
    return res.status(404).json({ error: 'Хэрэглэгч олдсонгүй.' });
  }
  execute('DELETE FROM users WHERE id = ?', [target.id]);
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ error: err.message || 'Алдаа гарлаа.' });
  }
  next();
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log('Сервер аслаа: http://localhost:' + PORT);
      console.log('Админ нэвтрэлт -> Нэвтрэх нэр: admin | Нууц үг: Admin123!');
    });
  })
  .catch((err) => {
    console.error('Алдаа:', err);
    process.exit(1);
  });