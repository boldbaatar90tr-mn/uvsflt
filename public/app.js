const state = {
  user: null,
  categories: [],
  activeCategory: 'home',
  searchQuery: '',
  posts: [],
  allPostsCache: [],
  teachers: [],
  videos: [],
  activeVideoId: null,
  galleryPhotos: [],
  galleryAlbumUrl: '',
  forumPosts: [],
  topContributors: [],
  bookmarks: JSON.parse(localStorage.getItem('elt_bookmarks') || '[]'),
  adminTab: 'posts',
  editingPostId: null,
  editingVideoId: null,
  editingUserId: null,
  quizAnswers: {}
};

let pdfRenderToken = 0;
let cachedPdfBuffer = { postId: null, data: null };

const MENU_GROUPS = [
  { type: 'item', slug: 'home' },
  { type: 'item', slug: 'argazui' },
  { type: 'item', slug: 'olimpiad' },
  {
    type: 'dropdown',
    id: 'exam-eval',
    label: 'ЭШ, үнэлгээ',
    icon: 'fa-file-signature',
    children: ['elselt', 'guitsetgel', 'khondlongiin', 'ulsyn-shalgalt', 'angi-devshih']
  },
  { type: 'item', slug: 'zovlomj' },
  { type: 'item', slug: 'surgalt' },
  { type: 'item', slug: 'huuli-erhzui' },
  {
    type: 'dropdown',
    id: 'curriculum',
    label: 'Сургалтын хөтөлбөрийн хэрэгжилт',
    icon: 'fa-diagram-project',
    children: ['hutulbur-heregjilt', 'pearson']
  },
  { type: 'item', slug: 'medee' },
  { type: 'special', slug: 'video-san', name: 'Видео сан', icon: 'fa-circle-play' },
  { type: 'special', slug: 'zurgiin-san', name: 'Зургийн сан', icon: 'fa-images' },
  { type: 'special', slug: 'forum', name: 'Форум', icon: 'fa-comments' },
  { type: 'item', slug: 'bagsh-nar' }
];

const CATEGORY_ICONS = {
  home: 'fa-house',
  argazui: 'fa-compass-drafting',
  olimpiad: 'fa-trophy',
  elselt: 'fa-file-signature',
  guitsetgel: 'fa-chart-simple',
  khondlongiin: 'fa-magnifying-glass-chart',
  'ulsyn-shalgalt': 'fa-award',
  'angi-devshih': 'fa-stairs',
  zovlomj: 'fa-lightbulb',
  surgalt: 'fa-chalkboard-user',
  'huuli-erhzui': 'fa-scale-balanced',
  'hutulbur-heregjilt': 'fa-diagram-project',
  pearson: 'fa-book-open-reader',
  medee: 'fa-newspaper',
  'video-san': 'fa-circle-play',
  'zurgiin-san': 'fa-images',
  forum: 'fa-comments',
  'bagsh-nar': 'fa-users'
};

const quizQuestions = [
  {
    id: 1,
    question: '1. By the time the students arrive tomorrow morning, the teacher ________ the test papers.',
    options: ['A) will prepare', 'B) will have prepared', 'C) prepared', 'D) has prepared'],
    correct: 1,
    explanation: 'Ирээдүйд болох тодорхой цаг хугацаанаас өмнө амжиж дуусах үйлийг Future Perfect Tense (will have + V3) ашиглан илэрхийлнэ.'
  },
  {
    id: 2,
    question: '2. If I ________ more time last weekend, I would have attended the ELT workshop.',
    options: ['A) had had', 'B) have', 'C) had', 'D) would have'],
    correct: 0,
    explanation: 'Өнгөрсөн хугацаанд болоогүй зүйлийг харамсан ярихад 3-р нөхцөлт өгүүлбэр (If + Past Perfect, would have + V3) хэрэглэгдэнэ.'
  },
  {
    id: 3,
    question: "3. Identify the correct passive form: 'The committee is reviewing the new English curriculum.'",
    options: [
      'A) The new English curriculum was reviewed by the committee.',
      'B) The new English curriculum is being reviewed by the committee.',
      'C) The new English curriculum has been reviewed by the committee.',
      'D) The new English curriculum is reviewed by the committee.'
    ],
    correct: 1,
    explanation: "Present Continuous Tense-ийн идэвхгүй хэлбэр нь 'am/is/are + being + V3' бүтэцтэй байна."
  },
  {
    id: 4,
    question: "4. Choose the word closest in meaning to 'METICULOUS': 'She was meticulous in preparing her lesson plans.'",
    options: ['A) Careless', 'B) Extremely careful & precise', 'C) Rapid', 'D) Hesitant'],
    correct: 1,
    explanation: "'Meticulous' гэдэг нь маш нямбай, нарийн чанд, нягт хичээнгүй гэсэн утгатай."
  },
  {
    id: 5,
    question: "5. 'Hardly ________ entered the classroom when the lesson started.'",
    options: ['A) had the teacher', 'B) the teacher had', 'C) did the teacher', 'D) has the teacher'],
    correct: 0,
    explanation: "'Hardly / Scarcely' үгсээр өгүүлбэр эхлэхэд бүтэц тонгорох (Inversion) ба Past Perfect (had + subject + V3) хэлбэрийг шаарддаг."
  }
];

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function safeMediaUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (
    trimmed.startsWith('/api/images/') ||
    trimmed.startsWith('/api/gallery/image/') ||
    trimmed.startsWith('/api/videos/stream/')
  ) {
    return trimmed;
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('mn-MN');
}

function getCategoryObj(slug) {
  return state.categories.find((c) => c.slug === slug) || null;
}

function getCategoryName(slug) {
  const found = getCategoryObj(slug);
  return found ? found.name : slug;
}

function getSpecialCount(slug) {
  if (slug === 'video-san') return state.videos.length;
  if (slug === 'zurgiin-san') return state.galleryPhotos.length;
  if (slug === 'forum') return state.forumPosts.length;
  return 0;
}

function showAuthGate() {
  document.getElementById('portal-shell').classList.add('hidden');
  document.getElementById('auth-gate').classList.remove('hidden');
  const errBox = document.getElementById('gate-login-error');
  if (errBox) errBox.innerHTML = '';
  const pwInput = document.getElementById('gate-password');
  if (pwInput) pwInput.value = '';
}

function showPortalShell() {
  document.getElementById('auth-gate').classList.add('hidden');
  document.getElementById('portal-shell').classList.remove('hidden');
}

