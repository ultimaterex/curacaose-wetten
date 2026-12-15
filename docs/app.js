/**
 * Curaçaose Wetten - Single Page Application
 * Ultra-fast client-side reader with chunked DOM virtualization & in-memory search.
 */

// Pure inline SVGs for zero-cost instant rendering without icon engine DOM walks
const ICONS = {
  link: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  copy: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  arrowRight: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
};

const PAGE_SIZE = 50;

// Global State
const state = {
  laws: [],
  currentLawSlug: null,
  currentLawData: null,
  lawCache: {}, // In-memory cache: slug -> lawData
  readerPage: 0,
  searchIndex: null,
  miniSearch: null,
  isSearchLoaded: false,
  isSearchLoading: false,
  activeSearchQuery: '',
};

// DOM Elements
const el = {
  globalSearchInput: document.getElementById('global-search-input'),
  lawFilterInput: document.getElementById('law-filter-input'),
  lawsList: document.getElementById('laws-list'),
  lawsCountBadge: document.getElementById('laws-count-badge'),
  catalogCountLabel: document.getElementById('catalog-count-label'),
  homeLawsGrid: document.getElementById('home-laws-grid'),
  sidebar: document.getElementById('sidebar'),
  sidebarOverlay: document.getElementById('sidebar-overlay'),
  mobileMenuBtn: document.getElementById('mobile-menu-btn'),
  themeToggle: document.getElementById('theme-toggle'),
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message'),
  loadingSpinner: document.getElementById('loading-spinner'),
  
  // Views
  homeView: document.getElementById('home-view'),
  lawView: document.getElementById('law-view'),
  searchView: document.getElementById('search-view'),
  aboutView: document.getElementById('about-view'),

  // Reader elements
  readerBreadcrumb: document.getElementById('reader-breadcrumb'),
  readerLawTitle: document.getElementById('reader-law-title'),
  readerArticlesCount: document.getElementById('reader-articles-count'),
  readerSlugBadge: document.getElementById('reader-slug-badge'),
  readerArticlesContainer: document.getElementById('reader-articles-container'),
  readerTocDrawer: document.getElementById('reader-toc-drawer'),
  readerTocToggle: document.getElementById('reader-toc-toggle'),
  readerTocClose: document.getElementById('reader-toc-close'),
  readerTocLinks: document.getElementById('reader-toc-links'),

  // Pagination elements
  paginationTop: document.getElementById('reader-pagination-top'),
  paginationBottom: document.getElementById('reader-pagination-bottom'),
  pageInfoTop: document.getElementById('reader-page-info'),
  pageInfoBottom: document.getElementById('reader-page-info-2'),
  prevBtnTop: document.getElementById('reader-prev-btn'),
  nextBtnTop: document.getElementById('reader-next-btn'),
  prevBtnBottom: document.getElementById('reader-prev-btn-2'),
  nextBtnBottom: document.getElementById('reader-next-btn-2'),

  // Search View elements
  searchSummaryText: document.getElementById('search-summary-text'),
  searchLawFilter: document.getElementById('search-law-filter'),
  searchResultsList: document.getElementById('search-results-list'),
};

// -------------------------------------------------------------
// Initialization
// -------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  setupEventListeners();
  await loadLawsIndex();
  handleRouting();
  window.addEventListener('hashchange', handleRouting);
  
  // Load search index in background
  setTimeout(() => {
    loadSearchIndex();
  }, 250);
});

// -------------------------------------------------------------
// Theme Management (Bulletproof CSS Toggle)
// -------------------------------------------------------------
function initTheme() {
  const stored = localStorage.getItem('theme');
  if (stored === 'light' || (!stored && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches)) {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }
}

function toggleTheme() {
  // Prevent CSS transition thrashing and jank during theme switch
  const css = document.createElement('style');
  css.appendChild(
    document.createTextNode(
      '*, *::before, *::after { -webkit-transition: none !important; -moz-transition: none !important; -o-transition: none !important; -ms-transition: none !important; transition: none !important; }'
    )
  );
  document.head.appendChild(css);

  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');

  // Force reflow and remove style tag so hover states continue working normally
  window.getComputedStyle(css).opacity;
  document.head.removeChild(css);
}

// -------------------------------------------------------------
// Data Fetching
// -------------------------------------------------------------
async function loadLawsIndex() {
  try {
    const [res,relations]=await Promise.all([fetch('data/laws_index.json'),fetch('data/relations.json').then(r=>r.json()).catch(()=>null)]);
    state.relations=relations;
    if (!res.ok) throw new Error('Failed to load laws index');
    state.allLaws = (await res.json()).sort((a,b)=>Number(!!a.archive)-Number(!!b.archive));
    const category = document.querySelector('#category'), version = document.querySelector('#version');

    const more=document.querySelector('#more');
    let matches=[],n;
    const update=()=>{renderHomeLawsGrid(matches.slice(0,n));more.hidden=n>=matches.length};
    more.onclick=()=>{n+=60;update()};

    const filter = document.querySelector('#catalog-filter');
    category.onchange = version.onchange = filter.oninput = () => {
      matches = state.laws.filter(l => (!category.value||category.value===l.category)&&(!version.value||(version.value==='archive')===!!l.archive)&&fold([l.name,l.official_title,l.citation,l.slug].join(' ')).includes(fold(filter.value.trim())));
      n=60; update();
      el.catalogCountLabel.textContent = matches.length + ' publicaties';
    };
    const applySettings=()=>{
      state.laws=state.allLaws.filter(l=>archiveToggle.checked||!l.archive);
      version.hidden=!archiveToggle.checked;
      version.value='';
      const selected=category.value;
      category.length=1;
      const counts=new Map();
      for(const l of state.laws)counts.set(l.category,(counts.get(l.category)||0)+1);
      [...counts.keys()].sort((a,b)=>a.localeCompare(b,'nl')).forEach(c=>category.add(new Option(c+' ('+counts.get(c)+')',c)));
      if(counts.has(selected))category.value=selected;
      renderSidebarLaws(state.laws,el.lawFilterInput.value);
      filter.oninput();
      const previous=el.searchLawFilter.value;
      populateSearchLawFilter(state.laws);
      if(state.laws.some(l=>l.slug===previous))el.searchLawFilter.value=previous;
      el.lawsCountBadge.textContent=state.laws.length+' publicaties';
      document.querySelector('#settings-open').classList.toggle('includes-archive',archiveToggle.checked);
      showCoverage();
    };
    archiveToggle.checked=localStorage.getItem('cw.includeArchive')==='true';
    archiveToggle.onchange=()=>{
      localStorage.setItem('cw.includeArchive',String(archiveToggle.checked));
      applySettings();
      if(!archiveToggle.checked){
        document.querySelector('#archive-state').textContent='';
        if(location.hash.startsWith('#/law/cvdr'))location.hash='#/';
      }
      if(location.hash.startsWith('#/search'))openSearch(state.activeSearchQuery);
    };
    applySettings();
  } catch (err) {
    console.error('Error loading laws index:', err);
    if (el.lawsList) {
      el.lawsList.innerHTML = `<div class="p-4 text-xs text-rose-400">Failed to load laws. Please refresh.</div>`;
    }
  }
}

