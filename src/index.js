/**
 * 얼마케어 (ulmacare.com) v2 — Cloudflare Workers + D1 실서비스 PWA
 * - 디자이너 v2 개선 반영: 넉넉한 헤드라인 줄간격, PC max-w-4xl 레이아웃,
 *   6대 인기 항목 원클릭 칩, 동네명 한 줄 자동완성 검색, 라이브 DB 카운터,
 *   가성비 신호등 필터, 최대 3곳 한눈에 비교함 모달, 원클릭 PWA 앱 설치
 */

const POPULAR_TABS = [
  { slug: 'dosu', label: '도수치료', kw: '도수치료', unit: '회', defaultQty: 10, maxQty: 20, presets: [1, 5, 10, 15] },
  { slug: 'mri', label: 'MRI 검사', kw: 'MRI', unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2, 3] },
  { slug: 'implant', label: '임플란트', kw: '임플란트', unit: '개', defaultQty: 2, maxQty: 8, presets: [1, 2, 4, 6] },
  { slug: 'shingles', label: '대상포진', kw: '대상포진', unit: '회', defaultQty: 2, maxQty: 4, presets: [1, 2] },
  { slug: 'flu', label: '독감(4가)', kw: '인플루엔자', unit: '명', defaultQty: 3, maxQty: 6, presets: [1, 2, 3, 4] },
  { slug: 'ultrasound', label: '초음파', kw: '초음파', unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2] },
];

function getGuideForItem(itemRow) {
  const nm = itemRow?.npay_kor_nm || '';
  const tab = POPULAR_TABS.find((t) => itemRow?.item_slug === t.slug || nm.includes(t.kw));
  return {
    summary: itemRow?.ai_summary || '건강보험심사평가원에 공개된 병원별 비급여 진료비 항목이에요.',
    tip: itemRow?.ai_tip || '추가 재료대나 검사 여부에 따라 최종 비용이 달라질 수 있으니 방문 전 병원에 확인하세요.',
    unit: itemRow?.unit || tab?.unit || '회',
    defaultQty: Number(itemRow?.default_qty) || tab?.defaultQty || 1,
    maxQty: tab?.maxQty || 10,
    presets: tab?.presets || [1, 3, 5, 10],
  };
}

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}