async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/auth/login' && url !== '/api/auth/me') {
    state.user = null;
    closeModal();
    showAuthGate();
    throw new Error(data.error || 'Та эхлээд системд нэвтэрнэ үү.');
  }
  if (!res.ok) throw new Error(data.error || 'Алдаа гарлаа.');
  return data;
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 dark:border-slate-300 pointer-events-auto flex items-center gap-2 transform transition-all duration-300 translate-y-2 opacity-0';
  toast.innerHTML = `<i class="fa-solid fa-circle-check text-brand-500"></i> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.classList.remove('translate-y-2', 'opacity-0'), 10);
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function syncThemeIcons(isDark) {
  const cls = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon';
  const mainIcon = document.getElementById('theme-toggle-icon');
  const gateIcon = document.getElementById('gate-theme-icon');
  if (mainIcon) mainIcon.className = cls;
  if (gateIcon) gateIcon.className = cls;
}

function initDarkMode() {
  const isDark =
    localStorage.getItem('elt_dark_mode') === 'true' ||
    (!('elt_dark_mode' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
  syncThemeIcons(isDark);
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('elt_dark_mode', isDark);
  syncThemeIcons(isDark);
  showToast(isDark ? 'Харанхуй горим идэвхжлээ' : 'Гэрэлтэй горим идэвхжлээ');
}

async function init() {
  initDarkMode();
  document.getElementById('today-date').textContent = new Date().toLocaleDateString('mn-MN');

  try {
    const me = await api('/api/auth/me');
    state.user = me.user;
  } catch {
    state.user = null;
  }

  if (!state.user) {
    showAuthGate();
    return;
  }

  showPortalShell();
  await refreshAllData();
  renderQuizQuestions();
  updateBookmarkBadge();
  await selectCategory('home');
}

async function refreshAllData() {
  try {
    const me = await api('/api/auth/me');
    state.user = me.user;
  } catch {
    state.user = null;
  }

  if (!state.user) {
    showAuthGate();
    return;
  }

  const [catData, allPostsData, videoData, galleryData, forumData] = await Promise.all([
    api('/api/categories'),
    api('/api/posts'),
    api('/api/videos').catch(() => ({ videos: [] })),
    api('/api/gallery').catch(() => ({ photos: [], album_url: '' })),
    api('/api/forum/posts').catch(() => ({ posts: [], top_contributors: [] }))
  ]);

  state.categories = catData.categories.map((c) =>
    c.slug === 'pearson' ? { ...c, name: 'Пийрсон хөтөлбөрийн хэрэгжилт' } : c
  );
  state.allPostsCache = allPostsData.posts;
  state.videos = videoData.videos || [];
  if (
    state.videos.length > 0 &&
    (!state.activeVideoId || !state.videos.some((v) => Number(v.id) === Number(state.activeVideoId)))
  ) {
    state.activeVideoId = state.videos[0].id;
  }
  state.galleryPhotos = galleryData.photos || [];
  state.galleryAlbumUrl = galleryData.album_url || '';
  state.forumPosts = forumData.posts || [];
  state.topContributors = forumData.top_contributors || [];

  const teacherCount = state.categories.find((c) => c.slug === 'bagsh-nar')?.count || 0;
  document.getElementById('top-teacher-count').textContent = teacherCount;
  if (state.allPostsCache.length > 0) {
    document.getElementById('ticker-text').textContent = state.allPostsCache[0].title;
  }

  renderAuthHeader();
  renderCategoryBars();
}

function renderAuthHeader() {
  const box = document.getElementById('auth-actions');
  if (!state.user) {
    box.innerHTML = '';
    return;
  }

  const isAdmin = state.user.role === 'admin';
  box.innerHTML = `
    <div class="hidden md:flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl text-xs">
      <span class="font-bold text-slate-800 dark:text-white">${escapeHtml(state.user.full_name)}</span>
      <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isAdmin ? 'bg-amber-400/20 text-amber-600 dark:text-amber-300' : 'bg-brand-500/20 text-brand-700 dark:text-brand-300'}">
        ${isAdmin ? 'Админ' : 'Багш'}
      </span>
    </div>
    ${
      isAdmin
        ? `<button id="open-admin-btn" class="bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold px-3.5 py-2.5 rounded-xl shadow transition-all flex items-center gap-1.5">
            <i class="fa-solid fa-sliders"></i> Админ самбар
           </button>`
        : ''
    }
    <button id="change-pass-btn" class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200" title="Нууц үг солих">
      <i class="fa-solid fa-key text-xs"></i>
    </button>
    <button id="logout-btn" class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400" title="Гарах">
      <i class="fa-solid fa-right-from-bracket text-xs"></i>
    </button>
  `;

  if (isAdmin) {
    document.getElementById('open-admin-btn').onclick = () => openAdminPanel('posts');
  }
  document.getElementById('change-pass-btn').onclick = openChangePasswordModal;
  document.getElementById('logout-btn').onclick = logout;
}

function renderCategoryBars() {
  const bar = document.getElementById('all-categories-bar');
  const mobileList = document.getElementById('mobile-category-list');

  bar.className = 'flex flex-wrap items-center gap-1.5 relative z-30';
  mobileList.className = 'flex flex-col gap-1.5 max-h-80 overflow-y-auto';

  bar.innerHTML = MENU_GROUPS.map((group) => {
    if (group.type === 'item' || group.type === 'special') {
      const cat = group.type === 'special'
        ? { slug: group.slug, name: group.name, count: getSpecialCount(group.slug) }
        : getCategoryObj(group.slug);
      if (!cat) return '';
      const active = state.activeCategory === cat.slug;
      const icon = CATEGORY_ICONS[cat.slug] || group.icon || 'fa-folder';
      return `
        <button data-slug="${escapeHtml(cat.slug)}"
          class="cat-pill text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
            active
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }">
          <i class="fa-solid ${icon} text-[11px]"></i>
          <span>${escapeHtml(cat.name)}</span>
          <span class="text-[10px] px-1.5 rounded-full ${
            active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
          }">${cat.count}</span>
        </button>
      `;
    }

    const childCats = group.children.map((s) => getCategoryObj(s)).filter(Boolean);
    const totalCount = childCats.reduce((sum, c) => sum + (c.count || 0), 0);
    const isGroupActive = group.children.includes(state.activeCategory);

    return `
      <div class="relative nav-dd-wrap" data-dd="${escapeHtml(group.id)}">
        <button type="button"
          class="nav-dd-btn text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
            isGroupActive
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }">
          <i class="fa-solid ${group.icon} text-[11px]"></i>
          <span>${escapeHtml(group.label)}</span>
          <span class="text-[10px] px-1.5 rounded-full ${
            isGroupActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
          }">${totalCount}</span>
          <i class="fa-solid fa-chevron-down text-[10px] opacity-75"></i>
        </button>

        <div class="nav-dd-panel hidden absolute left-0 top-full pt-1.5 z-50 min-w-[265px]">
          <div class="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-700/60">
            ${childCats
              .map((c) => {
                const subActive = state.activeCategory === c.slug;
                const subIcon = CATEGORY_ICONS[c.slug] || 'fa-folder';
                return `
                  <button type="button" data-slug="${escapeHtml(c.slug)}"
                    class="nav-dd-item w-full text-left px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-3 transition-colors ${
                      subActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-brand-700 dark:text-brand-300 font-bold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 hover:text-brand-600'
                    }">
                    <span class="flex items-center gap-2">
                      <i class="fa-solid ${subIcon} text-[11px] text-brand-500"></i>
                      <span>${escapeHtml(c.name)}</span>
                    </span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">${c.count}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;
  }).join('');

  mobileList.innerHTML = MENU_GROUPS.map((group) => {
    if (group.type === 'item' || group.type === 'special') {
      const cat = group.type === 'special'
        ? { slug: group.slug, name: group.name, count: getSpecialCount(group.slug) }
        : getCategoryObj(group.slug);
      if (!cat) return '';
      const active = state.activeCategory === cat.slug;
      return `
        <button data-slug="${escapeHtml(cat.slug)}"
          class="mobile-cat-pill text-left text-xs font-semibold px-3 py-2 rounded-xl flex items-center justify-between ${
            active ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
          }">
          <span>${escapeHtml(cat.name)}</span>
          <span class="text-[10px] opacity-80">${cat.count}</span>
        </button>
      `;
    }

    const childCats = group.children.map((s) => getCategoryObj(s)).filter(Boolean);
    return `
      <div class="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2 space-y-1 border border-slate-200 dark:border-slate-700/60">
        <div class="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-2 py-1 uppercase tracking-wide">
          ${escapeHtml(group.label)}
        </div>
        ${childCats
          .map((c) => {
            const active = state.activeCategory === c.slug;
            return `
              <button data-slug="${escapeHtml(c.slug)}"
                class="mobile-cat-pill w-full text-left text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center justify-between ${
                  active ? 'bg-brand-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }">
                <span>• ${escapeHtml(c.name)}</span>
                <span class="text-[10px] opacity-80">${c.count}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }).join('');

  bar.querySelectorAll('.cat-pill').forEach((btn) => {
    btn.onclick = () => {
      state.searchQuery = '';
      document.getElementById('global-search-input').value = '';
      selectCategory(btn.dataset.slug);
    };
  });

  bar.querySelectorAll('.nav-dd-wrap').forEach((wrap) => {
    const btn = wrap.querySelector('.nav-dd-btn');
    const panel = wrap.querySelector('.nav-dd-panel');

    wrap.addEventListener('mouseenter', () => {
      bar.querySelectorAll('.nav-dd-panel').forEach((p) => {
        if (p !== panel) p.classList.add('hidden');
      });
      panel.classList.remove('hidden');
    });

    wrap.addEventListener('mouseleave', () => {
      panel.classList.add('hidden');
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasHidden = panel.classList.contains('hidden');
      bar.querySelectorAll('.nav-dd-panel').forEach((p) => p.classList.add('hidden'));
      if (wasHidden) panel.classList.remove('hidden');
    });

    wrap.querySelectorAll('.nav-dd-item').forEach((item) => {
      item.addEventListener('click', () => {
        panel.classList.add('hidden');
        state.searchQuery = '';
        document.getElementById('global-search-input').value = '';
        selectCategory(item.dataset.slug);
      });
    });
  });

  mobileList.querySelectorAll('.mobile-cat-pill').forEach((btn) => {
    btn.onclick = () => {
      state.searchQuery = '';
      document.getElementById('mobile-menu').classList.add('hidden');
      selectCategory(btn.dataset.slug);
    };
  });
}

async function selectCategory(slug) {
  if (!state.user) {
    showAuthGate();
    return;
  }

  state.activeCategory = slug;
  renderCategoryBars();

  const heroSection = document.getElementById('hero-section');
  const contentSection = document.getElementById('content-section');
  const videoSection = document.getElementById('video-section');
  const toolsSection = document.getElementById('tools-section');
  const gallerySection = document.getElementById('gallery-section');
  const forumSection = document.getElementById('forum-section');

  const isHome = slug === 'home' && !state.searchQuery;
  const isVideoPage = slug === 'video-san' && !state.searchQuery;
  const isGalleryPage = slug === 'zurgiin-san' && !state.searchQuery;
  const isForumPage = slug === 'forum' && !state.searchQuery;

  heroSection.classList.toggle('hidden', !isHome);
  toolsSection.classList.toggle('hidden', !isHome);
  contentSection.classList.toggle('hidden', isVideoPage || isGalleryPage || isForumPage);
  videoSection.classList.toggle('hidden', !(isHome || isVideoPage));
  gallerySection.classList.toggle('hidden', !(isHome || isGalleryPage));
  forumSection.classList.toggle('hidden', !(isHome || isForumPage));

  if (isHome) {
    renderHeroSection();
    await Promise.all([loadVideos(), loadGallery(), loadForum()]);
  } else if (isVideoPage) {
    await loadVideos();
    return;
  } else if (isGalleryPage) {
    await loadGallery();
    return;
  } else if (isForumPage) {
    await loadForum();
    return;
  }

  if (slug === 'bagsh-nar') {
    const data = await api('/api/teachers');
    state.teachers = data.teachers;
    renderTeachersSection();
  } else {
    const params = new URLSearchParams();
    if (slug !== 'home') params.set('category', slug);
    if (state.searchQuery) params.set('q', state.searchQuery);
    const data = await api(`/api/posts?${params.toString()}`);
    state.posts = data.posts;
    renderPostsSection();
  }
}

function renderHeroSection() {
  const spotlight = document.getElementById('hero-spotlight-card');
  const statsGrid = document.getElementById('hero-stats-grid');
  const featured = state.allPostsCache[0];

  if (featured) {
    const initials = (featured.author_name || 'АД').trim().slice(0, 2).toUpperCase();
    const isBookmarked = state.bookmarks.includes(`post-${featured.id}`);
    spotlight.innerHTML = `
      <div class="absolute -right-10 -bottom-10 w-80 h-80 bg-brand-500/20 rounded-full blur-3xl pointer-events-none"></div>
      <div class="absolute right-1/3 -top-10 w-60 h-60 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none"></div>
      <div>
        <div class="flex flex-wrap items-center gap-2 mb-4">
          <span class="bg-brand-500/20 border border-brand-400/40 text-brand-300 text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wider">
            <i class="fa-solid fa-star mr-1"></i> Онцлох мэдээлэл • ${escapeHtml(getCategoryName(featured.category_slug))}
          </span>
          <span class="text-xs text-slate-300 flex items-center gap-1 ml-auto">
            <i class="fa-regular fa-eye"></i> ${featured.views} үзсэн
          </span>
        </div>
        <h1 class="text-2xl sm:text-4xl font-extrabold text-white leading-tight mb-4 tracking-tight">
          ${escapeHtml(featured.title)}
        </h1>
        <p class="text-slate-300 text-sm sm:text-base mb-6 line-clamp-3 leading-relaxed">
          ${escapeHtml(featured.summary || 'Дэлгэрэнгүй мэдээлэл болон хавсралт файлыг нээж үзнэ үү.')}
        </p>
      </div>
      <div class="pt-6 border-t border-slate-700/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-slate-700 border border-brand-400 flex items-center justify-center font-bold text-brand-300 text-sm">
            ${escapeHtml(initials)}
          </div>
          <div>
            <h4 class="text-xs sm:text-sm font-semibold text-white">${escapeHtml(featured.author_name)}</h4>
            <p class="text-[11px] text-slate-400">${escapeHtml(featured.author_degree || 'Аргазүйч багш')} • ${formatDate(featured.created_at)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button id="hero-read-btn" data-id="${featured.id}" class="flex-1 sm:flex-initial bg-gradient-to-r from-brand-500 to-emerald-600 hover:from-brand-600 hover:to-emerald-700 text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-brand-500/30 transition-all flex items-center justify-center gap-2">
            Бүгдийг унших <i class="fa-solid fa-arrow-right"></i>
          </button>
          <button id="hero-bm-btn" data-id="${featured.id}" class="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300">
            <i class="${isBookmarked ? 'fa-solid text-brand-400' : 'fa-regular'} fa-bookmark"></i>
          </button>
        </div>
      </div>
    `;
    document.getElementById('hero-read-btn').onclick = () => openPostModal(featured.id);
    document.getElementById('hero-bm-btn').onclick = () => toggleBookmark(featured.id);
  } else {
    spotlight.innerHTML = `
      <div>
        <h1 class="text-2xl sm:text-4xl font-extrabold text-white mb-4">FLT Hub Uvs province — Гадаад хэлний багш нарын сан</h1>
        <p class="text-slate-300 text-sm">Админ самбараар орж анхны мэдээллээ оруулна уу.</p>
      </div>
    `;
  }

  const totalPosts = state.categories.find((c) => c.slug === 'home')?.count || 0;
  const totalTeachers = state.categories.find((c) => c.slug === 'bagsh-nar')?.count || 0;
  const examCount = ['olimpiad', 'elselt', 'ulsyn-shalgalt', 'angi-devshih']
    .reduce((sum, slug) => sum + (state.categories.find((c) => c.slug === slug)?.count || 0), 0);
  const teacherOnlyCount = state.allPostsCache.filter((p) => p.visibility === 'teachers_only').length;

  statsGrid.innerHTML = `
    <div class="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
      <span class="text-xs text-slate-500 dark:text-slate-400 block">Нийт материал</span>
      <span class="text-lg font-bold text-brand-600 dark:text-brand-400">${totalPosts}</span>
    </div>
    <div class="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
      <span class="text-xs text-slate-500 dark:text-slate-400 block">Багш нарын тоо</span>
      <span class="text-lg font-bold text-indigo-600 dark:text-indigo-400">${totalTeachers}</span>
    </div>
    <div class="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
      <span class="text-xs text-slate-500 dark:text-slate-400 block">Шалгалтын сан</span>
      <span class="text-lg font-bold text-amber-500">${examCount}</span>
    </div>
    <div class="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
      <span class="text-xs text-slate-500 dark:text-slate-400 block">Багш нарт зориулсан</span>
      <span class="text-lg font-bold text-rose-500">${teacherOnlyCount}</span>
    </div>
  `;
}

function renderPostsSection() {
  const header = document.getElementById('section-header');
  const body = document.getElementById('section-body');
  const catName = state.searchQuery
    ? `Хайлтын илэрц: "${state.searchQuery}"`
    : state.activeCategory === 'home'
    ? 'Сүүлд нэмэгдсэн мэдээлэл & материалууд'
    : getCategoryName(state.activeCategory);
  const icon = CATEGORY_ICONS[state.activeCategory] || 'fa-folder-open';
  const isAdmin = state.user && state.user.role === 'admin';

  header.innerHTML = `
    <div>
      <h2 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
        <i class="fa-solid ${icon} text-brand-500"></i> ${escapeHtml(catName)}
      </h2>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        Нийт ${state.posts.length} материал олдлоо
      </p>
    </div>
    <div class="flex items-center gap-2">
      ${
        state.searchQuery
          ? `<button id="clear-search-btn" class="text-xs font-semibold px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200">Хайлт цэвэрлэх</button>`
          : ''
      }
      ${
        isAdmin
          ? `<button id="quick-add-post-btn" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all flex items-center gap-1.5">
              <i class="fa-solid fa-plus"></i> Мэдээлэл нэмэх
             </button>`
          : ''
      }
    </div>
  `;

  if (state.searchQuery) {
    document.getElementById('clear-search-btn').onclick = () => {
      state.searchQuery = '';
      document.getElementById('global-search-input').value = '';
      selectCategory(state.activeCategory);
    };
  }
  if (isAdmin) {
    document.getElementById('quick-add-post-btn').onclick = () => {
      state.editingPostId = null;
      openAdminPanel('posts');
    };
  }

  if (state.posts.length === 0) {
    body.innerHTML = `
      <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-200 dark:border-slate-700/60">
        <i class="fa-regular fa-folder-open text-4xl text-slate-300 dark:text-slate-600 mb-3"></i>
        <p class="text-sm text-slate-500 dark:text-slate-400">Энэ булан дээр одоогоор мэдээлэл ороогүй байна.</p>
      </div>
    `;
    return;
  }

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${state.posts
        .map((post) => {
          const isRestricted = post.visibility === 'teachers_only';
          const isBookmarked = state.bookmarks.includes(`post-${post.id}`);
          const coverUrl = safeMediaUrl(post.image_src);
          const catIcon = CATEGORY_ICONS[post.category_slug] || 'fa-newspaper';

          const coverMarkup = coverUrl
            ? `<img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(post.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />`
            : `<div class="w-full h-full bg-gradient-to-br from-brand-600 via-emerald-600 to-indigo-700 flex items-center justify-center text-white/30">
                <i class="fa-solid ${catIcon} text-6xl group-hover:scale-110 transition-transform duration-500"></i>
               </div>`;

          return `
            <article class="bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div class="relative h-48 overflow-hidden cursor-pointer open-post-trigger" data-id="${post.id}">
                  ${coverMarkup}
                  <span class="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                    ${escapeHtml(getCategoryName(post.category_slug))}
                  </span>
                  <button type="button" class="bm-post-btn absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-900/60 backdrop-blur-md text-white hover:bg-slate-900 flex items-center justify-center transition-colors" data-id="${post.id}" title="Хадгалах">
                    <i class="${isBookmarked ? 'fa-solid text-brand-400' : 'fa-regular'} fa-bookmark"></i>
                  </button>
                  ${
                    isRestricted
                      ? `<span class="absolute bottom-3 left-3 bg-amber-400/95 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-md shadow">
                          <i class="fa-solid fa-lock mr-1"></i>Багш нарт
                         </span>`
                      : ''
                  }
                </div>

                <div class="p-5 space-y-2">
                  <div class="flex items-center gap-2 text-[11px] text-slate-400 flex-wrap">
                    <span><i class="fa-regular fa-calendar mr-1"></i>${formatDate(post.created_at)}</span>
                    <span>•</span>
                    <span><i class="fa-regular fa-eye mr-1"></i>${post.views}</span>
                    ${
                      post.has_file
                        ? `<span>•</span><span class="text-brand-600 dark:text-brand-400 font-semibold"><i class="fa-solid fa-paperclip mr-1"></i>Файлтай</span>`
                        : ''
                    }
                  </div>

                  <h3 class="open-post-trigger text-base font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors cursor-pointer line-clamp-2" data-id="${post.id}">
                    ${escapeHtml(post.title)}
                  </h3>

                  <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    ${escapeHtml(post.summary || 'Дэлгэрэнгүй агуулгыг нээж уншина уу...')}
                  </p>
                </div>
              </div>

              <div class="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
                <span class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                  ${escapeHtml(post.author_name)}
                </span>
                <button class="open-post-trigger text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1" data-id="${post.id}">
                  Унших <i class="fa-solid fa-chevron-right text-[10px]"></i>
                </button>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  body.querySelectorAll('.open-post-trigger').forEach((el) => {
    el.onclick = () => openPostModal(el.dataset.id);
  });
  body.querySelectorAll('.bm-post-btn').forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      toggleBookmark(Number(el.dataset.id));
    };
  });
}

// --- ВИДЕО САН ---
async function loadVideos() {
  try {
    const data = await api('/api/videos');
    state.videos = data.videos || [];
    if (
      state.videos.length > 0 &&
      (!state.activeVideoId || !state.videos.some((v) => Number(v.id) === Number(state.activeVideoId)))
    ) {
      state.activeVideoId = state.videos[0].id;
    }
    renderVideoSection();
    renderCategoryBars();
  } catch (err) {
    console.error('Videos load error:', err);
  }
}

function renderVideoSection() {
  const adminAction = document.getElementById('video-admin-action');
  const container = document.getElementById('video-library-container');
  const isAdmin = state.user && state.user.role === 'admin';
  const isDedicated = state.activeCategory === 'video-san';

  adminAction.innerHTML = isAdmin
    ? `<button id="open-video-admin-btn" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all flex items-center gap-1.5">
        <i class="fa-solid fa-plus"></i> Бичлэг / YouTube нэмэх
       </button>`
    : '';

  if (isAdmin) {
    document.getElementById('open-video-admin-btn').onclick = () => {
      state.editingVideoId = null;
      openAdminPanel('videos');
    };
  }

  if (state.videos.length === 0) {
    container.innerHTML = `
      <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-200 dark:border-slate-700/60 text-sm text-slate-500">
        Одоогоор видео санд бичлэг ороогүй байна.
      </div>
    `;
    return;
  }

  const mainVideo =
    state.videos.find((v) => Number(v.id) === Number(state.activeVideoId)) || state.videos[0];
  const sideVideos = state.videos.filter((v) => Number(v.id) !== Number(mainVideo.id));

  const mainPlayerHtml =
    mainVideo.video_type === 'upload'
      ? `<video controls playsinline preload="metadata" class="w-full h-full object-contain bg-black" src="${escapeHtml(safeMediaUrl(mainVideo.stream_url))}"></video>`
      : `<iframe class="w-full h-full" src="${escapeHtml(safeUrl(mainVideo.embed_url))}" title="${escapeHtml(mainVideo.title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;

  const sideListMarkup = (list) =>
    list
      .map((v) => {
        const isCurrent = Number(v.id) === Number(mainVideo.id);
        const thumb =
          v.video_type === 'upload'
            ? `<video preload="metadata" muted class="w-full h-full object-cover" src="${escapeHtml(safeMediaUrl(v.stream_url))}#t=0.5"></video>`
            : `<img src="${escapeHtml(safeMediaUrl(v.thumb_url))}" alt="${escapeHtml(v.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />`;

        return `
          <div class="side-video-card flex gap-3 p-3 rounded-2xl bg-white dark:bg-slate-800 border ${
            isCurrent
              ? 'border-brand-500 ring-2 ring-brand-500/20'
              : 'border-slate-200 dark:border-slate-700/60 hover:border-brand-500 dark:hover:border-brand-400'
          } shadow-sm hover:shadow-md cursor-pointer transition-all group" data-id="${v.id}">
            <div class="relative w-32 sm:w-36 h-20 rounded-xl overflow-hidden bg-slate-900 flex-shrink-0">
              ${thumb}
              <div class="absolute inset-0 bg-slate-950/30 flex items-center justify-center group-hover:bg-slate-950/10 transition-colors">
                <span class="w-8 h-8 rounded-full bg-white/90 text-brand-600 flex items-center justify-center shadow">
                  <i class="fa-solid fa-play text-xs ml-0.5"></i>
                </span>
              </div>
            </div>
            <div class="min-w-0 flex-1 flex flex-col justify-between">
              <div>
                <h4 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 line-clamp-2 leading-snug">
                  ${escapeHtml(v.title)}
                </h4>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                  ${escapeHtml(v.description || 'Тоглуулах бол дарна уу...')}
                </p>
              </div>
              <span class="text-[10px] font-semibold text-slate-400 mt-1">
                ${v.video_type === 'upload' ? '🎬 Шууд бичлэг' : '▶ YouTube'} • ${formatDate(v.created_at)}
              </span>
            </div>
          </div>
        `;
      })
      .join('');

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-7 bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700/60 shadow-sm">
        <div class="aspect-video bg-slate-950 w-full">
          ${mainPlayerHtml}
        </div>
        <div class="p-5 sm:p-6 space-y-2">
          <div class="flex items-center gap-2 text-[11px] text-slate-400">
            <span class="px-2.5 py-0.5 rounded-md font-bold ${
              mainVideo.video_type === 'upload'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300'
            }">
              ${mainVideo.video_type === 'upload' ? '🎬 Шууд бичлэг' : '▶ YouTube'}
            </span>
            <span>•</span>
            <span><i class="fa-regular fa-calendar mr-1"></i>${formatDate(mainVideo.created_at)}</span>
          </div>
          <h3 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
            ${escapeHtml(mainVideo.title)}
          </h3>
          ${
            mainVideo.description
              ? `<p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(mainVideo.description)}</p>`
              : ''
          }
        </div>
      </div>

      <div class="lg:col-span-5 space-y-3 ${isDedicated ? '' : 'max-h-[540px] overflow-y-auto pr-1'}">
        ${
          sideVideos.length === 0
            ? `<div class="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-500 text-center">
                Бусад бичлэг энд жижгээр жагсаж харагдана.
               </div>`
            : sideListMarkup(sideVideos)
        }
      </div>
    </div>
    ${
      isDedicated && state.videos.length > 1
        ? `<div class="mt-8 space-y-4">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Бүх бичлэгүүд (${state.videos.length})</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${sideListMarkup(state.videos)}
            </div>
           </div>`
        : ''
    }
  `;

  container.querySelectorAll('.side-video-card').forEach((card) => {
    card.onclick = () => {
      state.activeVideoId = Number(card.dataset.id);
      renderVideoSection();
      if (isDedicated) {
        document.getElementById('video-section').scrollIntoView({ behavior: 'smooth' });
      }
    };
  });
}

// --- ЗУРГИЙН САН ---
async function loadGallery() {
  try {
    const data = await api('/api/gallery');
    state.galleryPhotos = data.photos || [];
    state.galleryAlbumUrl = data.album_url || '';
    renderGallerySection();
    renderCategoryBars();
  } catch (err) {
    console.error('Gallery load error:', err);
  }
}

function renderGallerySection() {
  const adminAction = document.getElementById('gallery-admin-action');
  const container = document.getElementById('gallery-strip-container');
  const isAdmin = state.user && state.user.role === 'admin';
  const isDedicated = state.activeCategory === 'zurgiin-san';

  adminAction.innerHTML = isAdmin
    ? `<button id="open-gallery-admin-btn" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all flex items-center gap-1.5">
        <i class="fa-solid fa-plus"></i> Зураг / Google Photos оруулах
       </button>`
    : '';

  if (isAdmin) {
    document.getElementById('open-gallery-admin-btn').onclick = () => openAdminPanel('gallery');
  }

  const validPhotos = state.galleryPhotos.filter((p) => safeMediaUrl(p.src));
  if (validPhotos.length === 0) {
    container.innerHTML = `
      <div class="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center border border-slate-200 dark:border-slate-700/60 text-xs text-slate-500">
        Одоогоор зургийн санд зураг ороогүй байна.
      </div>
    `;
    return;
  }

  if (isDedicated) {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        ${validPhotos
          .map(
            (photo) => `
          <div class="gallery-slide-card bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-xl cursor-pointer transition-all group flex flex-col" data-id="${photo.id}">
            <div class="relative h-48 overflow-hidden bg-slate-900">
              <img src="${escapeHtml(safeMediaUrl(photo.src))}" alt="${escapeHtml(photo.title)}" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-3.5 flex items-center justify-between gap-2">
              <p class="text-xs font-semibold text-slate-800 dark:text-white line-clamp-2">${escapeHtml(photo.title || 'Зургийн сан')}</p>
              <span class="text-[10px] text-slate-400 flex-shrink-0">${formatDate(photo.created_at)}</span>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  } else {
    let baseList = [...validPhotos];
    while (baseList.length < 6) {
      baseList = baseList.concat(validPhotos);
    }
    const loopList = [...baseList, ...baseList];

    container.innerHTML = `
      <div class="gallery-marquee-wrap bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 rounded-3xl p-4 shadow-sm">
        <div class="gallery-marquee-track">
          ${loopList
            .map(
              (photo) => `
            <div class="gallery-slide-card relative w-64 sm:w-72 h-44 rounded-2xl overflow-hidden flex-shrink-0 cursor-pointer group border border-slate-200 dark:border-slate-700 shadow-sm" data-id="${photo.id}">
              <img src="${escapeHtml(safeMediaUrl(photo.src))}" alt="${escapeHtml(photo.title)}" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-3">
                <p class="text-[11px] font-semibold text-white line-clamp-1">${escapeHtml(photo.title || 'Зургийн сан')}</p>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  container.querySelectorAll('.gallery-slide-card').forEach((card) => {
    card.onclick = () => {
      const photo = state.galleryPhotos.find((p) => Number(p.id) === Number(card.dataset.id));
      if (!photo) return;
      const src = safeMediaUrl(photo.src);
      openModal(
        photo.title || 'Зургийн сан',
        `
        <div class="space-y-3">
          <img src="${escapeHtml(src)}" alt="${escapeHtml(photo.title)}" referrerpolicy="no-referrer" class="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-950" />
          ${photo.title ? `<p class="text-xs text-slate-600 dark:text-slate-300 font-medium">${escapeHtml(photo.title)}</p>` : ''}
        </div>
        `,
        'max-w-4xl'
      );
    };
  });
}