async function loadSearchIndex() {
  if (state.isSearchLoaded || state.isSearchLoading) return;
  state.isSearchLoading = true;

  try {
    const res = await fetch('data/search_index.json');
    if (!res.ok) throw new Error('Failed to fetch search index');
    const items = await res.json();

    state.miniSearch = new MiniSearch({
      processTerm: term => term.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),
      fields: ['title', 'chapter', 'law_name', 'text'],
      storeFields: ['id', 'title', 'slug', 'law_slug', 'law_name', 'chapter', 'text'],
      searchOptions: {
        boost: { title: 3, chapter: 1.5, law_name: 2, text: 1 },
        fuzzy: 0.2,
        prefix: true,
      }
    });

    await state.miniSearch.addAllAsync(items);
    state.isSearchLoaded = true;
    
    if (state.activeSearchQuery && !el.searchView.classList.contains('hidden')) {
      executeSearch(state.activeSearchQuery);
    }
  } catch (err) {
    console.warn('Search index initialization failed:', err); el.searchSummaryText.textContent = 'Zoekindex niet beschikbaar. Probeer opnieuw.';
  } finally {
    state.isSearchLoading = false;
  }
}

// -------------------------------------------------------------
// UI Rendering - Sidebar & Catalog
// -------------------------------------------------------------