function escapeHtml(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const MANIFEST_JSON = JSON.stringify({
  name: '얼마케어 - 비급여 진료비 동네 최저가 & 총치료비 판독기',
  short_name: '얼마케어',
  start_url: '/',
  display: 'standalone',
  background_color: '#0F172A',
  theme_color: '#0F172A',
  description: '심평원 공식 데이터 기반 전국 비급여 진료비 동네 최저가 및 총치료비 비교 앱',
  icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
});

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient></defs>
  <rect width="192" height="192" rx="44" fill="url(#g)"/>
  <path d="M36 102h28l18-42 26 72 18-30h30" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const SW_JS = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});`;

function renderAppHtml({ seoTitle, seoDesc, seoUrl, initialRegion, initialItem }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:url" content="${escapeHtml(seoUrl)}" />
  <meta property="og:type" content="website" />
  <meta name="theme-color" content="#0F172A" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #F4F6F9; color: #191F28; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    input[type="range"] { -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; }
    input[type="range"]::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: #334155; }
    input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 999px; background: #3B82F6; border: 3px solid #fff; margin-top: -7px; }
  </style>
</head>
<body class="min-h-screen pb-28">

  <!-- Sticky Top Bar -->
  <header class="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-white/10">
    <div class="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
      <a href="/" class="flex items-center gap-2.5 min-w-0">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white flex items-center justify-center shrink-0 shadow-md">
          <i data-lucide="activity" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-extrabold text-lg tracking-tight text-white truncate">얼마케어</span>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-sky-300 border border-sky-400/30 shrink-0">ulmacare.com</span>
          </div>
          <p class="text-[11px] text-slate-400 leading-none mt-0.5 truncate">전국 비급여 진료비 동네 최저가 &amp; 총치료비 판독기</p>
        </div>
      </a>
      <button id="openInstallModalBtn" type="button"
        class="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 shrink-0 transition">
        <i data-lucide="smartphone" class="w-3.5 h-3.5"></i>
        <span>앱 설치</span>
      </button>
    </div>
  </header>

  <!-- Compact & Breathing Hero Banner -->
  <section class="relative overflow-hidden bg-gradient-to-b from-slate-950 via-blue-950 to-blue-900 text-white pt-6 pb-12 px-4">
    <div class="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl"></div>
    <div class="relative max-w-4xl mx-auto space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-sky-200">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          <span>심평원 공식 비급여 데이터 · 광고 없는 100% 중립 비교</span>
        </span>
        <span id="liveProofBadge" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
          실데이터 집계 중...
        </span>
      </div>

      <div class="space-y-2.5">
        <h1 class="text-2xl sm:text-[32px] font-extrabold tracking-tight leading-[1.45] text-white">
          <span class="block">같은 치료인데 병원마다</span>
          <span class="block mt-1">
            <span class="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 to-emerald-300">수십만 원씩 차이</span> 나는 이유, 1초 만에 확인하세요
          </span>
        </h1>
        <p class="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
          검색으로 바로 조회하고, 원하면 <strong class="text-white">원클릭 앱 설치(PWA)</strong>로 홈 화면에서 꺼내 쓰세요.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-0.5">
        <div class="rounded-2xl bg-white/[0.07] border border-white/10 px-3.5 py-2.5">
          <div class="text-xs font-bold text-emerald-300">총치료비 부담 큰 분</div>
          <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">도수 10회·임플란트 여러 개 총액과 절약액을 즉시 계산</p>
        </div>
        <div class="rounded-2xl bg-white/[0.07] border border-white/10 px-3.5 py-2.5">
          <div class="text-xs font-bold text-sky-300">광고·바가지 걱정되는 분</div>
          <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">병원 협찬 없이 심평원 공식 가격으로 신호등 판독</p>
        </div>
        <div class="rounded-2xl bg-white/[0.07] border border-white/10 px-3.5 py-2.5">
          <div class="text-xs font-bold text-amber-300">의학 용어가 어려운 분</div>
          <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">쉬운 1줄 풀이와 네이버 지도 후기까지 바로 연결</p>
        </div>
      </div>
    </div>
  </section>

  <main class="max-w-4xl mx-auto px-4 -mt-7 relative z-10 space-y-4">

    <!-- 1. Region & Popular 6-Item 1-Second Search Box -->
    <section class="bg-white rounded-2xl p-4 sm:p-5 shadow-lg shadow-slate-900/5 border border-slate-200/80 space-y-3.5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <i data-lucide="map-pin" class="w-4 h-4 text-blue-600"></i>
          <span>동네 &amp; 비급여 항목 1초 조회</span>
        </h2>
        <span class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
          심평원 공식 데이터 · 무료 조회
        </span>
      </div>

      <!-- Popular 6 Category Chips -->
      <div>
        <div class="text-[11px] font-semibold text-slate-500 mb-2">인기 비급여 카테고리</div>
        <div id="popularChips" class="flex flex-wrap gap-2"></div>
      </div>

      <!-- Quick 1-Line Region Search + Region & Detailed Item Selects -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div class="relative">
          <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
          <input id="quickRegionInput" type="text" autocomplete="off"
            placeholder="동네 검색 (예: 강동, 강남, 분당, 해운대)"
            class="w-full h-11 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500" />
          <div id="quickRegionDropdown"
            class="hidden absolute left-0 right-0 top-12 z-30 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden max-h-52 overflow-y-auto">
          </div>
        </div>
        <select id="regionSelect" aria-label="지역 선택"
          class="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-blue-500"></select>
        <select id="itemSelect" aria-label="세부 비급여 항목 선택"
          class="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-blue-500"></select>
      </div>
    </section>

    <!-- 2. AI 1-Line Plain Explanation + Price Distribution (2-Column on Desktop) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <section class="lg:col-span-5 bg-gradient-to-br from-blue-50 via-indigo-50/60 to-white rounded-2xl p-4 border border-blue-100 shadow-sm flex flex-col justify-center">
        <div class="flex items-start gap-3">
          <div class="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <i data-lucide="bot" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              <span class="text-[11px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">AI 1줄 쉽게 풀이</span>
              <span id="aiOfficialName" class="text-[11px] font-semibold text-slate-500 break-all"></span>
            </div>
            <p id="aiSummary" class="text-sm font-semibold text-slate-900 leading-relaxed"></p>
            <p id="aiTip" class="text-xs text-slate-600 mt-1.5 leading-relaxed"></p>
          </div>
        </div>
      </section>

      <section class="lg:col-span-7 bg-white rounded-2xl p-4 shadow-sm border border-slate-200/70 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 id="statsTitle" class="text-sm font-bold text-slate-900">시세 분포</h2>
            <p id="statsSubtitle" class="text-xs text-slate-500 mt-0.5"></p>
          </div>
          <div class="text-right shrink-0">
            <div class="text-[11px] text-slate-500">최저~최고 격차</div>
            <div id="priceSpread" class="text-sm font-extrabold text-rose-600 tabular-nums">-</div>
          </div>
        </div>
        <div class="pt-5 pb-1">
          <div class="relative h-3 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500">
            <div id="avgMarker" class="absolute -top-6 -translate-x-1/2 flex flex-col items-center transition-all" style="left:50%">
              <span id="avgMarkerLabel" class="text-[10px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">평균 -</span>
              <div class="w-0.5 h-3.5 bg-slate-900"></div>
            </div>
          </div>
          <div class="grid grid-cols-3 text-xs mt-2.5">
            <div><div class="text-[11px] text-slate-500">최저가</div><div id="minPriceVal" class="font-extrabold text-emerald-700 tabular-nums">-</div></div>
            <div class="text-center"><div class="text-[11px] text-slate-500">중간값</div><div id="medianPriceVal" class="font-bold text-slate-800 tabular-nums">-</div></div>
            <div class="text-right"><div class="text-[11px] text-slate-500">최고가</div><div id="maxPriceVal" class="font-extrabold text-rose-600 tabular-nums">-</div></div>
          </div>
        </div>
      </section>
    </div>

    <!-- 3. Total Treatment Cost Calculator -->
    <section class="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md space-y-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold">총치료비 자동 계산기</h2>
          <p class="text-[11px] text-slate-400">횟수·개수를 조절하면 아래 병원별 총치료비와 절약액이 실시간 반영돼요</p>
        </div>
        <div class="flex items-center gap-1.5 bg-slate-800 rounded-xl p-1 border border-slate-700">
          <button id="qtyMinusBtn" type="button" class="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 font-bold">-</button>
          <span id="qtyDisplay" class="min-w-[48px] text-center text-sm font-extrabold tabular-nums">1회</span>
          <button id="qtyPlusBtn" type="button" class="w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-500 font-bold">+</button>
        </div>
      </div>
      <div class="space-y-2">
        <input id="qtySlider" type="range" min="1" max="10" value="1" class="w-full" />
        <div id="qtyPresets" class="flex flex-wrap gap-1.5"></div>
      </div>
      <div class="grid grid-cols-3 gap-2.5">
        <div class="bg-slate-800 rounded-xl p-3"><div class="text-[11px] text-slate-400">평균 총액</div><div id="calcAvgTotal" class="text-sm sm:text-base font-bold tabular-nums mt-0.5">-</div></div>
        <div class="bg-slate-800 rounded-xl p-3 border border-emerald-500/40"><div class="text-[11px] text-emerald-300">최저 총액</div><div id="calcMinTotal" class="text-sm sm:text-base font-extrabold text-emerald-400 tabular-nums mt-0.5">-</div></div>
        <div class="bg-blue-600/20 rounded-xl p-3 border border-blue-400/40"><div class="text-[11px] text-blue-200">최대 절약액</div><div id="calcSaveTotal" class="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">-</div></div>
      </div>
    </section>

    <!-- 4. Traffic Light Filters & Hospital Cards -->
    <section class="space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" id="signalFilters">
          <button type="button" data-signal="all" class="signal-btn px-3 py-1.5 rounded-full text-xs font-bold bg-slate-900 text-white shrink-0">전체</button>
          <button type="button" data-signal="green" class="signal-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shrink-0">🟢 저렴 (-10%↓)</button>
          <button type="button" data-signal="yellow" class="signal-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shrink-0">🟡 평균 수준</button>
          <button type="button" data-signal="red" class="signal-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shrink-0">🔴 평균 초과</button>
        </div>
        <div class="flex items-center gap-2">
          <input id="hospitalSearch" type="text" placeholder="병원명 검색"
            class="h-8 px-3 text-xs rounded-lg bg-white border border-slate-200 focus:outline-none focus:border-blue-500 w-full sm:w-44" />
          <select id="sortSelect" aria-label="정렬"
            class="h-8 px-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 shrink-0">
            <option value="priceAsc">낮은 가격순</option>
            <option value="priceDesc">높은 가격순</option>
          </select>
        </div>
      </div>

      <div id="hospitalList" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="md:col-span-2 bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-500">데이터를 불러오는 중...</div>
      </div>
    </section>

    <!-- 5. HIRA Official Disclaimer Footer -->
    <footer class="bg-slate-100 rounded-2xl p-4 border border-slate-200 space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
      <div class="font-bold text-slate-800">데이터 출처 및 면책 안내</div>
      <p>본 정보는 <strong>건강보험심사평가원 비급여 진료비 공개 자료</strong> 기준이며, 실제 현장 진료비는 환자의 상태 및 추가 재료·검사·시술 여부에 따라 달라질 수 있으므로 <strong>정확한 최종 비용은 방문 전 병원에 직접 확인해 주세요.</strong></p>
      <div class="text-[10px] text-slate-400 pt-0.5">© 얼마케어 (ulmacare.com) · 공공저작물 제1유형 출처표시 · 비광고 100% 중립 가격 비교</div>
    </footer>
  </main>

  <!-- Sticky Compare Tray -->
  <div id="compareBar" class="hidden fixed bottom-3 left-0 right-0 z-40 px-4">
    <div class="max-w-4xl mx-auto bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-xl border border-slate-700 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs font-bold flex items-center gap-1.5">
          <span id="compareCount" class="w-5 h-5 rounded-full bg-blue-500 text-white text-[11px] flex items-center justify-center font-extrabold">0</span>
          <span>비교함에 담긴 병원</span>
        </div>
        <div id="compareNames" class="text-[11px] text-slate-400 truncate mt-0.5"></div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button id="clearCompareBtn" type="button" class="text-xs text-slate-400 hover:text-white px-2 py-1.5">초기화</button>
        <button id="openCompareBtn" type="button" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white">한눈에 비교</button>
      </div>
    </div>
  </div>

  <!-- Compare Modal -->
  <div id="compareModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-base font-extrabold text-slate-900">선택 병원 한눈에 비교</h3>
          <p id="compareModalSub" class="text-xs text-slate-500 mt-0.5"></p>
        </div>
        <button id="closeCompareBtn" type="button" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">✕</button>
      </div>
      <div id="compareModalBody" class="p-4 overflow-y-auto space-y-3"></div>
    </div>
  </div>

  <!-- PWA Install Modal -->
  <div id="installModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">얼마케어 앱 설치 (PWA)</h3>
        <button id="closeInstallModalBtn" type="button" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">✕</button>
      </div>
      <div class="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
        <div class="p-3 rounded-xl bg-blue-50 border border-blue-100"><strong>📱 안드로이드:</strong> 아래 설치 버튼을 누르거나 브라우저 메뉴(⋮) → <strong>앱 설치</strong></div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><strong>🍎 아이폰(Safari):</strong> 하단 공유(□↑) → <strong>홈 화면에 추가</strong></div>
        <button id="triggerPwaInstallBtn" type="button" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm">지금 바로 앱으로 설치하기</button>
      </div>
    </div>
  </div>

  <div id="toast" class="hidden fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg"></div>

  <script>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const INIT_REGION = ${JSON.stringify(initialRegion || '')};
    const INIT_ITEM = ${JSON.stringify(initialItem || '')};
    const POPULAR_TABS = ${JSON.stringify(POPULAR_TABS)};
    const state = {
      meta: null,
      activeCatSlug: 'all',
      region: INIT_REGION || 'ALL',
      item: INIT_ITEM || '',
      qty: 1,
      signalFilter: 'all',
      sortBy: 'priceAsc',
      searchQuery: '',
      compareIds: [],
      data: null,
    };

    const fmtWon = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR') + '원';
    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(window.__t);
      window.__t = setTimeout(() => t.classList.add('hidden'), 2000);
    }

    async function loadMeta() {
      const res = await fetch('/api/meta');
      const meta = await res.json();
      state.meta = meta;

      document.getElementById('liveProofBadge').textContent =
        '현재 ' + (meta.totals?.hospitals || 0).toLocaleString('ko-KR') + '개 병원 · ' +
        (meta.totals?.prices || 0).toLocaleString('ko-KR') + '건 실데이터 집계 중';

      const regionSel = document.getElementById('regionSelect');
      const regions = [{ region_slug: 'ALL', label: '수집된 전체 지역' }, ...meta.regions.map((r) => ({ region_slug: r.region_slug, label: r.sido_nm + ' ' + r.sggu_nm }))];
      regionSel.innerHTML = regions.map((r) => '<option value="' + r.region_slug + '">' + r.label + '</option>').join('');
      state.region = regions.some((r) => r.region_slug === state.region) ? state.region : 'ALL';
      regionSel.value = state.region;

      renderPopularChips();
      renderItemSelect();
      await loadPrices();
    }

    function renderPopularChips() {
      const items = state.meta?.items || [];
      const availableSlugs = new Set(items.map((i) => i.item_slug));
      const chips = [{ slug: 'all', label: '전체 항목' }, ...POPULAR_TABS.filter((t) => availableSlugs.has(t.slug))];
      const el = document.getElementById('popularChips');
      el.innerHTML = chips.map((c) => {
        const active = state.activeCatSlug === c.slug;
        return '<button type="button" data-cat="' + c.slug + '" class="px-3.5 py-2 rounded-xl text-xs font-bold border transition ' +
          (active ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100') + '">' +
          c.label + '</button>';
      }).join('');
      el.querySelectorAll('button[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.activeCatSlug = btn.getAttribute('data-cat');
          state.compareIds = [];
          renderPopularChips();
          renderItemSelect(true);
          loadPrices();
        });
      });
    }

    function renderItemSelect(pickFirst = false) {
      const items = state.meta?.items || [];
      const filtered = state.activeCatSlug === 'all' ? items : items.filter((i) => i.item_slug === state.activeCatSlug);
      const list = filtered.length ? filtered : items;
      const sel = document.getElementById('itemSelect');
      sel.innerHTML = list.map((it) => '<option value="' + it.npay_cd + '">' + (it.display_nm || it.npay_kor_nm) + '</option>').join('');
      if (pickFirst || !list.some((i) => i.npay_cd === state.item)) {
        state.item = list[0]?.npay_cd || '';
      }
      sel.value = state.item;
    }

    async function loadPrices() {
      if (!state.item) return;
      const res = await fetch('/api/prices?region=' + encodeURIComponent(state.region) + '&item=' + encodeURIComponent(state.item));
      state.data = await res.json();
      state.qty = state.data.guide.defaultQty || 1;
      state.compareIds = [];
      renderPrices();
    }

    function renderPrices() {
      const d = state.data;
      if (!d) return;
      const g = d.guide;
      document.getElementById('aiOfficialName').textContent = d.item ? (d.item.npay_kor_nm + ' [' + d.item.npay_cd + ']') : '';
      document.getElementById('aiSummary').textContent = g.summary;
      document.getElementById('aiTip').textContent = '💡 ' + g.tip;

      const s = d.stats;
      document.getElementById('statsTitle').textContent = (d.regionLabel || '전체 지역') + ' 시세 분포';
      document.getElementById('statsSubtitle').textContent = '심평원 실데이터 ' + d.hospitals.length + '개 병원 기준 · 1' + g.unit + ' 단가';
      document.getElementById('priceSpread').textContent = '최대 ' + fmtWon(s.max - s.min) + ' 차이';
      document.getElementById('minPriceVal').textContent = fmtWon(s.min);
      document.getElementById('medianPriceVal').textContent = fmtWon(s.median);
      document.getElementById('maxPriceVal').textContent = fmtWon(s.max);

      const avgPct = s.max === s.min ? 50 : Math.max(12, Math.min(88, ((s.avg - s.min) / (s.max - s.min)) * 100));
      document.getElementById('avgMarker').style.left = avgPct + '%';
      document.getElementById('avgMarkerLabel').textContent = '평균 ' + fmtWon(s.avg);

      const slider = document.getElementById('qtySlider');
      slider.max = String(g.maxQty || 10);
      slider.value = String(state.qty);
      document.getElementById('qtyDisplay').textContent = state.qty + g.unit;
      document.getElementById('calcAvgTotal').textContent = fmtWon(s.avg * state.qty);
      document.getElementById('calcMinTotal').textContent = fmtWon(s.min * state.qty);
      document.getElementById('calcSaveTotal').textContent = '-' + fmtWon((s.avg - s.min) * state.qty);

      const presetsEl = document.getElementById('qtyPresets');
      presetsEl.innerHTML = (g.presets || [1, 5, 10]).map((p) => {
        const active = p === state.qty;
        return '<button type="button" data-preset="' + p + '" class="px-2.5 py-1 rounded-lg text-[11px] font-bold ' +
          (active ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700') + '">' + p + g.unit + ' 기준</button>';
      }).join('');
      presetsEl.querySelectorAll('button[data-preset]').forEach((b) => {
        b.addEventListener('click', () => { state.qty = Number(b.getAttribute('data-preset')); renderPrices(); });
      });

      document.querySelectorAll('.signal-btn').forEach((btn) => {
        const sig = btn.getAttribute('data-signal');
        btn.className = sig === state.signalFilter
          ? 'signal-btn px-3 py-1.5 rounded-full text-xs font-bold bg-slate-900 text-white shrink-0'
          : 'signal-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shrink-0';
      });

      let enriched = d.hospitals.map((h) => {
        const diffPct = s.avg ? Math.round(((h.cur_amt - s.avg) / s.avg) * 100) : 0;
        const signal = diffPct <= -10 ? 'green' : diffPct >= 10 ? 'red' : 'yellow';
        const total = h.cur_amt * state.qty;
        const saveVsAvg = s.avg * state.qty - total;
        return { ...h, diffPct, signal, total, saveVsAvg };
      });

      let filtered = enriched.filter((h) => {
        if (state.signalFilter !== 'all' && h.signal !== state.signalFilter) return false;
        if (state.searchQuery.trim() && !h.yadm_nm.toLowerCase().includes(state.searchQuery.trim().toLowerCase())) return false;
        return true;
      });
      if (state.sortBy === 'priceDesc') filtered.sort((a, b) => b.cur_amt - a.cur_amt);
      else filtered.sort((a, b) => a.cur_amt - b.cur_amt);

      const listEl = document.getElementById('hospitalList');
      if (!filtered.length) {
        listEl.innerHTML = '<div class="md:col-span-2 bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-500">조건에 맞는 병원이 없습니다. 필터나 지역을 변경해 보세요.</div>';
      } else {
        listEl.innerHTML = filtered.map((h) => {
          const isCompared = state.compareIds.includes(h.ykiho);
          const badgeStyle = h.signal === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : h.signal === 'red' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200';
          const badgeText = h.signal === 'green' ? '평균 대비 ' + h.diffPct + '% 저렴' : h.signal === 'red' ? '평균 대비 +' + h.diffPct + '% 높음' : '평균 대비 ' + (h.diffPct >= 0 ? '+' : '') + h.diffPct + '%';
          const naverUrl = 'https://map.naver.com/p/search/' + encodeURIComponent((h.sggu_nm || '') + ' ' + h.yadm_nm);
          return '<article class="bg-white rounded-2xl p-4 shadow-sm border ' + (isCompared ? 'border-blue-500 ring-2 ring-blue-500/15' : 'border-slate-200/80') + ' flex flex-col justify-between gap-3">' +
            '<div class="flex items-start justify-between gap-3">' +
              '<div class="min-w-0">' +
                '<div class="flex flex-wrap items-center gap-1.5">' +
                  '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full border ' + badgeStyle + '">' + badgeText + '</span>' +
                  '<span class="text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">' + (h.cl_cd_nm || '병원') + '</span>' +
                '</div>' +
                '<h3 class="text-base font-extrabold text-slate-900 mt-1.5 truncate">' + h.yadm_nm + '</h3>' +
                '<div class="text-xs text-slate-500 mt-0.5">' + h.sido_nm + ' ' + h.sggu_nm + (h.yadm_npay_nm ? ' · ' + h.yadm_npay_nm : '') + '</div>' +
              '</div>' +
              '<div class="text-right shrink-0">' +
                '<div class="text-[11px] text-slate-500">1' + g.unit + ' 단가</div>' +
                '<div class="text-lg font-extrabold text-slate-900 tabular-nums">' + fmtWon(h.cur_amt) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">' +
              '<span class="text-slate-600 font-semibold">' + state.qty + g.unit + ' 예상 총치료비</span>' +
              '<div class="flex items-center gap-2">' +
                '<span class="font-extrabold text-blue-700 tabular-nums">' + fmtWon(h.total) + '</span>' +
                '<button type="button" data-compare="' + h.ykiho + '" class="px-2.5 py-1 rounded-lg text-[11px] font-bold ' + (isCompared ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700') + '">' + (isCompared ? '담김 ✓' : '+ 비교') + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="grid grid-cols-2 gap-2">' +
              '<a href="' + naverUrl + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">N 네이버 지도 후기</a>' +
              '<a href="https://search.naver.com/search.naver?query=' + encodeURIComponent(h.yadm_nm + ' 전화번호') + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold">병원 전화·정보</a>' +
            '</div>' +
          '</article>';
        }).join('');

        listEl.querySelectorAll('button[data-compare]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-compare');
            if (state.compareIds.includes(id)) state.compareIds = state.compareIds.filter((x) => x !== id);
            else if (state.compareIds.length >= 3) { showToast('최대 3개 병원까지 비교할 수 있어요.'); return; }
            else state.compareIds.push(id);
            renderPrices();
          });
        });
      }

      const bar = document.getElementById('compareBar');
      if (state.compareIds.length) {
        const picked = enriched.filter((h) => state.compareIds.includes(h.ykiho));
        document.getElementById('compareCount').textContent = String(picked.length);
        document.getElementById('compareNames').textContent = picked.map((p) => p.yadm_nm).join(' · ');
        bar.classList.remove('hidden');
      } else bar.classList.add('hidden');
      if (window.lucide) window.lucide.createIcons();
    }

    // Quick Region Autocomplete
    const quickInput = document.getElementById('quickRegionInput');
    const quickDropdown = document.getElementById('quickRegionDropdown');
    quickInput.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      if (!q || !state.meta) { quickDropdown.classList.add('hidden'); return; }
      const matches = state.meta.regions.filter((r) => (r.sido_nm + ' ' + r.sggu_nm).toLowerCase().includes(q)).slice(0, 6);
      quickDropdown.innerHTML = matches.length
        ? matches.map((m) => '<button type="button" data-rslug="' + m.region_slug + '" data-rlabel="' + m.sido_nm + ' ' + m.sggu_nm + '" class="w-full text-left px-3.5 py-2.5 text-xs hover:bg-blue-50 border-b border-slate-100 last:border-0 font-bold text-slate-800">' + m.sido_nm + ' ' + m.sggu_nm + '</button>').join('')
        : '<div class="px-3.5 py-2.5 text-xs text-slate-400">일치하는 수집 지역이 없습니다.</div>';
      quickDropdown.querySelectorAll('button[data-rslug]').forEach((b) => {
        b.addEventListener('click', () => {
          state.region = b.getAttribute('data-rslug');
          document.getElementById('regionSelect').value = state.region;
          quickInput.value = b.getAttribute('data-rlabel');
          quickDropdown.classList.add('hidden');
          loadPrices();
        });
      });
      quickDropdown.classList.remove('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!quickInput.contains(e.target) && !quickDropdown.contains(e.target)) quickDropdown.classList.add('hidden');
    });

    document.getElementById('regionSelect').addEventListener('change', (e) => { state.region = e.target.value; loadPrices(); });
    document.getElementById('itemSelect').addEventListener('change', (e) => { state.item = e.target.value; loadPrices(); });
    document.getElementById('qtyMinusBtn').addEventListener('click', () => { if (state.qty > 1) { state.qty--; renderPrices(); } });
    document.getElementById('qtyPlusBtn').addEventListener('click', () => { const m = state.data?.guide?.maxQty || 10; if (state.qty < m) { state.qty++; renderPrices(); } });
    document.getElementById('qtySlider').addEventListener('input', (e) => { state.qty = Number(e.target.value); renderPrices(); });
    document.querySelectorAll('.signal-btn').forEach((b) => b.addEventListener('click', () => { state.signalFilter = b.getAttribute('data-signal'); renderPrices(); }));
    document.getElementById('hospitalSearch').addEventListener('input', (e) => { state.searchQuery = e.target.value; renderPrices(); });
    document.getElementById('sortSelect').addEventListener('change', (e) => { state.sortBy = e.target.value; renderPrices(); });
    document.getElementById('clearCompareBtn').addEventListener('click', () => { state.compareIds = []; renderPrices(); });

    document.getElementById('openCompareBtn').addEventListener('click', () => {
      const d = state.data;
      if (!d) return;
      const g = d.guide;
      const picked = d.hospitals.filter((h) => state.compareIds.includes(h.ykiho)).sort((a, b) => a.cur_amt - b.cur_amt);
      if (!picked.length) return;
      const cheapest = picked[0].cur_amt * state.qty;
      document.getElementById('compareModalSub').textContent = (d.regionLabel || '전체') + ' · ' + state.qty + g.unit + ' 기준';
      document.getElementById('compareModalBody').innerHTML = picked.map((h, i) => {
        const tot = h.cur_amt * state.qty;
        return '<div class="p-3.5 rounded-2xl border ' + (i === 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200') + ' space-y-1">' +
          '<div class="flex items-center justify-between"><span class="font-extrabold text-sm">' + (i === 0 ? '🏆 ' : '') + h.yadm_nm + '</span><span class="font-extrabold text-blue-700 tabular-nums">' + fmtWon(tot) + '</span></div>' +
          '<div class="flex items-center justify-between text-xs text-slate-600"><span>1' + g.unit + ' ' + fmtWon(h.cur_amt) + ' · ' + h.sggu_nm + '</span><span class="font-bold ' + (i === 0 ? 'text-emerald-700' : 'text-rose-600') + '">' + (i === 0 ? '가장 저렴' : '+' + fmtWon(tot - cheapest)) + '</span></div>' +
        '</div>';
      }).join('');
      document.getElementById('compareModal').classList.remove('hidden');
    });
    document.getElementById('closeCompareBtn').addEventListener('click', () => document.getElementById('compareModal').classList.add('hidden'));

    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    const modal = document.getElementById('installModal');
    document.getElementById('openInstallModalBtn').addEventListener('click', () => modal.classList.remove('hidden'));
    document.getElementById('closeInstallModalBtn').addEventListener('click', () => modal.classList.add('hidden'));
    document.getElementById('triggerPwaInstallBtn').addEventListener('click', async () => {
      if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; }
      modal.classList.add('hidden');
    });

    if (window.lucide) window.lucide.createIcons();
    loadMeta();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/manifest.webmanifest') return new Response(MANIFEST_JSON, { headers: { 'content-type': 'application/manifest+json; charset=utf-8' } });
    if (path === '/icon.svg') return new Response(ICON_SVG, { headers: { 'content-type': 'image/svg+xml' } });
    if (path === '/sw.js') return new Response(SW_JS, { headers: { 'content-type': 'application/javascript; charset=utf-8' } });
    if (path === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nSitemap: https://ulmacare.com/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });

    if (path === '/sitemap.xml') {
      const { results } = await env.DB.prepare('SELECT region_slug, npay_cd FROM region_item_stats ORDER BY hosp_count DESC LIMIT 5000').all();
      const urls = (results || []).map((r) => `<url><loc>https://ulmacare.com/${r.region_slug}/${encodeURIComponent(r.npay_cd)}</loc></url>`);
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://ulmacare.com/</loc></url>${urls.join('')}</urlset>`, {
        headers: { 'content-type': 'application/xml; charset=utf-8' },
      });
    }

    if (path === '/api/meta') {
      const regionsRes = await env.DB.prepare('SELECT DISTINCT region_slug, sido_nm, sggu_nm FROM hospitals ORDER BY sido_nm, sggu_nm').all();
      const itemsRes = await env.DB.prepare('SELECT npay_cd, item_slug, npay_kor_nm, display_nm FROM items ORDER BY is_popular DESC, display_nm ASC').all();
      const hospCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM hospitals').first();
      const priceCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM prices').first();
      return jsonRes({
        regions: regionsRes.results || [],
        items: itemsRes.results || [],
        totals: { hospitals: hospCnt?.cnt || 0, prices: priceCnt?.cnt || 0 },
      });
    }

    if (path === '/api/prices') {
      const region = url.searchParams.get('region') || 'ALL';
      const itemCd = url.searchParams.get('item') || '';
      const itemRow = await env.DB.prepare('SELECT * FROM items WHERE npay_cd = ?').bind(itemCd).first();

      const hospRes = region === 'ALL'
        ? await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_nm, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd = ? ORDER BY p.cur_amt ASC LIMIT 120`
          ).bind(itemCd).all()
        : await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_nm, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd = ? AND h.region_slug = ? ORDER BY p.cur_amt ASC LIMIT 120`
          ).bind(itemCd, region).all();

      const hospitals = hospRes.results || [];
      const amts = hospitals.map((h) => Number(h.cur_amt)).filter((n) => n > 0).sort((a, b) => a - b);
      const min = amts.length ? amts[0] : 0;
      const max = amts.length ? amts[amts.length - 1] : 0;
      const avg = amts.length ? Math.round(amts.reduce((a, b) => a + b, 0) / amts.length) : 0;
      const median = amts.length ? amts[Math.floor(amts.length / 2)] : 0;
      const regionLabel = region === 'ALL' ? '수집된 전체 지역' : (hospitals[0] ? `${hospitals[0].sido_nm} ${hospitals[0].sggu_nm}` : region);

      return jsonRes({
        item: itemRow,
        regionLabel,
        guide: getGuideForItem(itemRow),
        stats: { min, median, avg, max },
        hospitals,
      });
    }

    const parts = path.split('/').filter(Boolean);
    const initialRegion = parts.length >= 2 ? parts[0] : 'ALL';
    const initialItem = parts.length >= 2 ? decodeURIComponent(parts[1]) : '';
    const seoTitle = '얼마케어 (ulmacare.com) · 전국 비급여 진료비 동네 최저가 & 총치료비 판독기';
    const seoDesc = '심평원 공식 데이터 기반 전국 비급여 진료비 동네 최저가, 가성비 신호등, 횟수별 총치료비 자동 계산기.';

    return new Response(
      renderAppHtml({ seoTitle, seoDesc, seoUrl: url.href, initialRegion, initialItem }),
      { headers: { 'content-type': 'text/html; charset=utf-8' } }
    );
  },
};