function renderTeachersSection() {
  const header = document.getElementById('section-header');
  const body = document.getElementById('section-body');
  const isAdmin = state.user && state.user.role === 'admin';

  header.innerHTML = `
    <div>
      <h2 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
        <i class="fa-solid fa-users text-brand-500"></i> Гадаад хэлний багш нар
      </h2>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        Системд бүртгэлтэй идэвхтэй багш, аргазүйчдийн жагсаалт (${state.teachers.length})
      </p>
    </div>
    ${
      isAdmin
        ? `<button id="manage-teachers-btn" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all flex items-center gap-1.5">
            <i class="fa-solid fa-user-plus"></i> Багш нэмэх / удирдах
           </button>`
        : ''
    }
  `;

  if (isAdmin) {
    document.getElementById('manage-teachers-btn').onclick = () => openAdminPanel('users');
  }

  if (state.teachers.length === 0) {
    body.innerHTML = `<div class="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center text-sm text-slate-500">Бүртгэлтэй багш олдсонгүй.</div>`;
    return;
  }

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${state.teachers
        .map((t) => {
          const initials = t.full_name.trim().slice(0, 2).toUpperCase();
          const isAdm = t.role === 'admin';
          return `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700/60 shadow-sm flex flex-col justify-between gap-4">
              <div class="flex items-start gap-3">
                <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-500 to-indigo-600 text-white font-bold flex items-center justify-center flex-shrink-0">
                  ${escapeHtml(initials)}
                </div>
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3 class="text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(t.full_name)}</h3>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      isAdm
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300'
                    }">${isAdm ? 'Админ' : 'Багш'}</span>
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(t.degree || 'Гадаад хэлний багш')}</p>
                </div>
              </div>
              <div class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl">
                <div><i class="fa-solid fa-school text-brand-500 mr-2"></i>${escapeHtml(t.school || 'Тодорхойгүй')}</div>
                <div><i class="fa-solid fa-envelope text-indigo-500 mr-2"></i>${escapeHtml(t.email || '-')}</div>
                <div><i class="fa-solid fa-phone text-emerald-500 mr-2"></i>${escapeHtml(t.phone || '-')}</div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

// --- ФОРУМ ---
async function loadForum() {
  try {
    const data = await api('/api/forum/posts');
    state.forumPosts = data.posts;
    state.topContributors = data.top_contributors;
    renderForumSection();
    renderCategoryBars();
  } catch (err) {
    console.error('Forum load error:', err);
  }
}

function renderForumSection() {
  const listEl = document.getElementById('forum-posts-list');
  const topEl = document.getElementById('forum-top-contributors');
  const isAdmin = state.user && state.user.role === 'admin';

  if (state.forumPosts.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center border border-slate-200 dark:border-slate-700/60 text-sm text-slate-500">
        Одоогоор хэлэлцүүлэг алга байна. Анхны хэлэлцүүлгийг эхлүүлээрэй!
      </div>
    `;
  } else {
    listEl.innerHTML = state.forumPosts
      .map((p) => {
        const initials = (p.author_name || 'Б').trim().slice(0, 2).toUpperCase();
        const canDeletePost = isAdmin || (state.user && Number(p.author_id) === Number(state.user.id));
        return `
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700/60 shadow-sm space-y-3">
            <div class="flex items-center justify-between text-xs gap-2">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-full bg-gradient-to-tr from-brand-500 to-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
                  ${escapeHtml(initials)}
                </div>
                <div>
                  <h5 class="font-bold text-slate-800 dark:text-white">${escapeHtml(p.author_name)}</h5>
                  <span class="text-[10px] text-slate-400">${formatDate(p.created_at)}</span>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span class="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold px-2.5 py-1 rounded-md">
                  ${escapeHtml(p.category)}
                </span>
                ${
                  canDeletePost
                    ? `<button class="del-forum-post text-slate-400 hover:text-rose-500 p-1" data-id="${p.id}" title="Устгах">
                        <i class="fa-regular fa-trash-can"></i>
                       </button>`
                    : ''
                }
              </div>
            </div>

            <div>
              <h4 class="text-sm font-bold text-slate-900 dark:text-white mb-1">${escapeHtml(p.title)}</h4>
              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">${escapeHtml(p.content)}</p>
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/40 text-xs">
              <button class="like-forum-btn font-semibold flex items-center gap-1.5 transition-colors ${
                p.liked_by_me ? 'text-rose-500' : 'text-slate-500 hover:text-rose-500'
              }" data-id="${p.id}">
                <i class="${p.liked_by_me ? 'fa-solid' : 'fa-regular'} fa-heart"></i> Таалагдлаа (${p.likes})
              </button>
              <span class="text-slate-400"><i class="fa-regular fa-comment mr-1"></i> ${p.comments.length} сэтгэгдэл</span>
            </div>

            <div class="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-700/30">
              ${p.comments
                .map((c) => {
                  const canDelComment = isAdmin || (state.user && Number(c.author_id) === Number(state.user.id));
                  return `
                  <div class="p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-xs flex items-start justify-between gap-2">
                    <div>
                      <span class="font-bold text-slate-700 dark:text-slate-200">${escapeHtml(c.author_name)}:</span>
                      <p class="text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(c.content)}</p>
                    </div>
                    ${
                      canDelComment
                        ? `<button class="del-forum-comment text-slate-400 hover:text-rose-500 flex-shrink-0" data-id="${c.id}" title="Устгах">
                            <i class="fa-solid fa-xmark"></i>
                           </button>`
                        : ''
                    }
                  </div>
                `;
                })
                .join('')}

              <form class="forum-comment-form flex gap-2 pt-1" data-post-id="${p.id}">
                <input type="text" placeholder="Сэтгэгдэл бичих..." required class="flex-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-brand-500" />
                <button type="submit" class="bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-xl transition-colors">
                  Илгээх
                </button>
              </form>
            </div>
          </div>
        `;
      })
      .join('');
  }

  const badgeColors = [
    'bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300',
    'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300',
    'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300',
    'bg-rose-100 dark:bg-rose-900 text-rose-700 dark:text-rose-300',
    'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300'
  ];

  topEl.innerHTML =
    state.topContributors.length === 0
      ? `<p class="text-xs text-slate-400">Одоогоор бичлэг алга.</p>`
      : state.topContributors
          .map((item, idx) => {
            const initials = item.name.trim().slice(0, 2).toUpperCase();
            return `
              <div class="flex items-center justify-between text-xs">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="w-7 h-7 rounded-full ${badgeColors[idx % badgeColors.length]} font-bold flex items-center justify-center flex-shrink-0">
                    ${escapeHtml(initials)}
                  </div>
                  <span class="font-medium text-slate-700 dark:text-slate-200 truncate">${escapeHtml(item.name)}</span>
                </div>
                <span class="text-slate-400 flex-shrink-0 ml-2">${item.count} бичлэг</span>
              </div>
            `;
          })
          .join('');

  listEl.querySelectorAll('.like-forum-btn').forEach((btn) => {
    btn.onclick = async () => {
      await api(`/api/forum/posts/${btn.dataset.id}/like`, { method: 'POST' });
      await loadForum();
    };
  });

  listEl.querySelectorAll('.forum-comment-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      const content = input.value.trim();
      if (!content) return;
      try {
        await api(`/api/forum/posts/${form.dataset.postId}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content })
        });
        await loadForum();
        showToast('Сэтгэгдэл нэмэгдлээ!');
      } catch (err) {
        showToast(err.message);
      }
    };
  });

  listEl.querySelectorAll('.del-forum-post').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ хэлэлцүүлгийг устгах уу?')) return;
      await api(`/api/forum/posts/${btn.dataset.id}`, { method: 'DELETE' });
      await loadForum();
      showToast('Хэлэлцүүлэг устгагдлаа');
    };
  });

  listEl.querySelectorAll('.del-forum-comment').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ сэтгэгдлийг устгах уу?')) return;
      await api(`/api/forum/comments/${btn.dataset.id}`, { method: 'DELETE' });
      await loadForum();
      showToast('Сэтгэгдэл устгагдлаа');
    };
  });
}

function openCreateForumModal() {
  openModal(
    'Шинэ Хэлэлцүүлэг Эхлүүлэх',
    `
    <div id="forum-create-err"></div>
    <form id="create-forum-form" class="space-y-3 text-xs">
      <div class="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300">
        Нийтлэгч: <strong>${escapeHtml(state.user.full_name)}</strong> ${state.user.school ? `(${escapeHtml(state.user.school)})` : ''}
      </div>
      <div>
        <label class="block font-semibold mb-1">Ангилал / Сэдэв</label>
        <select id="forum-cat" class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
          <option value="Заах арга туршлага">Заах арга туршлага</option>
          <option value="Хичээлийн хэрэглэгдэхүүн">Хичээлийн хэрэглэгдэхүүн</option>
          <option value="ЭЕШ-ын бэлтгэл зөвлөмж">ЭЕШ-ын бэлтгэл зөвлөмж</option>
          <option value="Пийрсон хөтөлбөр">Пийрсон хөтөлбөр</option>
          <option value="Асуулт Хариулт">Асуулт Хариулт</option>
        </select>
      </div>
      <div>
        <label class="block font-semibold mb-1">Хэлэлцүүлгийн гарчиг *</label>
        <input id="forum-title" type="text" required placeholder="Товч тодорхой гарчиг..." class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
      </div>
      <div>
        <label class="block font-semibold mb-1">Дэлгэрэнгүй агуулга *</label>
        <textarea id="forum-content" rows="4" required placeholder="Асуулт эсвэл туршлагаа бичнэ үү..." class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"></textarea>
      </div>
      <button type="submit" class="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-2.5 rounded-xl shadow">
        Хэлэлцүүлэг нийтлэх
      </button>
    </form>
  `,
    'max-w-lg'
  );

  document.getElementById('create-forum-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/forum/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: document.getElementById('forum-cat').value,
          title: document.getElementById('forum-title').value,
          content: document.getElementById('forum-content').value
        })
      });
      closeModal();
      await loadForum();
      showToast('Шинэ хэлэлцүүлэг нийтлэгдлээ!');
    } catch (err) {
      document.getElementById('forum-create-err').innerHTML = `<div class="p-3 mb-2 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  };
}

// --- МЭДЭЭЛЭЛ БА HTML / PDF ТАЙЛАН ШУУД УНШИХ ---
async function renderPdfInline(postId, scale = 1.25) {
  const pagesEl = document.getElementById('pdf-viewer-pages');
  const statusEl = document.getElementById('pdf-page-status');
  const zoomEl = document.getElementById('pdf-zoom-label');
  if (!pagesEl) return;

  const token = ++pdfRenderToken;
  if (zoomEl) zoomEl.textContent = Math.round(scale * 100) + '%';
  pagesEl.innerHTML = '<div class="text-center py-12 text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>PDF уншиж байна...</div>';

  try {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF уншигч сан ачаалсангүй. Хуудсаа шинэчилнэ үү.');
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    let b64;
    if (Number(cachedPdfBuffer.postId) === Number(postId) && cachedPdfBuffer.data) {
      b64 = cachedPdfBuffer.data;
    } else {
      const res = await api(`/api/files/view/${postId}?format=b64`);
      if (!res.b64) throw new Error('PDF файл хоосон байна.');
      b64 = res.b64;
      cachedPdfBuffer = { postId: Number(postId), data: b64 };
    }
    if (token !== pdfRenderToken) return;

    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }

    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    if (token !== pdfRenderToken) return;

    if (statusEl) statusEl.textContent = `Нийт ${pdf.numPages} хуудас`;
    pagesEl.innerHTML = '';

    const dpr = window.devicePixelRatio || 1;
    for (let num = 1; num <= pdf.numPages; num++) {
      if (token !== pdfRenderToken) return;
      const page = await pdf.getPage(num);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = Math.floor(viewport.width) + 'px';
      canvas.style.height = Math.floor(viewport.height) + 'px';
      canvas.className = 'mx-auto shadow-md rounded-lg bg-white max-w-full h-auto';

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pagesEl.appendChild(canvas);
      await page.render({ canvasContext: ctx, viewport }).promise;
    }
  } catch (err) {
    if (token !== pdfRenderToken) return;
    pagesEl.innerHTML = `<div class="p-6 text-center text-xs text-rose-600">${escapeHtml(err.message)}</div>`;
  }
}

async function openPostModal(id) {
  try {
    const data = await api(`/api/posts/${id}`);
    const p = data.post;
    const ext = safeUrl(p.external_url);
    const cover = safeMediaUrl(p.image_src);
    const fileNameLower = (p.file_name || '').toLowerCase();
    const isHtmlDoc = fileNameLower.endsWith('.html') || fileNameLower.endsWith('.htm');
    const isPdfDoc = fileNameLower.endsWith('.pdf');
    const canPreviewInline = Boolean(p.file_path) && (isHtmlDoc || isPdfDoc);

    let previewHtml = '';
    if (isHtmlDoc && p.file_path) {
      previewHtml = `
        <div class="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white shadow-inner">
          <div class="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 flex items-center justify-between text-xs border-b border-slate-200 dark:border-slate-700">
            <span class="font-bold text-slate-700 dark:text-slate-200 truncate">
              <i class="fa-regular fa-file-lines text-brand-500 mr-1.5"></i>${escapeHtml(p.file_name)}
            </span>
            <a href="/api/files/view/${p.id}" target="_blank" rel="noopener noreferrer" class="text-brand-600 dark:text-brand-400 font-bold hover:underline flex-shrink-0 ml-2">
              <i class="fa-solid fa-up-right-from-square mr-1"></i>Бүтэн дэлгэцээр унших
            </a>
          </div>
          <iframe id="inline-html-frame" sandbox="" class="w-full h-[68vh] bg-white" title="${escapeHtml(p.file_name || p.title)}"></iframe>
        </div>`;
    } else if (isPdfDoc && p.file_path) {
      previewHtml = `
        <div class="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 shadow-inner">
          <div class="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-200 dark:border-slate-700">
            <div class="flex items-center gap-2 min-w-0">
              <i class="fa-regular fa-file-pdf text-rose-500"></i>
              <span class="font-bold text-slate-700 dark:text-slate-200 truncate">${escapeHtml(p.file_name)}</span>
              <span id="pdf-page-status" class="text-[11px] text-slate-500 dark:text-slate-400"></span>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" id="pdf-zoom-out" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 font-bold hover:bg-slate-50">-</button>
              <span id="pdf-zoom-label" class="px-2 font-semibold text-[11px]">125%</span>
              <button type="button" id="pdf-zoom-in" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 font-bold hover:bg-slate-50">+</button>
              <button type="button" id="pdf-fullscreen-btn" class="ml-1 px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold transition-colors flex items-center gap-1.5">
                <i class="fa-solid fa-expand"></i><span>Бүтэн дэлгэцээр унших</span>
              </button>
            </div>
          </div>
          <div id="pdf-viewer-pages" class="h-[68vh] overflow-y-auto p-4 space-y-4 bg-slate-200/70 dark:bg-slate-900/70"></div>
        </div>`;
    }

    openModal(
      p.title,
      `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/40 px-2.5 py-1 rounded-lg">
            ${escapeHtml(getCategoryName(p.category_slug))}
          </span>
          <span class="font-bold px-2.5 py-1 rounded-lg ${
            p.visibility === 'teachers_only'
              ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
              : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
          }">
            ${p.visibility === 'teachers_only' ? '🔒 Зөвхөн багш нарт' : 'Нийтэд нээлттэй'}
          </span>
          <span class="text-slate-500 dark:text-slate-400 ml-auto">
            <i class="fa-solid fa-user mr-1"></i>${escapeHtml(p.author_name || 'Админ')} • ${formatDate(p.created_at)} • 👁 ${p.views}
          </span>
        </div>

        ${
          cover
            ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(p.title)}" class="w-full h-60 object-cover rounded-2xl shadow-md" />`
            : ''
        }

        ${p.summary ? `<p class="text-sm font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(p.summary)}</p>` : ''}

        ${
          p.content
            ? `<div class="whitespace-pre-wrap bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">${escapeHtml(p.content)}</div>`
            : ''
        }

        ${previewHtml}

        <div class="flex flex-wrap items-center gap-3 pt-2">
          ${
            p.file_path
              ? `<a href="/api/files/${p.id}" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all inline-flex items-center gap-2">
                  <i class="fa-solid fa-file-arrow-down"></i> Файл татах (${escapeHtml(p.file_name || 'Файл')})
                 </a>`
              : ''
          }
          ${
            isHtmlDoc && p.file_path
              ? `<a href="/api/files/view/${p.id}" target="_blank" rel="noopener noreferrer" class="bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all inline-flex items-center gap-2">
                  <i class="fa-solid fa-expand"></i> Бүтэн дэлгэцээр унших
                 </a>`
              : ''
          }
          ${
            isPdfDoc && p.file_path
              ? `<button type="button" id="pdf-fullscreen-btn-bottom" class="bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all inline-flex items-center gap-2">
                  <i class="fa-solid fa-expand"></i> Бүтэн дэлгэцээр унших
                 </button>`
              : ''
          }
          ${
            ext
              ? `<a href="${escapeHtml(ext)}" target="_blank" rel="noopener noreferrer" class="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all inline-flex items-center gap-2">
                  <i class="fa-solid fa-arrow-up-right-from-square"></i> Гадаад холбоос нээх
                 </a>`
              : ''
          }
        </div>
      </div>
    `,
      canPreviewInline ? 'max-w-6xl' : 'max-w-3xl'
    );

    if (isHtmlDoc && p.file_path) {
      const frame = document.getElementById('inline-html-frame');
      if (frame) {
        const htmlRes = await fetch(`/api/files/view/${p.id}`);
        if (htmlRes.ok) {
          frame.srcdoc = await htmlRes.text();
        }
      }
    } else if (isPdfDoc && p.file_path) {
      let currentScale = 1.25;
      let isPdfFullscreen = false;

      const togglePdfFullscreen = () => {
        isPdfFullscreen = !isPdfFullscreen;
        const overlay = document.getElementById('main-modal');
        const box = document.getElementById('main-modal-box');
        const pages = document.getElementById('pdf-viewer-pages');
        const topBtn = document.getElementById('pdf-fullscreen-btn');
        const bottomBtn = document.getElementById('pdf-fullscreen-btn-bottom');

        if (isPdfFullscreen) {
          overlay.classList.remove('p-4');
          overlay.classList.add('p-0');
          box.className = 'bg-white dark:bg-slate-900 w-screen h-screen max-w-none max-h-none rounded-none flex flex-col overflow-hidden shadow-2xl relative text-slate-800 dark:text-slate-100';
          if (pages) {
            pages.classList.remove('h-[68vh]');
            pages.classList.add('h-[78vh]');
          }
          if (topBtn) topBtn.innerHTML = '<i class="fa-solid fa-compress"></i><span>Жижигрүүлэх</span>';
          if (bottomBtn) bottomBtn.innerHTML = '<i class="fa-solid fa-compress"></i> Энгийн хэмжээгээр харах';
        } else {
          overlay.classList.remove('p-0');
          overlay.classList.add('p-4');
          box.className = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl relative text-slate-800 dark:text-slate-100';
          if (pages) {
            pages.classList.remove('h-[78vh]');
            pages.classList.add('h-[68vh]');
          }
          if (topBtn) topBtn.innerHTML = '<i class="fa-solid fa-expand"></i><span>Бүтэн дэлгэцээр унших</span>';
          if (bottomBtn) bottomBtn.innerHTML = '<i class="fa-solid fa-expand"></i> Бүтэн дэлгэцээр унших';
        }
      };

      document.getElementById('pdf-zoom-out').onclick = () => {
        if (currentScale > 0.75) {
          currentScale = Number((currentScale - 0.25).toFixed(2));
          renderPdfInline(p.id, currentScale);
        }
      };
      document.getElementById('pdf-zoom-in').onclick = () => {
        if (currentScale < 2.5) {
          currentScale = Number((currentScale + 0.25).toFixed(2));
          renderPdfInline(p.id, currentScale);
        }
      };
      document.getElementById('pdf-fullscreen-btn').onclick = togglePdfFullscreen;
      document.getElementById('pdf-fullscreen-btn-bottom').onclick = togglePdfFullscreen;

      await renderPdfInline(p.id, currentScale);
    }
  } catch (err) {
    showToast(err.message);
  }
}

function toggleBookmark(postId) {
  const key = `post-${postId}`;
  const idx = state.bookmarks.indexOf(key);
  if (idx > -1) {
    state.bookmarks.splice(idx, 1);
    showToast('Хадгалснаас хасагдлаа');
  } else {
    state.bookmarks.push(key);
    showToast('Материал хадгалагдлаа');
  }
  localStorage.setItem('elt_bookmarks', JSON.stringify(state.bookmarks));
  updateBookmarkBadge();
  if (state.activeCategory === 'home' && !state.searchQuery) renderHeroSection();
  if (
    state.activeCategory !== 'bagsh-nar' &&
    state.activeCategory !== 'video-san' &&
    state.activeCategory !== 'zurgiin-san' &&
    state.activeCategory !== 'forum'
  ) {
    renderPostsSection();
  }
}

function updateBookmarkBadge() {
  const badge = document.getElementById('bookmark-badge');
  badge.textContent = state.bookmarks.length;
  badge.classList.toggle('hidden', state.bookmarks.length === 0);
}

function openBookmarksModal() {
  const items = state.bookmarks
    .map((key) => Number(key.replace('post-', '')))
    .map((id) => state.allPostsCache.find((p) => p.id === id))
    .filter(Boolean);

  const html =
    items.length === 0
      ? `<p class="text-xs text-slate-400 text-center py-8">Одоогоор хадгалсан материал байхгүй байна.</p>`
      : `<div class="space-y-3">
          ${items
            .map(
              (p) => `
            <div class="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl flex items-center justify-between border border-slate-200 dark:border-slate-700 gap-3">
              <div>
                <span class="text-[10px] text-brand-600 dark:text-brand-400 font-bold uppercase">${escapeHtml(getCategoryName(p.category_slug))}</span>
                <h5 class="text-xs font-bold text-slate-800 dark:text-white">${escapeHtml(p.title)}</h5>
              </div>
              <button class="bm-open-btn text-xs text-brand-600 dark:text-brand-400 font-bold hover:underline flex-shrink-0" data-id="${p.id}">Үзэх</button>
            </div>
          `
            )
            .join('')}
        </div>`;

  openModal('Хадгалсан материалууд', html, 'max-w-lg');
  document.querySelectorAll('.bm-open-btn').forEach((btn) => {
    btn.onclick = () => openPostModal(btn.dataset.id);
  });
}

function openChangePasswordModal() {
  openModal(
    'Нууц үг солих',
    `
    <div id="pass-msg"></div>
    <form id="pass-form" class="space-y-4 text-xs">
      <div>
        <label class="block font-semibold mb-1">Одоогийн нууц үг</label>
        <input id="cur-pass" type="password" required class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
      </div>
      <div>
        <label class="block font-semibold mb-1">Шинэ нууц үг (6+ тэмдэгт)</label>
        <input id="new-pass" type="password" required minlength="6" class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
      </div>
      <button type="submit" class="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-2.5 rounded-xl">Хадгалах</button>
    </form>
  `,
    'max-w-md'
  );

  document.getElementById('pass-form').onsubmit = async (e) => {
    e.preventDefault();
    const box = document.getElementById('pass-msg');
    try {
      const res = await api('/api/auth/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: document.getElementById('cur-pass').value,
          newPassword: document.getElementById('new-pass').value
        })
      });
      box.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-emerald-100 text-emerald-800 text-xs">${escapeHtml(res.message)}</div>`;
      e.target.reset();
    } catch (err) {
      box.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700 text-xs">${escapeHtml(err.message)}</div>`;
    }
  };
}

async function logout() {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  state.user = null;
  state.posts = [];
  state.allPostsCache = [];
  state.teachers = [];
  state.videos = [];
  state.activeVideoId = null;
  state.galleryPhotos = [];
  state.forumPosts = [];
  closeModal();
  showAuthGate();
  showToast('Системээс гарлаа.');
}

// --- АДМИН ПАНЕЛ ---
async function openAdminPanel(tab = 'posts') {
  state.adminTab = tab;

  openModal(
    'Админ удирдлагын самбар',
    `
    <div class="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-4 mb-5">
      <button id="admin-tab-posts" class="text-xs font-bold px-4 py-2 rounded-xl ${tab === 'posts' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">
        <i class="fa-solid fa-file-lines mr-1"></i> Мэдээлэл, материал
      </button>
      <button id="admin-tab-videos" class="text-xs font-bold px-4 py-2 rounded-xl ${tab === 'videos' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">
        <i class="fa-solid fa-circle-play mr-1"></i> Видео сан
      </button>
      <button id="admin-tab-gallery" class="text-xs font-bold px-4 py-2 rounded-xl ${tab === 'gallery' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">
        <i class="fa-regular fa-images mr-1"></i> Зургийн сан
      </button>
      <button id="admin-tab-users" class="text-xs font-bold px-4 py-2 rounded-xl ${tab === 'users' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">
        <i class="fa-solid fa-users-gear mr-1"></i> Багш нарын эрх
      </button>
    </div>
    <div id="admin-panel-content" class="text-xs">Ачаалж байна...</div>
  `,
    'max-w-5xl'
  );

  document.getElementById('admin-tab-posts').onclick = () => openAdminPanel('posts');
  document.getElementById('admin-tab-videos').onclick = () => openAdminPanel('videos');
  document.getElementById('admin-tab-gallery').onclick = () => openAdminPanel('gallery');
  document.getElementById('admin-tab-users').onclick = () => openAdminPanel('users');

  if (tab === 'posts') {
    await renderAdminPostsTab();
  } else if (tab === 'videos') {
    await renderAdminVideosTab();
  } else if (tab === 'gallery') {
    await renderAdminGalleryTab();
  } else {
    await renderAdminUsersTab();
  }
}

async function renderAdminVideosTab() {
  const container = document.getElementById('admin-panel-content');
  const data = await api('/api/videos');
  const videos = data.videos || [];
  const editingVideo = state.editingVideoId
    ? videos.find((v) => Number(v.id) === Number(state.editingVideoId))
    : null;

  container.innerHTML = `
    <div id="admin-video-msg"></div>
    <form id="admin-video-form" class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 mb-6 space-y-4">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white">
        ${editingVideo ? 'Видео засах' : 'Шинэ бичлэг нэмэх (YouTube эсвэл Шууд файл)'}
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1">Бичлэгийн гарчиг *</label>
          <input id="v-title" type="text" required value="${escapeHtml(editingVideo?.title || '')}" placeholder="Жишээ: Пийрсон хөтөлбөрийн нээлттэй хичээл" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1">Тайлбар</label>
          <textarea id="v-desc" rows="2" placeholder="Бичлэгийн товч тайлбар..." class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">${escapeHtml(editingVideo?.description || '')}</textarea>
        </div>
        <div>
          <label class="block font-semibold mb-1"><i class="fa-brands fa-youtube text-rose-500 mr-1"></i> YouTube видео холбоос</label>
          <input id="v-youtube" type="url" value="${escapeHtml(editingVideo?.youtube_url || '')}" placeholder="https://www.youtube.com/watch?v=... эсвэл https://youtu.be/..." class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1"><i class="fa-solid fa-film text-brand-500 mr-1"></i> Эсвэл компьютерээс бичлэг хуулах (MP4, WEBM, MOV - 150MB)</label>
          <input id="v-file" type="file" accept="video/mp4,video/webm,video/ogg,video/quicktime" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
          ${
            editingVideo?.video_name
              ? `<div class="mt-1 text-[11px] text-slate-500">Одоогийн файл: <strong>${escapeHtml(editingVideo.video_name)}</strong></div>`
              : ''
          }
        </div>
      </div>
      <div class="flex gap-2">
        <button type="submit" id="v-submit-btn" class="bg-brand-600 hover:bg-brand-700 text-white font-bold px-5 py-2.5 rounded-xl shadow">
          ${editingVideo ? 'Шинэчлэх' : 'Бичлэг нэмэх'}
        </button>
        ${
          editingVideo
            ? `<button type="button" id="cancel-edit-video" class="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-bold px-4 py-2.5 rounded-xl">Болих</button>`
            : ''
        }
      </div>
    </form>

    <h4 class="text-sm font-bold mb-3">Видео сан дахь бичлэгүүд (${videos.length})</h4>
    <div class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-slate-100 dark:bg-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400">
            <th class="p-3">Гарчиг</th>
            <th class="p-3">Төрөл</th>
            <th class="p-3">Огноо</th>
            <th class="p-3">Үйлдэл</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
          ${videos
            .map(
              (v) => `
            <tr>
              <td class="p-3 font-semibold">${escapeHtml(v.title)}</td>
              <td class="p-3">${v.video_type === 'upload' ? '🎬 Шууд бичлэг' : '▶ YouTube'}</td>
              <td class="p-3">${formatDate(v.created_at)}</td>
              <td class="p-3 whitespace-nowrap space-x-1">
                <button class="adm-edit-video bg-slate-200 dark:bg-slate-700 px-2.5 py-1 rounded-lg font-semibold" data-id="${v.id}">Засах</button>
                <button class="adm-del-video bg-rose-600 text-white px-2.5 py-1 rounded-lg font-semibold" data-id="${v.id}">Устгах</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  if (editingVideo) {
    document.getElementById('cancel-edit-video').onclick = () => {
      state.editingVideoId = null;
      renderAdminVideosTab();
    };
  }

  document.getElementById('admin-video-form').onsubmit = async (e) => {
    e.preventDefault();
    const msg = document.getElementById('admin-video-msg');
    const btn = document.getElementById('v-submit-btn');
    const fd = new FormData();
    fd.append('title', document.getElementById('v-title').value);
    fd.append('description', document.getElementById('v-desc').value);
    fd.append('youtube_url', document.getElementById('v-youtube').value);
    const vFile = document.getElementById('v-file').files[0];
    if (vFile) fd.append('video_file', vFile);

    btn.disabled = true;
    btn.textContent = 'Хадгалж байна...';
    try {
      if (editingVideo) {
        await api(`/api/admin/videos/${editingVideo.id}`, { method: 'PUT', body: fd });
        state.editingVideoId = null;
        showToast('Бичлэг шинэчлэгдлээ');
      } else {
        await api('/api/admin/videos', { method: 'POST', body: fd });
        showToast('Шинэ бичлэг нэмэгдлээ!');
      }
      await loadVideos();
      await renderAdminVideosTab();
    } catch (err) {
      msg.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  };

  container.querySelectorAll('.adm-edit-video').forEach((btn) => {
    btn.onclick = () => {
      state.editingVideoId = btn.dataset.id;
      renderAdminVideosTab();
    };
  });

  container.querySelectorAll('.adm-del-video').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ бичлэгийг устгах уу?')) return;
      await api(`/api/admin/videos/${btn.dataset.id}`, { method: 'DELETE' });
      await loadVideos();
      await renderAdminVideosTab();
      showToast('Бичлэг устгагдлаа');
    };
  });
}

async function renderAdminGalleryTab() {
  const container = document.getElementById('admin-panel-content');
  const data = await api('/api/gallery');
  const photos = data.photos || [];
  const albumUrl = data.album_url || '';

  container.innerHTML = `
    <div id="admin-gallery-msg"></div>

    <form id="google-photos-sync-form" class="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl p-4 sm:p-5 mb-5 space-y-3">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
        <i class="fa-brands fa-google text-indigo-600"></i> Google Photos цомгоос зураг татах
      </h4>
      <p class="text-[11px] text-slate-600 dark:text-slate-300">
        Google Photos дээрх цомгоо <strong>Share → Create link</strong> хийж нийтэд нээлттэй болгоод <code>https://photos.app.goo.gl/...</code> холбоосыг энд оруулна уу.
      </p>
      <div class="flex flex-col sm:flex-row gap-2">
        <input id="gp-album-url" type="url" required placeholder="https://photos.app.goo.gl/..." value="${escapeHtml(albumUrl)}" class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
        <button type="submit" id="gp-sync-btn" class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow flex-shrink-0">
          <i class="fa-solid fa-arrows-rotate mr-1"></i> Google Photos-оос татах
        </button>
      </div>
    </form>

    <form id="gallery-upload-form" class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 mb-6 space-y-3">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
        <i class="fa-solid fa-cloud-arrow-up text-brand-500"></i> Компьютерээс шууд зураг нэмэх
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">Зураг сонгох (олон зураг зэрэг сонгож болно)</label>
          <input id="g-files" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Зургийн тайлбар / нэр (заавал биш)</label>
          <input id="g-title" type="text" placeholder="Жишээ: 2026 оны Олимпиад..." class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1">Эсвэл дан зургийн шууд холбоос (Image URL)</label>
          <input id="g-url" type="url" placeholder="https://.../image.jpg" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
      </div>
      <button type="submit" class="bg-brand-600 hover:bg-brand-700 text-white font-bold px-5 py-2.5 rounded-xl shadow">
        Зураг нэмэх
      </button>
    </form>

    <h4 class="text-sm font-bold mb-3">Зургийн санд буй зургууд (${photos.length})</h4>
    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      ${photos
        .map(
          (p) => `
        <div class="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-800 flex flex-col">
          <img src="${escapeHtml(safeMediaUrl(p.src))}" alt="" referrerpolicy="no-referrer" class="w-full h-28 object-cover" />
          <div class="p-2 flex items-center justify-between gap-2">
            <span class="text-[11px] truncate text-slate-600 dark:text-slate-300">${escapeHtml(p.title || 'Зураг')}</span>
            <button class="del-gallery-btn bg-rose-600 text-white px-2 py-1 rounded-lg text-[10px] font-bold flex-shrink-0" data-id="${p.id}">Устгах</button>
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  document.getElementById('google-photos-sync-form').onsubmit = async (e) => {
    e.preventDefault();
    const msg = document.getElementById('admin-gallery-msg');
    const btn = document.getElementById('gp-sync-btn');
    btn.disabled = true;
    btn.textContent = 'Татаж байна...';
    try {
      const res = await api('/api/admin/gallery/google-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ album_url: document.getElementById('gp-album-url').value })
      });
      await loadGallery();
      await renderAdminGalleryTab();
      showToast(`Google Photos-оос ${res.count} зураг амжилттай татлаа!`);
    } catch (err) {
      msg.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-arrows-rotate mr-1"></i> Google Photos-оос татах';
    }
  };

  document.getElementById('gallery-upload-form').onsubmit = async (e) => {
    e.preventDefault();
    const msg = document.getElementById('admin-gallery-msg');
    const fd = new FormData();
    const files = document.getElementById('g-files').files;
    for (let i = 0; i < files.length; i++) {
      fd.append('photos', files[i]);
    }
    fd.append('title', document.getElementById('g-title').value);
    fd.append('image_url', document.getElementById('g-url').value);

    try {
      await api('/api/admin/gallery/upload', { method: 'POST', body: fd });
      await loadGallery();
      await renderAdminGalleryTab();
      showToast('Зураг амжилттай нэмэгдлээ!');
    } catch (err) {
      msg.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  };

  container.querySelectorAll('.del-gallery-btn').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ зургийг устгах уу?')) return;
      await api(`/api/admin/gallery/${btn.dataset.id}`, { method: 'DELETE' });
      await loadGallery();
      await renderAdminGalleryTab();
      showToast('Зураг устгагдлаа');
    };
  });
}