const topics=[
  ['Arbeidsvoorwaarden overheid',/inkorting arbeidsvoorwaarden|vakantie-uitkering|vakantie en vrijstelling/],
  ['Arbeidsovereenkomst',/boek 7a.*(?:arbeidsovereenkomst|zwangerschap)/],
  ['Loon en indexering',/minimumlo|indexering (?:van )?lonen|minimumjeugdlo/],
  ['Arbeid vreemdelingen',/arbeid vreemdelingen|tewerkstelling.*vreemdeling|tewerkstellingsvergunning/],
  ['Uitzendwerk',/ter beschikking stellen (?:van )?arbeidskrachten|uitzendwezen/],
  ['Ontslag en cessantia',/cessantia|beeindiging arbeidsovereenkomsten/],
  ['Veiligheid op het werk',/veiligheids(?:landsverordening|besluit)/],
  ['Arbeidsvrede en geschillen',/arbeidsvrede|arbeidsgeschillen/],
  ['Arbeidstijden en verlof',/arbeidsregeling|arbeidsbesluit|vakantieregeling/],
  ['Havenarbeid',/stuwadoor/],
  ['Burgerlijk Wetboek',/^burgerlijk wetboek boek/],
  ['Scheepvaart en havens',/scheep|schip|schepen|haven|zeevar|bemanning|binnenvaart/],
  ['Luchtvaart',/luchtvaart|luchtvaartuig/],
  ['Telecommunicatie',/telecommunicatie|radio|omroep|telegraaf/],
  ['Verzekeringen',/verzekering|verzekeraar/],
  ['Pensioen',/pensioen/],
  ['Geneesmiddelen',/geneesmiddel|apothe/],
  ['Onderwijs en examens',/onderwijs|examens?|scholen/],
  ['Kansspelen',/loterij|lotto|kansspel|casino/],
  ['Banken en effecten',/effecten|bankwezen|kredietwezen|trustwezen/]
];
const sideMode=document.querySelector('#by-subject'),alphaMode=document.querySelector('#by-name');
const collapse=document.querySelector('#collapse-laws');
let grouped=localStorage.getItem('cw.sidebar')!=='az';
const expanded=new Set(JSON.parse(localStorage.getItem('cw.expanded')||'[]'));
const collator=new Intl.Collator('nl',{numeric:true,sensitivity:'base'});
const byName=(a,b)=>collator.compare(a.name,b.name)||Number(!!a.archive)-Number(!!b.archive)||collator.compare(b.slug,a.slug);
function rememberGroups(){localStorage.setItem('cw.expanded',JSON.stringify([...expanded]))}
function changeMode(value){
  if(!state.laws)return;
  grouped=value;
  localStorage.setItem('cw.sidebar',value?'group':'az');
  renderSidebarLaws(state.laws,el.lawFilterInput.value);
}
sideMode.onclick=()=>changeMode(true);
alphaMode.onclick=()=>changeMode(false);
collapse.onclick=()=>{
  expanded.clear();rememberGroups();
  el.lawsList.querySelectorAll('details').forEach(d=>d.open=false);
  el.lawsList.scrollTop=0;
};
function renderSidebarLaws(laws, filterText=''){
  const list=el.lawsList;
  if(!list)return;
  const query=fold(filterText.trim()),terms=query.split(/\s+/);
  sideMode.setAttribute('aria-pressed',grouped);
  alphaMode.setAttribute('aria-pressed',!grouped);
  collapse.hidden=!grouped;
  const categories=new Map(),family=new Map();
  for(const l of laws)if(!l.archive&&l.category!=='Overig')family.set(fold(l.name),l.category);
  const hits=[];
  for(const l of laws){
    const name=fold(l.name);
    const category=l.category==='Overig'?family.get(name)||l.category:l.category;
    const topic=topics.find(([,pattern])=>pattern.test(name))?.[0]||'';
    const key=fold([l.name,l.official_title,l.slug,l.citation,l.category,category,topic].join(' '));
    if(!terms.every(t=>key.includes(t)))continue;
    hits.push(l);
    if(!categories.has(category))categories.set(category,new Map());
    const groups=categories.get(category);
    if(!groups.has(topic))groups.set(topic,[]);
    groups.get(topic).push(l);
  }
  const item=l=>`<a class="law-nav-item" href="#/law/${l.slug}" data-slug="${l.slug}" title="${escapeHtml(l.name)}" ${l.slug===state.currentLawSlug?'aria-current="page"':''}>
    <span>${escapeHtml(l.name)}</span><small>${escapeHtml(l.citation)}${l.status?.startsWith('Ingetrokken')?' · Ingetrokken':''}</small></a>`;
  const group=(name,rows,content,parent='')=>{
    const key=parent?parent+'/'+name:name;
    const active=rows.some(l=>l.slug===state.currentLawSlug);
    return `<details data-key="${escapeHtml(key)}" ${query||active||expanded.has(key)?'open':''}>
      <summary><span>${escapeHtml(name)}</span><small>${rows.length}</small></summary>${content}</details>`;
  };
  const flat=rows=>rows.sort(byName).map(item).join('');
  const section=([name,groups])=>{
    const all=[...groups.values()].flat();
    const singles=[],clusters=[];
    for(const [label,rows] of groups){
      if(!label||rows.length<2||rows.length===all.length)singles.push(...rows);
      else clusters.push([label,rows]);
    }
    const content=clusters.sort(([a],[b])=>collator.compare(a,b))
      .map(([label,rows])=>group(label,rows,flat(rows),name)).join('')+flat(singles);
    return group(name,all,content);
  };
  list.innerHTML=!hits.length?'<p class="p-4 text-xs">Geen resultaten.</p>':grouped?
    [...categories].sort(([a],[b])=>collator.compare(a,b)).map(section).join(''):flat(hits);
  list.querySelectorAll('details').forEach(d=>{
    const initial=d.open;
    let last=initial;
    d.ontoggle=()=>{
      if(query||d.open===last)return;
      last=d.open;
      if(d.open)expanded.add(d.dataset.key);else expanded.delete(d.dataset.key);
      rememberGroups();
    };
  });
  if(query)list.scrollTop=0;
  else list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  el.lawsCountBadge.textContent=query?hits.length+' van '+laws.length+' publicaties':laws.length+' publicaties';
}

function renderHomeLawsGrid(laws) {
  if (!el.homeLawsGrid) return;

  el.homeLawsGrid.innerHTML = laws.map(l => {
    return `
      <a 
        href="#/law/${l.slug}" 
        class="group block p-5 bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-xl hover:border-zinc-400 dark:hover:border-zinc-600 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="space-y-1 flex-1">
            <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
              ${escapeHtml(l.name)}
            </h3>
            <p class="text-xs text-zinc-400 dark:text-zinc-500 font-mono">${escapeHtml(l.citation)}${l.status?.startsWith('Ingetrokken')?' · Ingetrokken':''}</p>
          </div>
          <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 shrink-0">
            ${l.article_count} delen
          </span>
        </div>
        <div class="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors">
          <span>${escapeHtml(l.category)}</span>
          <span class="group-hover:translate-x-1 transition-transform inline-flex">${ICONS.arrowRight}</span>
        </div>
      </a>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function populateSearchLawFilter(laws) {
  if (!el.searchLawFilter) return;
  const options = ['<option value="">Alle publicaties</option>'];
  laws.forEach(l => {
    options.push(`<option value="${l.slug}">${escapeHtml(l.name)} · ${escapeHtml(l.citation)}</option>`);
  });
  el.searchLawFilter.innerHTML = options.join('');
}

// -------------------------------------------------------------
// Law Reader View (Ultra Fast Chunked Rendering)
// -------------------------------------------------------------
async function openLaw(slug, targetArticleId = null) {
  if (!state.allLaws.some(l => l.slug === slug)) { location.hash = '#/'; return; }
  state.currentLawSlug = slug;
  renderSidebarLaws(state.laws, el.lawFilterInput.value);
  closeSidebar();

  let data = state.lawCache[slug];
  if (!data) {
    setLoading(true);
    try {
      const res = await fetch(`data/laws/${slug}.json`);
      if (!res.ok) throw new Error('Law not found');
      data = await res.json();
      state.lawCache[slug] = data; // In-memory cache
    } catch (err) {
      console.error('Error opening law:', err);
      el.readerArticlesContainer.innerHTML = `
        <div class="p-8 text-center bg-white dark:bg-[#18181b] rounded-xl border border-rose-500/30 text-rose-500 dark:text-rose-400">
          Failed to load law content. Please return to the <a href="#/" class="underline font-semibold">catalog</a>.
        </div>
      `;
      setLoading(false);
      showView('law');
      return;
    }
  }

  if(state.currentLawSlug!==slug)return;
  state.currentLawData = data;
  setLoading(false);

  // If a target article was provided, calculate its page
  let targetPage = 0;
  if (targetArticleId) {
    const rawId = targetArticleId.replace('art-', '');
    const foundIdx = data.articles.findIndex(a => String(a.id) === rawId);
    if (foundIdx !== -1) {
      targetPage = Math.floor(foundIdx / PAGE_SIZE);
    }
  }

  state.readerPage = targetPage;
  renderLawReaderPage(data, state.readerPage);
  showView('law');

  if (targetArticleId) {
    requestAnimationFrame(() => {
      scrollToArticle(targetArticleId);
    });
  } else {
    document.getElementById('main-content').scrollTop = 0;
  }
}

function renderLawReaderPage(data, pageNum) {
  const meta = data.law_info;
  const articles = data.articles;
  const totalArticles = articles.length;

  el.readerBreadcrumb.textContent = meta.name;
  el.readerLawTitle.textContent = meta.name;
  el.readerArticlesCount.textContent = `${totalArticles} onderdelen`;
  el.readerSlugBadge.innerHTML = '<a class="underline" target="_blank" rel="noopener"> </a>';
  const pdf = el.readerSlugBadge.firstElementChild;
  pdf.href = meta.source;
  pdf.textContent = meta.citation + (meta.archive||meta.portal||meta.editorial?' ↗ Bron':' ↗ PDF');
  const note=document.querySelector('.notice');
  note.textContent=meta.status+' ';
  if(meta.klapper_chapter)note.append('Klapper · hoofdstuk '+meta.klapper_chapter+'. ');
  if(meta.pdf)note.insertAdjacentHTML('beforeend',`<a class="underline" href="${escapeHtml(meta.pdf)}" target="_blank" rel="noopener">${meta.editorial?"Wijzigingswet (PDF)":"Officiële PDF"} ↗</a> `);
  if(meta.register_info)note.insertAdjacentHTML('beforeend',`<details><summary>Gegevens uit het register</summary>${Object.entries(meta.register_info).map(([k,v])=>'<p><strong>'+escapeHtml(k)+'</strong> · '+escapeHtml(v)+'</p>').join('')}</details>`);
  if(meta.evidence)note.insertAdjacentHTML('beforeend',`<a class="underline" href="${meta.evidence}">Klapper ↗</a>`);

  renderEvidence(note,meta);

  // Build Inhoudsopgave with quick jump links
  const tocItems=[];
  let prev=[];
  for(const a of articles){
    const path=a.path||[];
    path.forEach((name,i)=>{if(name!==prev[i])tocItems.push({name,type:'book',id:'art-'+a.id})});
    tocItems.push({name:a.title,id:'art-'+a.id});prev=path;
  }
  if (tocItems.length > 0) {
    el.readerTocLinks.innerHTML = tocItems.map(item => `
      <a 
        href="#/law/${meta.slug}/${item.id}" 
        class="block px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white truncate transition-colors ${item.type === 'book' ? 'font-bold pl-2.5 text-zinc-900 dark:text-zinc-100' : 'pl-5 text-zinc-600 dark:text-zinc-400'}"
      >
        ${escapeHtml(item.name)}
      </a>
    `).join('');
    el.readerTocLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        el.readerTocDrawer.classList.add('hidden');
      });
    });
  } else {
    el.readerTocLinks.innerHTML = `<div class="p-3 text-xs text-zinc-500 dark:text-zinc-400">Sequential articles without sub-chapters.</div>`;
  }

  // Calculate slice
  const startIdx = pageNum * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, totalArticles);
  const currentBatch = articles.slice(startIdx, endIdx);

  // Update Pagination Controls
  const needsPagination = totalArticles > PAGE_SIZE;
  if (needsPagination) {
    const pageText = `Onderdelen ${startIdx + 1} – ${endIdx} van ${totalArticles}`;
    el.pageInfoTop.textContent = pageText;
    el.pageInfoBottom.textContent = pageText;

    const isFirst = pageNum === 0;
    const isLast = endIdx >= totalArticles;

    el.prevBtnTop.disabled = isFirst;
    el.prevBtnBottom.disabled = isFirst;
    el.nextBtnTop.disabled = isLast;
    el.nextBtnBottom.disabled = isLast;

    el.paginationTop.classList.remove('hidden');
    el.paginationBottom.classList.remove('hidden');
  } else {
    el.paginationTop.classList.add('hidden');
    el.paginationBottom.classList.add('hidden');
  }

  // Render ONLY this page's 50 articles (instant in <3ms!)
  let lastPath=[];
  const htmlChunks=[];
  for(const art of currentBatch){
    const path=art.path||[];
    path.forEach((heading,i)=>{
      if(heading!==lastPath[i])htmlChunks.push(`<h3 class="heading depth-${i}">${escapeHtml(heading)}</h3>`);
    });
    lastPath=path;
    if(art.heading_only){
      htmlChunks.push(`<h3 class="heading" id="art-${art.id}">${escapeHtml(art.title)} <small>· Zonder aparte tekst in de bronextractie</small></h3>`);
      continue;
    }
    const formattedText = (art.amendment?`<a class="underline text-sm" href="#/law/pb-2012-24/art-pb-2012-24-p1">P.B. 2012, no. 24 · art. I (${escapeHtml(art.amendment)}) ↗</a>`:'')+formatLegalText(art.text);

    // Article Card with muted zinc styling and micro-interactions
    htmlChunks.push(`
      <article 
        id="art-${art.id}" 
        class="article-card bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-7 shadow-sm transition-all duration-200 hover:border-zinc-300 dark:hover:border-zinc-700"
        data-article-id="${art.id}"
      >
        <div class="flex items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-bold text-zinc-400 dark:text-zinc-500">§</span>
            <h4 class="text-base font-bold text-zinc-900 dark:text-white tracking-tight">${escapeHtml(art.title)} ${art.page?`<a class="pdf-page" target="_blank" rel="noopener" href="${escapeHtml(meta.source)}#page=${art.page}">PDF p. ${art.page} ↗</a>`:""}</h4>
          </div>
          
          <div class="flex items-center gap-1">
            <button 
              class="copy-link-btn p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all active:scale-95" 
              title="Kopieer link"
              data-link="#/law/${meta.slug}/art-${art.id}"
            >
              ${ICONS.link}
            </button>
            <button 
              class="copy-text-btn p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all active:scale-95" 
              title="Kopieer tekst en bron"
              data-text="${encodeURIComponent(art.text)}"
              data-cite="${encodeURIComponent(`${art.title}, ${meta.name} (${meta.citation}, Curaçao)`)}"
            >
              ${ICONS.copy}
            </button>
            <button 
              class="copy-ai-btn p-1.5 text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all active:scale-95" 
              title="Kopieer context voor AI"
              data-title="${escapeHtml(art.title)}"
              data-law="${escapeHtml(meta.name)}"
              data-cite="${escapeHtml(`${art.title}, ${meta.name} (${meta.citation}, Curaçao)`)}"
              data-url="https://ultimaterex.github.io/curacaose-wetten/#/law/${meta.slug}/art-${art.id}"
              data-text="${encodeURIComponent(art.text)}"
            >
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>
            </button>
          </div>
        </div>

        <div class="legal-text text-zinc-800 dark:text-zinc-200 pt-4 leading-relaxed">
          ${formattedText}
        </div>
      </article>
    `);
  }

  el.readerArticlesContainer.innerHTML = htmlChunks.join('');
  attachArticleActions();
}

function changePage(delta) {
  if (!state.currentLawData) return;
  const totalPages = Math.ceil(state.currentLawData.articles.length / PAGE_SIZE);
  const newPage = state.readerPage + delta;
  if (newPage >= 0 && newPage < totalPages) {
    state.readerPage = newPage;
    renderLawReaderPage(state.currentLawData, state.readerPage);
    document.getElementById('main-content').scrollTop = 0;
  }
}

const REGEX_LIST_DASH = /\n- /g;
const REGEX_LIST_NUMS = /\n([0-9]+\.|\([a-z]\)|[a-z]\.)\s+/g;

function formatLegalText(rawText) {
  if (!rawText) return '<p class="italic text-zinc-400 dark:text-zinc-500">Geen tekst beschikbaar.</p>';

  const paragraphs = rawText.split(/\n{2,}/);
  const out = [];
  for (let i = 0; i < paragraphs.length; i++) {
    let clean = escapeHtml(paragraphs[i].trim());
    clean = clean.replace(REGEX_LIST_DASH, '<br/>&bull; ');
    clean = clean.replace(REGEX_LIST_NUMS, '<span class="legal-subclause"><span class="font-semibold text-zinc-900 dark:text-zinc-100">$1</span> ');
    out.push(`<p class="mb-3">${clean}</p>`);
  }
  return out.join('');
}

function attachArticleActions() {
  document.querySelectorAll('.copy-link-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const relative = btn.getAttribute('data-link');
      const fullUrl = `${window.location.origin}${window.location.pathname}${relative}`;
      navigator.clipboard.writeText(fullUrl);
      showToast('Link gekopieerd');
    });
  });

  document.querySelectorAll('.copy-text-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const text = decodeURIComponent(btn.getAttribute('data-text'));
      const cite = decodeURIComponent(btn.getAttribute('data-cite'));
      navigator.clipboard.writeText(`${cite}\n\n${text}`);
      showToast('Tekst en bron gekopieerd');
    });
  });

  document.querySelectorAll('.copy-ai-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const title = btn.getAttribute('data-title');
      const law = btn.getAttribute('data-law');
      const cite = btn.getAttribute('data-cite');
      const url = btn.getAttribute('data-url');
      const text = decodeURIComponent(btn.getAttribute('data-text'));

      const aiPromptContext = `### [Curaçao Statute Reference]\n- **Provision:** ${title}\n- **Legislation:** ${law}\n- **Citation:** ${cite}\n- **Direct Link:** ${url}\n\n\`\`\`text\n${text}\n\`\`\``;
      navigator.clipboard.writeText(aiPromptContext);
      showToast('Context gekopieerd');
    });
  });
}