async function renderAdminPostsTab() {
  const container = document.getElementById('admin-panel-content');
  const postCategories = state.categories.filter((c) => c.type === 'posts');
  const { posts } = await api('/api/posts');

  let editingPost = null;
  if (state.editingPostId) {
    try {
      const res = await api(`/api/posts/${state.editingPostId}`);
      editingPost = res.post;
    } catch {
      state.editingPostId = null;
    }
  }

  const defaultCat =
    editingPost?.category_slug ||
    (postCategories.some((c) => c.slug === state.activeCategory) ? state.activeCategory : 'medee');

  container.innerHTML = `
    <div id="admin-post-msg"></div>
    <form id="admin-post-form" class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 mb-6 space-y-4">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white">
        ${editingPost ? 'Мэдээлэл засах' : 'Шинэ мэдээлэл, материал оруулах'}
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">Гарчиг *</label>
          <input id="p-title" type="text" required value="${escapeHtml(editingPost?.title || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Цэс (Ангилал) *</label>
          <select id="p-category" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
            ${postCategories
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.slug)}" ${defaultCat === c.slug ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Хандалтын эрх</label>
          <select id="p-visibility" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
            <option value="public" ${editingPost?.visibility === 'public' ? 'selected' : ''}>Нийтэд нээлттэй</option>
            <option value="teachers_only" ${editingPost?.visibility === 'teachers_only' ? 'selected' : ''}>Зөвхөн багш нарт</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Гадаад холбоос (Drive, YouTube г.м)</label>
          <input id="p-url" type="url" placeholder="https://..." value="${escapeHtml(editingPost?.external_url || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1"><i class="fa-regular fa-image text-brand-500 mr-1"></i> Нүүр зураг хуулах (JPG, PNG, WEBP)</label>
          <input id="p-cover" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
          ${
            editingPost?.has_cover_image
              ? `<div class="mt-1.5 text-[11px] text-slate-500 flex items-center gap-2">
                  <span>Одоо хуулсан нүүр зураг бий</span>
                  <label class="cursor-pointer text-rose-600"><input id="p-remove-cover" type="checkbox" /> Зураг устгах</label>
                </div>`
              : ''
          }
        </div>
        <div>
          <label class="block font-semibold mb-1">Эсвэл зургийн холбоос (Image URL)</label>
          <input id="p-image-url" type="url" placeholder="https://.../photo.jpg" value="${escapeHtml(editingPost?.image_url || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1">Товч тайлбар</label>
          <input id="p-summary" type="text" value="${escapeHtml(editingPost?.summary || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1">Дэлгэрэнгүй агуулга *</label>
          <textarea id="p-content" rows="4" required class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">${escapeHtml(editingPost?.content || '')}</textarea>
        </div>
        <div class="sm:col-span-2">
          <label class="block font-semibold mb-1"><i class="fa-solid fa-paperclip text-indigo-500 mr-1"></i> Файл хавсаргах (HTML тайлан, PDF, Word, Excel, PPT, MP3 - 150MB хүртэл)</label>
          <input id="p-file" type="file" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
          ${
            editingPost?.file_name
              ? `<div class="mt-1.5 text-[11px] text-slate-500">
                  Одоогийн файл: <strong>${escapeHtml(editingPost.file_name)}</strong>
                  <label class="ml-3 cursor-pointer text-rose-600"><input id="p-remove-file" type="checkbox" /> Файл устгах</label>
                </div>`
              : ''
          }
        </div>
      </div>
      <div class="flex gap-2">
        <button type="submit" class="bg-brand-600 hover:bg-brand-700 text-white font-bold px-5 py-2.5 rounded-xl shadow">
          ${editingPost ? 'Шинэчлэх' : 'Нийтлэх'}
        </button>
        ${
          editingPost
            ? `<button type="button" id="cancel-edit-post" class="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-bold px-4 py-2.5 rounded-xl">Болих</button>`
            : ''
        }
      </div>
    </form>

    <h4 class="text-sm font-bold mb-3">Нийт мэдээллүүд (${posts.length})</h4>
    <div class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-slate-100 dark:bg-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400">
            <th class="p-3">Зураг</th>
            <th class="p-3">Гарчиг</th>
            <th class="p-3">Цэс</th>
            <th class="p-3">Хандалт</th>
            <th class="p-3">Үйлдэл</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
          ${posts
            .map((p) => {
              const thumb = safeMediaUrl(p.image_src);
              return `
            <tr>
              <td class="p-3">
                ${
                  thumb
                    ? `<img src="${escapeHtml(thumb)}" alt="" class="w-12 h-9 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />`
                    : `<div class="w-12 h-9 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-400"><i class="fa-regular fa-image"></i></div>`
                }
              </td>
              <td class="p-3 font-semibold">${escapeHtml(p.title)}</td>
              <td class="p-3">${escapeHtml(getCategoryName(p.category_slug))}</td>
              <td class="p-3">${p.visibility === 'teachers_only' ? '🔒 Багш нарт' : 'Нээлттэй'}</td>
              <td class="p-3 whitespace-nowrap space-x-1">
                <button class="adm-edit-post bg-slate-200 dark:bg-slate-700 px-2.5 py-1 rounded-lg font-semibold" data-id="${p.id}">Засах</button>
                <button class="adm-del-post bg-rose-600 text-white px-2.5 py-1 rounded-lg font-semibold" data-id="${p.id}">Устгах</button>
              </td>
            </tr>
          `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  if (editingPost) {
    document.getElementById('cancel-edit-post').onclick = () => {
      state.editingPostId = null;
      renderAdminPostsTab();
    };
  }

  document.getElementById('admin-post-form').onsubmit = async (e) => {
    e.preventDefault();
    const msg = document.getElementById('admin-post-msg');
    const fd = new FormData();
    fd.append('title', document.getElementById('p-title').value);
    fd.append('category_slug', document.getElementById('p-category').value);
    fd.append('visibility', document.getElementById('p-visibility').value);
    fd.append('external_url', document.getElementById('p-url').value);
    fd.append('image_url', document.getElementById('p-image-url').value);
    fd.append('summary', document.getElementById('p-summary').value);
    fd.append('content', document.getElementById('p-content').value);

    const coverInput = document.getElementById('p-cover');
    if (coverInput.files[0]) fd.append('cover_image', coverInput.files[0]);
    const removeCoverCb = document.getElementById('p-remove-cover');
    if (removeCoverCb && removeCoverCb.checked) fd.append('remove_cover', 'true');

    const fileInput = document.getElementById('p-file');
    if (fileInput.files[0]) fd.append('file', fileInput.files[0]);
    const removeCb = document.getElementById('p-remove-file');
    if (removeCb && removeCb.checked) fd.append('remove_file', 'true');

    try {
      if (editingPost) {
        await api(`/api/admin/posts/${editingPost.id}`, { method: 'PUT', body: fd });
        state.editingPostId = null;
        showToast('Мэдээлэл шинэчлэгдлээ');
      } else {
        await api('/api/admin/posts', { method: 'POST', body: fd });
        showToast('Шинэ мэдээлэл нэмэгдлээ');
      }
      await refreshAllData();
      await selectCategory(state.activeCategory);
      await renderAdminPostsTab();
    } catch (err) {
      msg.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  };

  container.querySelectorAll('.adm-edit-post').forEach((btn) => {
    btn.onclick = () => {
      state.editingPostId = btn.dataset.id;
      renderAdminPostsTab();
    };
  });

  container.querySelectorAll('.adm-del-post').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ мэдээллийг устгах уу?')) return;
      await api(`/api/admin/posts/${btn.dataset.id}`, { method: 'DELETE' });
      await refreshAllData();
      await selectCategory(state.activeCategory);
      await renderAdminPostsTab();
      showToast('Мэдээлэл устгагдлаа');
    };
  });
}

async function renderAdminUsersTab() {
  const container = document.getElementById('admin-panel-content');
  const { users } = await api('/api/admin/users');
  const editingUser = state.editingUserId
    ? users.find((u) => Number(u.id) === Number(state.editingUserId))
    : null;

  container.innerHTML = `
    <div id="admin-user-msg"></div>
    <form id="admin-user-form" class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 mb-6 space-y-4">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white">
        ${editingUser ? 'Багшийн мэдээлэл засах' : 'Шинэ багшийн нэвтрэх эрх нэмэх'}
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label class="block font-semibold mb-1">Овог нэр *</label>
          <input id="u-fullname" type="text" required value="${escapeHtml(editingUser?.full_name || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Нэвтрэх нэр *</label>
          <input id="u-username" type="text" ${editingUser ? 'disabled' : 'required'} value="${escapeHtml(editingUser?.username || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">${editingUser ? 'Шинэ нууц үг (солих бол)' : 'Нууц үг (6+ тэмдэгт) *'}</label>
          <input id="u-password" type="password" ${editingUser ? '' : 'required minlength="6"'} class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Системийн эрх</label>
          <select id="u-role" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
            <option value="teacher" ${editingUser?.role === 'teacher' ? 'selected' : ''}>Багш</option>
            <option value="admin" ${editingUser?.role === 'admin' ? 'selected' : ''}>Админ</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Сургууль</label>
          <input id="u-school" type="text" value="${escapeHtml(editingUser?.school || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Зэрэг / Албан тушаал</label>
          <input id="u-degree" type="text" value="${escapeHtml(editingUser?.degree || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Имэйл</label>
          <input id="u-email" type="email" value="${escapeHtml(editingUser?.email || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Утас</label>
          <input id="u-phone" type="text" value="${escapeHtml(editingUser?.phone || '')}" class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
        </div>
      </div>
      <div class="flex gap-2">
        <button type="submit" class="bg-brand-600 hover:bg-brand-700 text-white font-bold px-5 py-2.5 rounded-xl shadow">
          ${editingUser ? 'Хадгалах' : 'Багш нэмэх'}
        </button>
        ${
          editingUser
            ? `<button type="button" id="cancel-edit-user" class="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-bold px-4 py-2.5 rounded-xl">Болих</button>`
            : ''
        }
      </div>
    </form>

    <h4 class="text-sm font-bold mb-3">Бүртгэлтэй багш, админууд (${users.length})</h4>
    <div class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-slate-100 dark:bg-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400">
            <th class="p-3">Овог нэр</th>
            <th class="p-3">Нэвтрэх нэр</th>
            <th class="p-3">Сургууль</th>
            <th class="p-3">Төлөв</th>
            <th class="p-3">Үйлдэл</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
          ${users
            .map(
              (u) => `
            <tr>
              <td class="p-3 font-semibold">${escapeHtml(u.full_name)}</td>
              <td class="p-3">${escapeHtml(u.username)}</td>
              <td class="p-3">${escapeHtml(u.school || '-')}</td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  u.is_active === 1
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }">${u.is_active === 1 ? 'Идэвхтэй' : 'Эрх хаагдсан'}</span>
              </td>
              <td class="p-3 whitespace-nowrap space-x-1">
                <button class="adm-edit-user bg-slate-200 dark:bg-slate-700 px-2.5 py-1 rounded-lg font-semibold" data-id="${u.id}">Засах</button>
                ${
                  Number(u.id) !== Number(state.user.id)
                    ? `
                  <button class="adm-toggle-user ${u.is_active === 1 ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'} px-2.5 py-1 rounded-lg font-semibold" data-id="${u.id}" data-active="${u.is_active}">
                    ${u.is_active === 1 ? 'Эрх хаах' : 'Эрх нээх'}
                  </button>
                  <button class="adm-del-user bg-rose-600 text-white px-2.5 py-1 rounded-lg font-semibold" data-id="${u.id}">Устгах</button>
                `
                    : ''
                }
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  if (editingUser) {
    document.getElementById('cancel-edit-user').onclick = () => {
      state.editingUserId = null;
      renderAdminUsersTab();
    };
  }

  document.getElementById('admin-user-form').onsubmit = async (e) => {
    e.preventDefault();
    const msg = document.getElementById('admin-user-msg');
    const payload = {
      full_name: document.getElementById('u-fullname').value,
      username: document.getElementById('u-username').value,
      role: document.getElementById('u-role').value,
      school: document.getElementById('u-school').value,
      degree: document.getElementById('u-degree').value,
      email: document.getElementById('u-email').value,
      phone: document.getElementById('u-phone').value
    };

    try {
      if (editingUser) {
        payload.new_password = document.getElementById('u-password').value;
        payload.is_active = editingUser.is_active;
        await api(`/api/admin/users/${editingUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        state.editingUserId = null;
        showToast('Багшийн мэдээлэл шинэчлэгдлээ');
      } else {
        payload.password = document.getElementById('u-password').value;
        await api('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        showToast('Шинэ багш нэмэгдлээ');
      }
      await refreshAllData();
      if (state.activeCategory === 'bagsh-nar') await selectCategory('bagsh-nar');
      await renderAdminUsersTab();
    } catch (err) {
      msg.innerHTML = `<div class="p-3 mb-3 rounded-xl bg-rose-100 text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  };

  container.querySelectorAll('.adm-edit-user').forEach((btn) => {
    btn.onclick = () => {
      state.editingUserId = btn.dataset.id;
      renderAdminUsersTab();
    };
  });

  container.querySelectorAll('.adm-toggle-user').forEach((btn) => {
    btn.onclick = async () => {
      const targetUser = users.find((u) => Number(u.id) === Number(btn.dataset.id));
      if (!targetUser) return;
      const nextActive = Number(btn.dataset.active) === 1 ? 0 : 1;
      await api(`/api/admin/users/${targetUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...targetUser, is_active: nextActive })
      });
      await refreshAllData();
      if (state.activeCategory === 'bagsh-nar') await selectCategory('bagsh-nar');
      await renderAdminUsersTab();
      showToast(nextActive === 1 ? 'Нэвтрэх эрх нээгдлээ' : 'Нэвтрэх эрх хаагдлаа');
    };
  });

  container.querySelectorAll('.adm-del-user').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Энэ багшийн бүртгэлийг устгах уу?')) return;
      await api(`/api/admin/users/${btn.dataset.id}`, { method: 'DELETE' });
      await refreshAllData();
      if (state.activeCategory === 'bagsh-nar') await selectCategory('bagsh-nar');
      await renderAdminUsersTab();
      showToast('Бүртгэл устгагдлаа');
    };
  });
}