function scrollToArticle(targetId) {
  const target = document.getElementById(targetId);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.classList.add('targeted-article');
    setTimeout(() => {
      target.classList.remove('targeted-article');
    }, 2800);
  }
}

// -------------------------------------------------------------
// Search Engine & Search View
// -------------------------------------------------------------
async function openSearch(query) {
  state.activeSearchQuery = query;
  if (el.globalSearchInput.value !== query) {
    el.globalSearchInput.value = query;
  }

  showView('search');
  if(archiveToggle.checked)loadArchive();

  if (!state.isSearchLoaded) loadSearchIndex();

  executeSearch(query);
}

function executeSearch(query,limit=40) {
  const more=document.querySelector("#more-results"); more.hidden=true;
  if (!state.isSearchLoaded) {
    el.searchSummaryText.textContent = state.isSearchLoading ? 'Zoekindex laden…' : 'Laden mislukt. Probeer opnieuw.';
    el.searchResultsList.replaceChildren();
    return;
  }
  if (!state.miniSearch || !query.trim()) {
    el.searchResultsList.innerHTML = `<div class="p-8 text-center text-zinc-400 dark:text-zinc-500">Voer een zoekterm in.</div>`;
    return;
  }

  const lawFilter = el.searchLawFilter.value;
  let results = state.miniSearch.search(query, {
    filter: lawFilter ? (result) => result.law_slug === lawFilter : undefined
  });

  if(archiveToggle.checked && archiveRows){
    const words=fold(query.trim()).split(/\s+/);
    const historical=archiveRows.filter(a=>(!lawFilter||a.law_slug===lawFilter)&&words.every(w=>a.key.includes(w)));
    results=results.concat(historical);
  }
  const displayResults=results.slice(0,limit);
  more.hidden=limit>=results.length;
  more.onclick=()=>executeSearch(query,limit+40);
  el.searchSummaryText.textContent = `${results.length} resultaten voor “${query}”${results.length>limit?' · '+limit+' getoond':''}`;

  if (displayResults.length === 0) {
    el.searchResultsList.innerHTML = `
      <div class="p-12 text-center bg-white dark:bg-[#18181b] rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2 shadow-xs">
        <h3 class="text-sm font-semibold text-zinc-800 dark:text-zinc-200">Geen resultaten</h3>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">Pas je zoekopdracht aan of verwijder het filter.</p>
      </div>
    `;
    return;
  }

  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);

  el.searchResultsList.innerHTML = displayResults.map(res => {
    const snippet = buildHighlightedSnippet(res.text, queryTerms);
    return `
      <div class="p-5 bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-xl hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200 space-y-2 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-semibold text-zinc-900 dark:text-zinc-100">${escapeHtml(res.law_name)}</span>
          <span class="text-zinc-400 dark:text-zinc-500 font-mono text-[11px]">${escapeHtml(res.chapter || '')}</span>
        </div>

        <h3 class="text-base font-bold text-zinc-900 dark:text-white">
          <a href="#/law/${res.law_slug}/art-${res.id}" class="hover:text-zinc-950 dark:hover:text-white transition-colors">
            ${escapeHtml(res.title)}
          </a>
        </h3>

        <div class="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans bg-zinc-50 dark:bg-zinc-900/60 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800/60">
          ${snippet}
        </div>

        <div class="pt-1 flex items-center justify-end">
          <a href="#/law/${res.law_slug}/art-${res.id}" class="text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline inline-flex items-center gap-1">
            Lees in context <span class="inline-flex">${ICONS.arrowRight}</span>
          </a>
        </div>
      </div>
    `;
  }).join('');
}

function buildHighlightedSnippet(text, terms) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ');

  let firstIdx = -1;
  for (let i = 0; i < terms.length; i++) {
    const idx = clean.toLowerCase().indexOf(terms[i]);
    if (idx !== -1 && (firstIdx === -1 || idx < firstIdx)) {
      firstIdx = idx;
    }
  }

  let start = 0;
  if (firstIdx > 50) {
    start = firstIdx - 50;
  }
  let excerpt = clean.substring(start, start + 280);
  if (start > 0) excerpt = '...' + excerpt;
  if (start + 280 < clean.length) excerpt = excerpt + '...';

  let escaped = escapeHtml(excerpt);
  for (let i = 0; i < terms.length; i++) {
    const reg = new RegExp(`(${escapeRegex(terms[i])})`, 'gi');
    escaped = escaped.replace(reg, '<mark class="search-highlight">$1</mark>');
  }

  return escaped;
}

// -------------------------------------------------------------
// Router & State Transitions
// -------------------------------------------------------------
function handleRouting() {
  const hash = window.location.hash || '#/';
  
  if (hash === '#/' || hash === '#' || hash === '') {
    el.globalSearchInput.value='';
    showView('home');
    state.currentLawSlug = null;
    renderSidebarLaws(state.laws, el.lawFilterInput.value);
  } else if (hash.startsWith('#/law/')) {
    const parts = hash.replace('#/law/', '').split('/');
    const slug = parts[0];
    const targetArticle = parts[1] || null;
    openLaw(slug, targetArticle);
  } else if (hash.startsWith('#/search')) {
    const urlParams = new URLSearchParams(hash.split('?')[1] || '');
    const q = urlParams.get('q') || '';
    openSearch(q);
  } else if (hash === '#/about') {
    showView('about');
  }
}

function showView(viewName) {
  el.homeView.classList.add('hidden');
  el.lawView.classList.add('hidden');
  el.searchView.classList.add('hidden');
  el.aboutView.classList.add('hidden');
  el.loadingSpinner.classList.add('hidden');

  let target = null;
  if (viewName === 'home') target = el.homeView;
  if (viewName === 'law') target = el.lawView;
  if (viewName === 'search') target = el.searchView;
  if (viewName === 'about') target = el.aboutView;

  if (target) {
    target.classList.remove('hidden');
    target.classList.remove('animate-view-fade');
    void target.offsetWidth; // trigger reflow for smooth animation
    target.classList.add('animate-view-fade');
  }

  document.getElementById('main-content').scrollTop = 0;
}

function setLoading(isLoading) {
  if (isLoading) {
    el.homeView.classList.add('hidden');
    el.lawView.classList.add('hidden');
    el.searchView.classList.add('hidden');
    el.aboutView.classList.add('hidden');
    el.loadingSpinner.classList.remove('hidden');
  } else {
    el.loadingSpinner.classList.add('hidden');
  }
}