function switchToolTab(tab) {
  const btnGen = document.getElementById('tab-btn-generator');
  const btnQuiz = document.getElementById('tab-btn-quiz');
  const toolGen = document.getElementById('tool-generator');
  const toolQuiz = document.getElementById('tool-quiz');

  if (tab === 'generator') {
    btnGen.className = 'text-sm font-bold px-4 py-2 rounded-xl bg-brand-600 text-white shadow transition-all flex items-center gap-2';
    btnQuiz.className = 'text-sm font-bold px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all flex items-center gap-2';
    toolGen.classList.remove('hidden');
    toolQuiz.classList.add('hidden');
  } else {
    btnQuiz.className = 'text-sm font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white shadow transition-all flex items-center gap-2';
    btnGen.className = 'text-sm font-bold px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all flex items-center gap-2';
    toolQuiz.classList.remove('hidden');
    toolGen.classList.add('hidden');
  }
}

function generateLessonPlan() {
  const grade = document.getElementById('plan-grade').value;
  const level = document.getElementById('plan-level').value;
  const skill = document.getElementById('plan-skill').value;
  const duration = document.getElementById('plan-duration').value;
  const topic = document.getElementById('plan-topic').value || 'General English Practice';

  const output = document.getElementById('plan-output');
  output.classList.remove('hidden');
  output.innerHTML = `
    <div class="flex items-center justify-between border-b border-slate-700 pb-3 mb-4">
      <div>
        <span class="text-[10px] uppercase font-bold text-brand-400 tracking-wider">Боловсруулсан Хичээлийн Төлөвлөгөө</span>
        <h3 class="text-lg font-bold text-white">${escapeHtml(topic)}</h3>
      </div>
      <button id="open-print-plan-btn" class="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow transition-all flex items-center gap-1">
        <i class="fa-solid fa-print"></i> Хэвлэх / PDF
      </button>
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-4 p-3 bg-slate-900/60 rounded-xl border border-slate-700">
      <div><span class="text-slate-400 block">Анги:</span> <strong class="text-white">${escapeHtml(grade)}</strong></div>
      <div><span class="text-slate-400 block">Түвшин:</span> <strong class="text-white">${escapeHtml(level)}</strong></div>
      <div><span class="text-slate-400 block">Чадвар:</span> <strong class="text-white">${escapeHtml(skill)}</strong></div>
      <div><span class="text-slate-400 block">Хугацаа:</span> <strong class="text-white">${escapeHtml(duration)}</strong></div>
    </div>
    <div class="space-y-3 text-xs leading-relaxed text-slate-300">
      <div>
        <h4 class="font-bold text-brand-400 uppercase tracking-wide text-[11px]">1. Хичээлийн Зорилго:</h4>
        <p class="mt-0.5">• Сурагчид "${escapeHtml(topic)}" сэдвийн хүрээнд шинэ үг хэллэгийг оновчтой ашиглаж сурна.</p>
        <p>• ${escapeHtml(skill)} чадвараа хөгжүүлэн бодит харилцаанд хэрэглэнэ.</p>
      </div>
      <div>
        <h4 class="font-bold text-brand-400 uppercase tracking-wide text-[11px]">2. Хичээлийн Явц (PPP Framework):</h4>
        <div class="space-y-2 mt-1">
          <div class="p-2.5 bg-slate-900/40 rounded-lg border border-slate-700/60">
            <span class="font-bold text-amber-300">A. Warm-up & Lead-in (5 мин):</span>
            <p>Сэдэвтэй холбоотой асуултаар сэдэл төрүүлж, түлхүүр үгсийг таамаглана.</p>
          </div>
          <div class="p-2.5 bg-slate-900/40 rounded-lg border border-slate-700/60">
            <span class="font-bold text-emerald-300">B. Presentation (10 мин):</span>
            <p>Дүрэм болон үгийн хэрэглээг жишээ өгүүлбэр дээр тайлбарлана.</p>
          </div>
          <div class="p-2.5 bg-slate-900/40 rounded-lg border border-slate-700/60">
            <span class="font-bold text-indigo-300">C. Practice (15 мин):</span>
            <p>Хосоор болон багаар ажиллах дасгал, ажлын хуудас гүйцэтгэнэ.</p>
          </div>
          <div class="p-2.5 bg-slate-900/40 rounded-lg border border-slate-700/60">
            <span class="font-bold text-rose-300">D. Production & Assessment (10 мин):</span>
            <p>Сурагчдын бүтээлийг дүгнэж, явцын үнэлгээ хийн гэрийн даалгавар өгнө.</p>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('open-print-plan-btn').onclick = () => {
    document.getElementById('printable-area').innerHTML = output.innerHTML;
    document.getElementById('printable-area-modal').classList.remove('hidden');
  };
  showToast('Хичээлийн төлөвлөгөө боловсруулагдлаа!');
}

function renderQuizQuestions() {
  const container = document.getElementById('quiz-questions-container');
  container.innerHTML = quizQuestions
    .map(
      (q) => `
    <div class="p-4 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-3">
      <h4 class="text-xs font-bold text-white">${escapeHtml(q.question)}</h4>
      <div class="space-y-1.5">
        ${q.options
          .map(
            (opt, i) => `
          <label class="flex items-center gap-2 p-2 rounded-xl bg-slate-900/50 hover:bg-slate-700/50 cursor-pointer text-xs text-slate-300 transition-colors">
            <input type="radio" name="quiz-q-${q.id}" value="${i}" class="quiz-radio accent-brand-500" data-qid="${q.id}" />
            <span>${escapeHtml(opt)}</span>
          </label>
        `
          )
          .join('')}
      </div>
      <div id="quiz-exp-${q.id}" class="hidden p-3 bg-indigo-950/60 border border-indigo-800/60 rounded-xl text-[11px] text-indigo-200 mt-2">
        <strong class="text-amber-300"><i class="fa-solid fa-lightbulb"></i> Тайлбар:</strong> ${escapeHtml(q.explanation)}
      </div>
    </div>
  `
    )
    .join('');

  container.querySelectorAll('.quiz-radio').forEach((input) => {
    input.onchange = () => {
      state.quizAnswers[input.dataset.qid] = Number(input.value);
    };
  });
}

function handleInstantSearch(query) {
  const dropdown = document.getElementById('search-dropdown');
  const q = query.trim().toLowerCase();
  if (q.length < 2) {
    dropdown.classList.add('hidden');
    return;
  }

  const matched = state.allPostsCache
    .filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.summary && p.summary.toLowerCase().includes(q)) ||
        getCategoryName(p.category_slug).toLowerCase().includes(q)
    )
    .slice(0, 6);

  if (matched.length === 0) {
    dropdown.innerHTML = `<div class="p-3 text-slate-400 text-center">Илэрц олдсонгүй</div>`;
  } else {
    dropdown.innerHTML = matched
      .map(
        (p) => `
      <div class="search-hit p-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/60 rounded-lg cursor-pointer border-b border-slate-100 dark:border-slate-700/40" data-id="${p.id}">
        <span class="text-[10px] bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300 px-1.5 py-0.5 rounded font-bold">${escapeHtml(getCategoryName(p.category_slug))}</span>
        <h5 class="font-bold text-slate-800 dark:text-white mt-1 line-clamp-1">${escapeHtml(p.title)}</h5>
      </div>
    `
      )
      .join('');
    dropdown.querySelectorAll('.search-hit').forEach((el) => {
      el.onclick = () => {
        dropdown.classList.add('hidden');
        openPostModal(el.dataset.id);
      };
    });
  }
  dropdown.classList.remove('hidden');
}

function openModal(title, bodyHtml, maxWidthClass = 'max-w-3xl') {
  const overlay = document.getElementById('main-modal');
  overlay.classList.remove('p-0');
  overlay.classList.add('p-4');
  const box = document.getElementById('main-modal-box');
  box.className = `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl ${maxWidthClass} w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl relative text-slate-800 dark:text-slate-100`;
  document.getElementById('main-modal-title').textContent = title;
  document.getElementById('main-modal-body').innerHTML = bodyHtml;
  overlay.classList.remove('hidden');
}

function closeModal() {
  pdfRenderToken++;
  const overlay = document.getElementById('main-modal');
  overlay.classList.remove('p-0');
  overlay.classList.add('p-4');
  overlay.classList.add('hidden');
}

// --- НЭВТРЭХ ДЭЛГЭЦИЙН ХЭСЭГ (AUTH GATE) ---
document.getElementById('gate-theme-btn').onclick = toggleDarkMode;

document.getElementById('gate-toggle-pw').onclick = () => {
  const input = document.getElementById('gate-password');
  const icon = document.querySelector('#gate-toggle-pw i');
  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'fa-regular fa-eye-slash text-sm';
  } else {
    input.type = 'password';
    icon.className = 'fa-regular fa-eye text-sm';
  }
};

document.getElementById('gate-login-form').onsubmit = async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('gate-login-error');
  const btn = document.getElementById('gate-submit-btn');
  errBox.innerHTML = '';
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Шалгаж байна...';

  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: document.getElementById('gate-username').value,
        password: document.getElementById('gate-password').value
      })
    });
    state.user = data.user;
    showPortalShell();
    await refreshAllData();
    renderQuizQuestions();
    updateBookmarkBadge();
    await selectCategory('home');
    showToast('Тавтай морил, ' + state.user.full_name + '!');
  } catch (err) {
    errBox.innerHTML = `<div class="p-3 mb-4 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">${escapeHtml(err.message)}</div>`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Нэвтрэх';
  }
};

// --- ДОТООД ПОРТАЛЫН ТОВЧНУУД ---
document.getElementById('main-modal-close').onclick = closeModal;
document.getElementById('main-modal').onclick = (e) => {
  if (e.target.id === 'main-modal') closeModal();
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-dd-wrap')) {
    document.querySelectorAll('.nav-dd-panel').forEach((p) => p.classList.add('hidden'));
  }
});

document.getElementById('theme-toggle-btn').onclick = toggleDarkMode;
document.getElementById('open-bookmarks-btn').onclick = openBookmarksModal;
document.getElementById('mobile-menu-btn').onclick = () => {
  document.getElementById('mobile-menu').classList.toggle('hidden');
};

document.getElementById('logo-home-btn').onclick = () => {
  state.searchQuery = '';
  document.getElementById('global-search-input').value = '';
  selectCategory('home');
};

document.querySelectorAll('.top-quick-nav, .footer-nav, .quick-link-item').forEach((el) => {
  el.onclick = () => {
    state.searchQuery = '';
    selectCategory(el.dataset.slug || el.dataset.navSlug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
});

document.getElementById('scroll-tools-btn').onclick = async () => {
  if (state.activeCategory !== 'home' || state.searchQuery) {
    state.searchQuery = '';
    await selectCategory('home');
  }
  document.getElementById('tools-section').scrollIntoView({ behavior: 'smooth' });
};

async function goToForum() {
  state.searchQuery = '';
  document.getElementById('global-search-input').value = '';
  await selectCategory('forum');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('scroll-forum-btn').onclick = goToForum;
document.getElementById('footer-forum-btn').onclick = goToForum;
document.getElementById('mobile-forum-btn').onclick = () => {
  document.getElementById('mobile-menu').classList.add('hidden');
  goToForum();
};

document.getElementById('hero-tools-cta').onclick = () => {
  document.getElementById('tools-section').scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('open-create-forum-btn').onclick = openCreateForumModal;

const searchInput = document.getElementById('global-search-input');
searchInput.oninput = (e) => handleInstantSearch(e.target.value);
searchInput.onkeydown = (e) => {
  if (e.key === 'Enter') {
    document.getElementById('search-dropdown').classList.add('hidden');
    state.searchQuery = searchInput.value.trim();
    const nonPostPages = new Set(['bagsh-nar', 'video-san', 'zurgiin-san', 'forum']);
    selectCategory(nonPostPages.has(state.activeCategory) ? 'home' : state.activeCategory);
  }
};

document.getElementById('mobile-search-input').onkeydown = (e) => {
  if (e.key === 'Enter') {
    document.getElementById('mobile-menu').classList.add('hidden');
    state.searchQuery = e.target.value.trim();
    selectCategory('home');
  }
};

document.getElementById('tab-btn-generator').onclick = () => switchToolTab('generator');
document.getElementById('tab-btn-quiz').onclick = () => switchToolTab('quiz');
document.getElementById('generate-plan-btn').onclick = generateLessonPlan;

document.getElementById('submit-quiz-btn').onclick = () => {
  let score = 0;
  quizQuestions.forEach((q) => {
    document.getElementById(`quiz-exp-${q.id}`).classList.remove('hidden');
    if (state.quizAnswers[q.id] === q.correct) score++;
  });
  document.getElementById('quiz-score-display').textContent = `${score} / ${quizQuestions.length}`;
  showToast(`Сорил дууслаа. Оноо: ${score}/${quizQuestions.length}`);
};

document.getElementById('reset-quiz-btn').onclick = () => {
  state.quizAnswers = {};
  renderQuizQuestions();
  document.getElementById('quiz-score-display').textContent = `0 / ${quizQuestions.length}`;
};

document.getElementById('print-now-btn').onclick = () => window.print();
document.getElementById('close-print-btn').onclick = () => {
  document.getElementById('printable-area-modal').classList.add('hidden');
};

init();