// -------------------------------------------------------------
// Event Handlers
// -------------------------------------------------------------
function setupEventListeners() {
  let searchTimeout = null;
  el.globalSearchInput.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      if (val) {
        window.location.hash = `#/search?q=${encodeURIComponent(val)}`;
      }
    }, 200);
  });

  el.globalSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = el.globalSearchInput.value.trim();
      if (val) {
        window.location.hash = `#/search?q=${encodeURIComponent(val)}`;
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if ((e.key === '/' && document.activeElement !== el.globalSearchInput && document.activeElement.tagName !== 'INPUT') ||
        (e.ctrlKey && e.key === 'k') || (e.metaKey && e.key === 'k')) {
      e.preventDefault();
      el.globalSearchInput.focus();
      el.globalSearchInput.select();
    }
  });

  el.searchLawFilter.addEventListener('change', () => {
    if (state.activeSearchQuery) {
      executeSearch(state.activeSearchQuery);
    }
  });

  el.lawFilterInput.addEventListener('input', (e) => {
    renderSidebarLaws(state.laws, e.target.value);
  });

  document.querySelectorAll('#quick-search-tags button').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-search');
      window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
    });
  });

  // Bulletproof Theme toggle listener
  el.themeToggle.addEventListener('click', toggleTheme);

  // Pagination buttons
  el.prevBtnTop.addEventListener('click', () => changePage(-1));
  el.nextBtnTop.addEventListener('click', () => changePage(1));
  el.prevBtnBottom.addEventListener('click', () => changePage(-1));
  el.nextBtnBottom.addEventListener('click', () => changePage(1));

  el.lawsList.addEventListener('click',e=>{if(e.target.closest('a'))closeSidebar()});
  el.mobileMenuBtn.addEventListener('click', toggleSidebar);
  el.sidebarOverlay.addEventListener('click', closeSidebar);

  el.readerTocToggle.addEventListener('click', () => {
    el.readerTocDrawer.classList.toggle('hidden');
  });
  el.readerTocClose.addEventListener('click', () => {
    el.readerTocDrawer.classList.add('hidden');
  });
}

function toggleSidebar() {
  const isHidden = el.sidebar.classList.contains('-translate-x-full');
  if (isHidden) {
    el.sidebar.classList.remove('-translate-x-full');
    el.sidebarOverlay.classList.remove('hidden');
  } else {
    closeSidebar();
  }
}

function closeSidebar() {
  el.sidebar.classList.add('-translate-x-full');
  el.sidebarOverlay.classList.add('hidden');
}

function showToast(msg) {
  el.toastMessage.textContent = msg;
  el.toast.classList.remove('translate-y-24', 'opacity-0');
  setTimeout(() => {
    el.toast.classList.add('translate-y-24', 'opacity-0');
  }, 2200);
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const fold = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const archiveToggle=document.querySelector('#archive-search');
const settings=document.querySelector('#settings');
document.querySelector('#settings-open').onclick=()=>settings.showModal();
let archiveRows,archiveLoading=false;
async function loadArchive(){
  if(archiveRows||archiveLoading)return;
  archiveLoading=true;
  const msg=document.querySelector('#archive-state');
  msg.textContent='Archief laden…';
  try{
    const response=await fetch('data/archive_index.json');
    if(!response.ok)throw Error(response.status);
    const rows=await response.json();
    for(const a of rows)a.key=fold(a.law_name+' '+a.title+' '+a.text);
    archiveRows=rows;
    msg.textContent='';
    if(archiveToggle.checked&&!el.searchView.classList.contains('hidden'))executeSearch(state.activeSearchQuery);
  }catch{
    if(archiveToggle.checked)msg.textContent='Het archief kon niet worden geladen. Probeer opnieuw.';
  }finally{archiveLoading=false}
}
const modal=document.querySelector('#mcp');
document.querySelector('#mcp-open').onclick=()=>modal.showModal();
document.querySelector('#copy-config').onclick=async e=>{
 try{await navigator.clipboard.writeText(document.querySelector('#config').textContent);e.target.textContent='Gekopieerd'}
 catch{e.target.textContent='Selecteer de tekst en kopieer handmatig'}
};
async function showCoverage(){
 const el=document.querySelector('#coverage');
 try{
   const r=await (await fetch('data/coverage.json')).json();
   const archive=state.allLaws.filter(l=>l.archive).length;
   const lookup=new Map(state.laws.map(l=>[l.slug,l]));
   const list=ids=>ids.filter(id=>archiveToggle.checked||!id.startsWith('cvdr')).map(id=>{const l=lookup.get(id);return l?`<li><a href="#/law/${id}">${escapeHtml(l.name)} · ${escapeHtml(l.citation)}</a></li>`:`<li>${id} ontbreekt</li>`}).join('');
   el.innerHTML=`<h2>Dekking van de collectie</h2>
   <p>${state.allLaws.length-archive} documenten over Curaçao en ${archive} van de ${r.registry} historische registerversies van 10 oktober 2010. Het afzonderlijke register op de startpagina bevat ${r.references} verwijzingen uit de jaaroverzichten. Dit is geen telling van alle geldende wetten.</p>
   ${state.relations?`<h2>Versies en verwijzingen</h2><p>Van de ${state.allLaws.length-archive} documenten buiten het archief hebben ${state.allLaws.filter(l=>!l.archive&&state.relations[l.slug]?.effective).length} een ingangsdatum uit het register of een expliciete bepaling. Het jaartal bij een consolidatie is het publicatiejaar. Terugwerkende kracht en uitzonderingen kunnen per bepaling verschillen.</p>
   <p>De koppelingen combineren broncontrole met automatische herkenning van titels en verwijzingen. “Te controleren” betekent dat het verband of het rechtsgevolg nog onzeker is. Het ontbreken van een waarschuwing bewijst niet dat een tekst nog geldt.</p>`:''}
   <h2>Arbeid</h2><p>De hoofdstukken XI van de <a href="${r.chapter}">Klapper P.B. (t/m 2026, nr. 98)</a> en de <a href="${r.island}">Klapper A.B. (t/m 2026, nr. 61)</a> bevatten samen ${r.gt.length} unieke verwijzingen naar geconsolideerde teksten (GT). De vergelijking telt alleen deze verwijzingen. Andere regelingen, besluiten, verdragen en latere wijzigingen zijn niet volledig gecontroleerd.</p>
   <details><summary>${r.gt.filter(id=>lookup.has(id)).length} van ${r.gt.length} GT-publicaties opgenomen</summary><ul>${list(r.gt)}</ul></details>
   ${r.labor?`<details><summary>Alle ${r.labor.publications.length} documenten in Arbeid</summary><ul>${list(r.labor.publications)}</ul></details>
   <details><summary>Verwante regelingen in andere rubrieken</summary><ul>${list(r.labor.related)}</ul></details>
   <h3>Welke teksten vragen extra controle?</h3>
   ${r.labor.issues.map(x=>`<p>${escapeHtml(x.text)}</p><ul>${x.links.map(id=>{const m=state.allLaws.find(v=>v.slug===id);return m?`<li><a href="#/law/${id}">${m.archive?'Archief 2010 · ':''}${escapeHtml(m.name+' · '+m.citation)}</a></li>`:''}).join('')}</ul>`).join('')}`:''}
   <details><summary>${r.missing.length} registerteksten zonder leesbare import</summary><ul>${r.missing.map(x=>`<li><a href="${escapeHtml(x.source)}">${escapeHtml(x.name)}</a></li>`).join('')}</ul></details>`;
 }catch{el.textContent='Dekkingsrapport niet beschikbaar.'}
}
const panel=document.getElementById('register-panel');
panel.ontoggle=async()=>{
 if(!panel.open||panel.dataset.loaded)return;
 const input=document.getElementById('register-query'),only=document.getElementById('only-links'),more=document.getElementById('register-more'),count=document.getElementById('register-count');
 count.textContent='Register laden…';
 try{
   const rows=await (await fetch('data/register.json')).json();
   let n=15;
   const render=()=>{
     const terms=fold(input.value.trim()).split(/\s+/);
     const hits=rows.filter(x=>(!only.checked||!x.local)&&terms.every(w=>fold(x.name+' '+x.ref+' '+x.pb).includes(w)));
     count.textContent=hits.length+' verwijzingen';
     document.getElementById('register-hits').innerHTML=hits.slice(0,n).map(x=>`<div><a href="${escapeHtml(x.url)}" target="_blank" rel="noopener">${escapeHtml(x.name)} ↗</a><p>${escapeHtml(x.ref)} · ${x.local?`<a href="#/law/${x.pb}">P.B. in de lezer</a>`:'Alleen bronlink'}</p></div>`).join('');
     more.hidden=n>=hits.length;
   };
   input.oninput=only.onchange=()=>{n=15;render()};
   more.onclick=()=>{n+=15;render()};
   render();panel.dataset.loaded='1';
 }catch{count.textContent='Sluit en open het register om opnieuw te proberen.'}
};

function renderEvidence(note,meta){
  const info=state.relations?.[meta.slug];
  if(!info){
    note.append(' Relaties en versiegegevens niet beschikbaar.');
    for(const id of [meta.related,...(meta.companions||[])].filter(Boolean)){
      const l=state.allLaws.find(x=>x.slug===id);
      if(l)note.insertAdjacentHTML('beforeend',`<div><a class="underline" href="#/law/${id}">${escapeHtml(l.name)}</a></div>`);
    }
    return;
  }
  const esc=escapeHtml;
  const fmt=d=>d.split('-').reverse().join('-');
  const year=meta.slug.match(/^pb-(\d{4})-/)?.[1];
  const when=info.effective?`Ingang regeling · ${fmt(info.effective)} (${esc(info.date_source)})`:meta.archive?'Historische bron · 2010':meta.editorial?'Alleen geselecteerde wijzigingen verwerkt':'Ingangsdatum niet vastgesteld';
  const panel=document.createElement('details');
  panel.className='source-panel';
  const body=document.createElement('div');
  body.className='source-body';
  body.append(...note.childNodes);
  const count=info.links.length+(info.external?.length||0);
  panel.innerHTML=`<summary><strong>${esc(info.kind)}${year?' · '+year:''}</strong>
    <span>Bronnen &amp; verbanden${count?' ('+count+')':''}</span></summary>`;
  body.insertAdjacentHTML('afterbegin',`<div class="source-kind">${when}</div>`);
  panel.append(body);
  note.append(panel);
  const warnings=[...info.alerts];
  if(meta.editorial||meta.archive||/tweemaal|niet volledig|niet bevestigd|controleer de geconsolideerde/i.test(meta.status))warnings.push(meta.status);
  if(warnings.length)note.insertAdjacentHTML('beforeend',`<div class="signal">${warnings.map(esc).join(' ')}</div>`);
  const rows=[];
  for(const edge of info.links){
    const law=state.allLaws.find(x=>x.slug===edge.slug);
    if(!law)continue;
    const src=edge.url||('#/law/'+edge.evidence+(edge.article?'/art-'+edge.article:''));
    const start=state.relations[edge.slug]?.effective;
    rows.push(`<li><span>${edge.review?'Te controleren · ':''}${esc(edge.role)}${law.archive?' · Archief':''}</span>
    <a href="#/law/${edge.slug}">${esc(law.name)} · ${esc(law.citation)}</a>
    <small>${start?'Ingang regeling '+fmt(start)+' · ':''}<a href="${esc(src)}">Bron · ${esc(edge.proof)}</a></small></li>`);
  }
  for(const x of info.external||[])rows.push(`<li><span>Te controleren · latere vermelding op dezelfde registerpagina</span><a href="${esc(x.url)}">${esc(x.citation)} ↗</a></li>`);
  const visible=rows.slice(0,4);
  body.insertAdjacentHTML('beforeend',`<div class="connections"><strong>Verwante publicaties · ${rows.length}</strong>
  ${rows.length?`<ul>${visible.join('')}</ul>`:'<div>Geen koppelingen gevonden. Er kunnen latere wijzigingen zijn.</div>'}
  ${rows.length>4?`<details><summary>Nog ${rows.length-4} bekijken</summary><ul>${rows.slice(4).join('')}</ul></details>`:''}
  <small>De koppelingen zijn onvolledig. De publicatievorm zegt niets over de huidige geldigheid. <a href="#/about">Over de dekking</a></small></div>`);
}
