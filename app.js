// 轻食厨房 · 极简饮食记录 & 减脂菜谱检索主控逻辑

const STORAGE_FAVS = 'fit_kitchen_favs_v1';
const MEAL_LABELS = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };

function defaultMealByHour() {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

const state = {
  mainTab: 'diet', // 'diet' | 'recipe'
  currentDate: localTodayStr(),
  activeMeal: defaultMealByHour(),
  syncCfg: loadSyncConfig(),
  fpCache: loadFitPulseCache(),
  dietDays: loadDietDays(),
  weekPlan: loadSavedWeekPlan(),
  groceryChecked: loadGroceryChecked(),
  customPrices: loadCustomPrices(),

  // 找菜谱状态
  recipeQuery: '',
  selectedIngs: [],
  activeQuickGroup: 0,
  category: 'all',
  cookware: 'all',
  sortBy: 'match',
  favorites: loadJSON(STORAGE_FAVS, [])
};

let cloudPushTimer = null;
let toastTimer = null;

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function showToast(msg) {
  const el = document.getElementById('toastEl');
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==================== 饮食记录与云端同步 ====================

function getDayLog(dateStr) {
  const existing = state.dietDays[dateStr];
  if (existing && Array.isArray(existing.entries)) return existing;
  return { date: dateStr, entries: [], totalKcal: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0, updatedAt: 0 };
}

function recalcDayTotals(dayLog) {
  dayLog.totalKcal = Math.round(dayLog.entries.reduce((s, e) => s + (Number(e.kcal) || 0), 0));
  dayLog.totalProtein = Number(dayLog.entries.reduce((s, e) => s + (Number(e.protein) || 0), 0).toFixed(1));
  dayLog.totalCarbs = Number(dayLog.entries.reduce((s, e) => s + (Number(e.carbs) || 0), 0).toFixed(1));
  dayLog.totalFat = Number(dayLog.entries.reduce((s, e) => s + (Number(e.fat) || 0), 0).toFixed(1));
  dayLog.updatedAt = Date.now();
  return dayLog;
}

function commitDietDays() {
  saveDietDays(state.dietDays);
  renderDietView();
  // 防抖推送到 FitPulse Worker /api/diet
  if (state.syncCfg.workerUrl && state.syncCfg.syncKey.trim().length >= 4) {
    if (cloudPushTimer) clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(async () => {
      await pushDietToCloud(state.syncCfg, state.dietDays);
    }, 1200);
  }
}

function addDietEntries(entries, mealType) {
  const day = getDayLog(state.currentDate);
  entries.forEach(e => {
    day.entries.push({ ...e, mealType });
  });
  recalcDayTotals(day);
  state.dietDays[state.currentDate] = day;
  commitDietDays();
}

function renderSyncPill() {
  const budget = computeDailyBudget(state.currentDate, state.fpCache, state.syncCfg);
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncPillText');
  const jumpBtn = document.getElementById('jumpFitBtn');
  if (jumpBtn) jumpBtn.href = buildFitJumpUrl(state.syncCfg);
  if (budget.linked) {
    dot.classList.add('linked');
    txt.textContent = `${budget.dayLabel}${budget.burnKcal > 0 ? ` · 练${budget.burnKcal}` : ''}`;
  } else {
    dot.classList.remove('linked');
    txt.textContent = state.syncCfg.syncKey ? '待同步' : '4位口令同步';
  }
}

function renderDietView() {
  renderSyncPill();
  const budget = computeDailyBudget(state.currentDate, state.fpCache, state.syncCfg);
  const day = getDayLog(state.currentDate);

  // 日期标签
  const today = localTodayStr();
  const dateLbl = state.currentDate === today
    ? `今天 · ${state.currentDate.slice(5)}`
    : state.currentDate === addDaysIso(today, -1)
      ? `昨天 · ${state.currentDate.slice(5)}`
      : state.currentDate;
  document.getElementById('currentDateLabel').textContent = dateLbl;

  // 状态胶囊
  const badge = document.getElementById('dayStatusBadge');
  badge.textContent = budget.linked
    ? `${budget.dayLabel}${budget.burnKcal > 0 ? ` · 训练消耗 ${budget.burnKcal} kcal` : ''}`
    : '手动预算（点右上角联动）';

  // 剩余热量
  const remain = Math.round(budget.targetKcal - day.totalKcal);
  const remainEl = document.getElementById('remainKcalVal');
  remainEl.textContent = remain >= 0 ? remain : `+${Math.abs(remain)}`;
  remainEl.classList.toggle('over', remain < 0);
  document.getElementById('remainKcalSub').textContent = remain >= 0
    ? `今日还可摄入 kcal · 已吃 ${day.totalKcal} / 目标 ${budget.targetKcal}`
    : `已超出目标 kcal · 已吃 ${day.totalKcal} / 目标 ${budget.targetKcal}`;

  // 三大营养素进度条
  const pct = (v, t) => Math.min(100, Math.round((v / Math.max(1, t)) * 100));
  document.getElementById('macroProText').textContent = `${Math.round(day.totalProtein)} / ${budget.targetProtein}g`;
  document.getElementById('macroCarbText').textContent = `${Math.round(day.totalCarbs)} / ${budget.targetCarbs}g`;
  document.getElementById('macroFatText').textContent = `${Math.round(day.totalFat)} / ${budget.targetFat}g`;
  document.getElementById('macroProFill').style.width = pct(day.totalProtein, budget.targetProtein) + '%';
  document.getElementById('macroCarbFill').style.width = pct(day.totalCarbs, budget.targetCarbs) + '%';
  document.getElementById('macroFatFill').style.width = pct(day.totalFat, budget.targetFat) + '%';

  // 餐次选中状态
  document.querySelectorAll('#mealPills .meal-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.meal === state.activeMeal);
  });

  // 餐单列表
  const wrap = document.getElementById('mealListContainer');
  if (!day.entries.length) {
    wrap.innerHTML = `<div class="empty-quiet">今天还没记饮食～<br/>试试直接输入「楼下手擀面干重 80g，西兰花 150g」</div>`;
    return;
  }

  const order = ['breakfast', 'lunch', 'dinner', 'snack'];
  wrap.innerHTML = order.map(m => {
    const list = day.entries.filter(e => e.mealType === m);
    if (!list.length) return '';
    const subKcal = Math.round(list.reduce((s, e) => s + (Number(e.kcal) || 0), 0));
    return `
      <div class="meal-group">
        <div class="meal-group-head">
          <span>${MEAL_LABELS[m]}</span>
          <span>${subKcal} kcal</span>
        </div>
        ${list.map(e => `
          <div class="entry-row" data-edit-entry="${e.id}">
            <div class="entry-main">
              <div class="entry-name">${escapeHTML(e.name)}</div>
              <div class="entry-sub">
                ${escapeHTML(e.weightModeLabel || '净重')} ${e.grams}g · 蛋白${Math.round(e.protein)}g 碳水${Math.round(e.carbs)}g 脂肪${Math.round(e.fat)}g
                ${e.matched === false ? ' · <span style="color:var(--accent)">点此微调</span>' : ''}
              </div>
            </div>
            <div class="entry-kcal">${e.kcal} kcal</div>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
}

function openEditEntryModal(entryId) {
  const day = getDayLog(state.currentDate);
  const entry = day.entries.find(e => e.id === entryId);
  if (!entry) return;

  document.getElementById('editEntryId').value = entry.id;
  document.getElementById('editEntryName').value = entry.name;
  document.getElementById('editEntryMode').value = entry.weightMode || 'cooked';
  document.getElementById('editEntryGrams').value = entry.grams;
  document.getElementById('editEntryKcal').value = entry.kcal;
  document.getElementById('editEntryPro').value = entry.protein;
  document.getElementById('editEntryCarb').value = entry.carbs;
  document.getElementById('editEntryFat').value = entry.fat;

  // 记住每100g基准，改克重时自动联动重算
  const gramsInput = document.getElementById('editEntryGrams');
  const per100 = entry.per100 || {
    kcal: (entry.kcal / Math.max(1, entry.grams)) * 100,
    protein: (entry.protein / Math.max(1, entry.grams)) * 100,
    carbs: (entry.carbs / Math.max(1, entry.grams)) * 100,
    fat: (entry.fat / Math.max(1, entry.grams)) * 100
  };
  gramsInput.oninput = () => {
    const g = Number(gramsInput.value) || 0;
    const f = g / 100;
    document.getElementById('editEntryKcal').value = Math.round(per100.kcal * f);
    document.getElementById('editEntryPro').value = Number((per100.protein * f).toFixed(1));
    document.getElementById('editEntryCarb').value = Number((per100.carbs * f).toFixed(1));
    document.getElementById('editEntryFat').value = Number((per100.fat * f).toFixed(1));
  };

  document.getElementById('editEntryModal').classList.add('open');
}

// ==================== 找菜谱（极简去噪版） ====================

function normalizeIng(term) {
  const cleaned = term.trim().toLowerCase();
  if (!cleaned) return '';
  for (const [alias, canonical] of Object.entries(INGREDIENT_ALIASES)) {
    if (cleaned === alias.toLowerCase()) return canonical;
  }
  return cleaned;
}

function getPlatformUrls(recipeOrQuery) {
  const q = typeof recipeOrQuery === 'string'
    ? recipeOrQuery
    : (recipeOrQuery.videoQuery || `${recipeOrQuery.name} 减脂餐 做法`);
  const enc = encodeURIComponent(q.trim());
  return {
    bili: `https://search.bilibili.com/all?keyword=${enc}`,
    xhs: `https://www.xiaohongshu.com/search_result?keyword=${enc}`,
    dy: `https://www.douyin.com/search/${enc}`
  };
}

function getFilteredRecipes() {
  const inputTerms = state.recipeQuery.split(/[\s,，、;；/+]+/).map(s => s.trim()).filter(Boolean);
  const allTerms = Array.from(new Set([...state.selectedIngs, ...inputTerms]));

  let results = RECIPES
    .filter(r => {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.cookware !== 'all' && !r.cookwares.includes(state.cookware)) return false;
      return true;
    })
    .map(r => {
      const matched = [];
      const missing = [];
      r.ingredients.forEach(ing => {
        const tLow = ing.toLowerCase();
        const hit = allTerms.some(term => {
          const norm = normalizeIng(term).toLowerCase();
          return tLow.includes(norm) || norm.includes(tLow);
        });
        if (hit) matched.push(ing);
        else missing.push(ing);
      });

      let textHit = 0;
      if (inputTerms.length) {
        const hay = `${r.name} ${r.categoryLabel} ${r.cookwares.join(' ')} ${r.ingredients.join(' ')}`.toLowerCase();
        inputTerms.forEach(t => {
          const norm = normalizeIng(t).toLowerCase();
          if (hay.includes(t.toLowerCase()) || hay.includes(norm)) textHit += 1;
          if ((t.includes('面') || t.includes('粉')) && r.category === 'noodle') textHit += 1;
          if ((t.includes('饭') || t.includes('米')) && (r.category === 'rice' || r.category === 'ricecooker')) textHit += 1;
          if ((t.includes('汤') || t.includes('锅')) && r.category === 'soup') textHit += 1;
          if ((t.includes('早') || t.includes('燕麦') || t.includes('吐司')) && r.category === 'breakfast') textHit += 1;
          if ((t.includes('凉拌') || t.includes('解馋')) && r.category === 'cold') textHit += 1;
        });
      }

      const ratio = r.ingredients.length ? matched.length / r.ingredients.length : 0;
      const score = matched.length * 10 + ratio * 8 + textHit * 6;
      return { recipe: r, matched, missing, textHit, score };
    });

  if (allTerms.length) {
    results = results.filter(x => x.matched.length > 0 || x.textHit > 0);
  }

  results.sort((a, b) => {
    if (state.sortBy === 'cal-asc') return a.recipe.calories - b.recipe.calories;
    if (state.sortBy === 'pro-desc') return b.recipe.protein - a.recipe.protein;
    if (state.sortBy === 'time-asc') return a.recipe.time - b.recipe.time;
    if (b.score !== a.score) return b.score - a.score;
    return a.recipe.calories - b.recipe.calories;
  });

  return results;
}

function renderRecipeControls() {
  // 分类条
  document.getElementById('categoryStrip').innerHTML = CATEGORIES.map(c => `
    <button class="cat-pill ${state.category === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${c.label}</button>
  `).join('');

  // 厨具
  const cws = ['all', ...COOKWARES];
  document.getElementById('cookwareRow').innerHTML = cws.map(cw => `
    <button class="f-chip ${state.cookware === cw ? 'active' : ''}" data-cw="${cw}">${cw === 'all' ? '全部厨具' : cw}</button>
  `).join('');

  // 快捷食材组
  document.getElementById('quickIngGroupTabs').innerHTML = QUICK_INGREDIENTS.map((g, i) => `
    <button class="f-chip ${i === state.activeQuickGroup ? 'active' : ''}" data-qgroup="${i}">${g.group}</button>
  `).join('');
  document.getElementById('quickIngChips').innerHTML = QUICK_INGREDIENTS[state.activeQuickGroup].items.map(ing => `
    <button class="f-chip ${state.selectedIngs.includes(ing) ? 'active' : ''}" data-pick-ing="${ing}">${ing}</button>
  `).join('');

  // 已选食材条
  const bar = document.getElementById('selectedIngsBar');
  if (!state.selectedIngs.length) {
    bar.style.display = 'none';
  } else {
    bar.style.display = 'flex';
    bar.innerHTML = state.selectedIngs.map(ing => `
      <span class="ing-pill-active">${escapeHTML(ing)} <button data-rm-ing="${escapeHTML(ing)}" style="color:#fff">×</button></span>
    `).join('') + `<button class="f-chip" id="clearIngsBtn">清空</button>`;
  }

  document.getElementById('favCount').textContent = state.favorites.length;

  // 全网三平台直搜链接
  const qStr = ([...state.selectedIngs, state.recipeQuery].filter(Boolean).join(' ') || '减脂餐') + ' 减脂餐 做法';
  const urls = getPlatformUrls(qStr);
  document.getElementById('globalBiliLink').href = urls.bili;
  document.getElementById('globalXhsLink').href = urls.xhs;
  document.getElementById('globalDyLink').href = urls.dy;
}

function renderRecipeGrid() {
  renderRecipeControls();
  const items = getFilteredRecipes();
  const hasQuery = state.selectedIngs.length > 0 || state.recipeQuery.trim().length > 0;
  document.getElementById('recipeCountText').textContent = `找到 ${items.length} 道（总库 ${RECIPES.length} 道）`;

  const grid = document.getElementById('recipeGrid');
  if (!items.length) {
    const urls = getPlatformUrls([...state.selectedIngs, state.recipeQuery].filter(Boolean).join(' ') + ' 减脂餐 做法');
    grid.innerHTML = `
      <div class="empty-quiet" style="grid-column: 1 / -1;">
        <p style="margin-bottom:12px;">本地菜谱库暂无完全匹配，去全网直接搜这组食材：</p>
        <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
          <a class="plat-link bili" href="${urls.bili}" target="_blank" rel="noopener">📺 B站</a>
          <a class="plat-link xhs" href="${urls.xhs}" target="_blank" rel="noopener">📕 小红书</a>
          <a class="plat-link dy" href="${urls.dy}" target="_blank" rel="noopener">🎵 抖音</a>
        </div>
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map(({ recipe: r, matched, missing }) => {
    let matchTag = '';
    if (hasQuery && matched.length > 0) {
      matchTag = missing.length === 0
        ? `<span class="match-tag">直接开做</span>`
        : `<span class="match-tag">${matched.length}/${r.ingredients.length}</span>`;
    }
    return `
      <article class="r-card" data-open-recipe="${r.id}">
        <div class="r-card-head">
          <div class="r-title">${escapeHTML(r.name)}</div>
          ${matchTag}
        </div>
        <div class="r-meta"><b>${r.calories} kcal</b> · 蛋白 ${r.protein}g · ${r.time}分钟</div>
        <div class="r-ings">
          ${r.ingredients.map(ing => `<span class="r-ing ${hasQuery && matched.includes(ing) ? 'owned' : ''}">${escapeHTML(ing)}</span>`).join('')}
        </div>
      </article>
    `;
  }).join('');
}

function openRecipeDetail(id) {
  const r = RECIPES.find(x => x.id === id);
  if (!r) return;
  const urls = getPlatformUrls(r);
  const isFav = state.favorites.includes(r.id);

  document.getElementById('detailTitle').textContent = r.name;
  document.getElementById('detailMeta').textContent = `${r.calories} kcal · 蛋白 ${r.protein}g · 碳水 ${r.carbs}g · 脂肪 ${r.fat}g · ${r.cookwares.join('/')} · ${r.time}分钟`;

  const ings = (r.ingredientAmounts && r.ingredientAmounts.length) ? r.ingredientAmounts : r.ingredients;
  document.getElementById('detailBody').innerHTML = `
    <div>
      <div class="filter-label">食材与用量</div>
      <div class="chip-row">${ings.map(i => `<span class="f-chip">${escapeHTML(i)}</span>`).join('')}</div>
    </div>
    ${r.seasonings && r.seasonings.length ? `<div><div class="filter-label">调料</div><p class="muted-tip">${r.seasonings.map(escapeHTML).join(' · ')}</p></div>` : ''}
    <div>
      <div class="filter-label">做法步骤</div>
      <ol class="detail-list">
        ${r.steps.map((s, idx) => `<li><span class="step-dot">${idx + 1}</span><span>${escapeHTML(s)}</span></li>`).join('')}
      </ol>
    </div>
    ${r.tip ? `<div class="tip-note">💡 ${escapeHTML(r.tip)}</div>` : ''}
    <div>
      <div class="filter-label">看视频教程</div>
      <div class="chip-row">
        <a class="plat-link bili" href="${urls.bili}" target="_blank" rel="noopener">📺 B站视频</a>
        <a class="plat-link xhs" href="${urls.xhs}" target="_blank" rel="noopener">📕 小红书</a>
        <a class="plat-link dy" href="${urls.dy}" target="_blank" rel="noopener">🎵 抖音</a>
      </div>
    </div>
  `;

  document.getElementById('detailFooter').innerHTML = `
    <button class="btn btn-ghost" id="detailFavBtn">${isFav ? '❤️ 已收藏' : '🤍 收藏'}</button>
    <button class="btn btn-primary" id="logRecipeToDietBtn">＋ 记入今日${MEAL_LABELS[state.activeMeal]}</button>
  `;

  document.getElementById('detailFavBtn').onclick = () => {
    const idx = state.favorites.indexOf(r.id);
    if (idx >= 0) state.favorites.splice(idx, 1);
    else state.favorites.push(r.id);
    saveJSON(STORAGE_FAVS, state.favorites);
    openRecipeDetail(r.id);
    renderRecipeControls();
  };

  document.getElementById('logRecipeToDietBtn').onclick = () => {
    addDietEntries([{
      id: 'diet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: r.name,
      weightMode: 'serving',
      weightModeLabel: '1份菜谱',
      grams: 300,
      kcal: r.calories,
      protein: r.protein,
      carbs: r.carbs,
      fat: r.fat,
      matched: true,
      source: 'recipe'
    }], state.activeMeal);
    closeModal('detailModal');
    showToast(`已记入今日${MEAL_LABELS[state.activeMeal]}（+${r.calories} kcal）`);
  };

  document.getElementById('detailModal').classList.add('open');
}

function openFavModal() {
  const body = document.getElementById('favBody');
  const favRecipes = state.favorites.map(id => RECIPES.find(r => r.id === id)).filter(Boolean);
  if (!favRecipes.length) {
    body.innerHTML = `<div class="empty-quiet">还没有收藏菜谱，点开任意菜谱即可收藏并汇总买菜清单。</div>`;
  } else {
    const map = new Map();
    favRecipes.forEach(r => r.ingredients.forEach(ing => map.set(ing, (map.get(ing) || 0) + 1)));
    body.innerHTML = `
      <div>
        <div class="filter-label">已收藏（${favRecipes.length} 道）</div>
        ${favRecipes.map(r => `
          <div class="entry-row" data-jump-recipe="${r.id}">
            <span class="entry-name">${escapeHTML(r.name)}</span>
            <span class="entry-sub">${r.calories} kcal</span>
          </div>
        `).join('')}
      </div>
      <div>
        <div class="filter-label">🛒 合并买菜清单</div>
        <div class="chip-row">
          ${Array.from(map.entries()).map(([ing, c]) => `<span class="f-chip">${escapeHTML(ing)}${c > 1 ? ` ×${c}` : ''}</span>`).join('')}
        </div>
      </div>
    `;
    body.querySelectorAll('[data-jump-recipe]').forEach(el => {
      el.onclick = () => {
        closeModal('favModal');
        openRecipeDetail(el.dataset.jumpRecipe);
      };
    });
  }
  document.getElementById('favModal').classList.add('open');
}

// ==================== 下周食谱 & 采购清单 ====================

function renderWeekPlanView() {
  const container = document.getElementById('weekPlanContainer');
  const groceryEl = document.getElementById('weekGroceryContainer');

  // 如果还没有生成过，自动用当前预算秒出一份下周食谱，打开就有内容！
  if (!state.weekPlan) {
    const start = getNextMondayIso(localTodayStr());
    state.weekPlan = generateLocalWeekPlan({
      startDate: start,
      fpCache: state.fpCache,
      syncCfg: state.syncCfg,
      overrideKcal: 0,
      weeklyBudgetYuan: 150,
      excludeText: '',
      cookwareFilter: 'all',
      customPrices: state.customPrices
    });
    saveWeekPlan(state.weekPlan);
  }

  const plan = state.weekPlan;
  const budgetInput = document.getElementById('planBudgetInput');
  if (budgetInput && plan.weeklyBudgetYuan) budgetInput.value = plan.weeklyBudgetYuan;
  const mealShort = { breakfast: '早', lunch: '午', dinner: '晚' };

  container.innerHTML = plan.days.map((day, dIdx) => {
    const sumKcal = day.meals.reduce((s, m) => s + (m.kcal || 0), 0);
    const sumPro = day.meals.reduce((s, m) => s + (m.protein || 0), 0);
    return `
      <div class="plan-day-card">
        <div class="plan-day-head">
          <div class="plan-day-title">${escapeHTML(day.title)}</div>
          <div class="plan-day-meta">
            <span class="day-status" style="margin-right:6px;">${escapeHTML(day.dayLabel)}</span>
            实配 <b>${sumKcal}</b> / 目标 ${day.targetKcal} kcal · 蛋白 ${sumPro}g
          </div>
        </div>
        ${day.meals.map(m => `
          <div class="plan-meal-row">
            <div class="plan-meal-left">
              <span class="plan-meal-tag">${mealShort[m.mealType] || '餐'}</span>
              <div style="min-width:0;">
                <div class="plan-meal-name" data-plan-open="${m.recipeId || ''}" data-plan-name="${escapeHTML(m.name)}">${escapeHTML(m.name)}</div>
                ${m.portionNote ? `<div class="plan-meal-note">${escapeHTML(m.portionNote)}</div>` : ''}
              </div>
            </div>
            <div class="plan-meal-right">
              <span class="plan-meal-cal">${m.kcal} kcal</span>
              <button class="mini-icon-btn" data-swap-day="${dIdx}" data-swap-meal="${m.mealType}" title="换一道同热量菜">↻</button>
              <button class="mini-icon-btn" data-log-day="${dIdx}" data-log-meal="${m.mealType}" title="一键记入今日饮食">＋</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');

  // 渲染分类买菜采购清单（含小象超市参考价 & 点击改价 & 一键入库冰箱）
  const { groups, totalCost } = buildWeeklyGroceryList(plan, state.customPrices);
  if (!groups.length) {
    groceryEl.innerHTML = '';
    return;
  }
  const budgetYuan = Number(plan.weeklyBudgetYuan) || 150;
  const isOverBudget = totalCost > budgetYuan * 1.05;

  groceryEl.innerHTML = `
    <div class="card">
      <div class="plan-day-head" style="margin-bottom:6px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="plan-day-title">🛒 小象超市买菜清单</span>
          <span class="cost-badge ${isOverBudget ? 'over' : ''}">预计 ¥${totalCost} / 预算 ¥${budgetYuan}</span>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="f-chip active" id="importToFridgeBtn" title="把已买或全部食材加入我的冰箱，去「找菜谱」直接看能做什么">🧊 买完入库冰箱</button>
          <button class="f-chip" id="resetGroceryCheckBtn">重置勾选</button>
        </div>
      </div>
      <p class="muted-tip">价格按小象超市日常规格估算；点击任意 <b>¥价格</b> 可直接改成你家附近小象仓的实时特价。</p>
      ${groups.map(g => `
        <div class="grocery-group">
          <div class="filter-label">${g.title}</div>
          <div class="grocery-grid">
            ${g.items.map(item => {
              const checked = Boolean(state.groceryChecked[item.name]);
              return `
                <div class="grocery-item">
                  <label style="display:flex; align-items:center; gap:7px; flex:1; cursor:pointer; min-width:0;">
                    <input type="checkbox" data-gcheck="${escapeHTML(item.name)}" ${checked ? 'checked' : ''} />
                    <span style="truncate">${escapeHTML(item.name)}</span>
                    <span class="grocery-hint">${escapeHTML(item.hint)}</span>
                  </label>
                  <button type="button" class="price-pill" data-edit-price="${escapeHTML(item.name)}" data-cur-price="${item.unitPrice}" data-unit-lbl="${escapeHTML(item.unitLabel)}" title="点击修改 ${escapeHTML(item.name)} (${escapeHTML(item.unitLabel)}) 的小象单价">¥${item.estYuan}</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function buildPlainGroceryText(plan) {
  const { groups, totalCost } = buildWeeklyGroceryList(plan, state.customPrices);
  const lines = [`【下周小象买菜清单 · ${plan.startDate} 起 · 预计 ¥${totalCost}】`];
  groups.forEach(g => {
    lines.push(`\n${g.title}`);
    g.items.forEach(it => lines.push(`- ${it.name}（${it.hint}）：约 ¥${it.estYuan}`));
  });
  return lines.join('\n');
}

// ==================== 同步与弹窗事件 ====================

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

async function runCloudSync(notify = true) {
  const cfg = state.syncCfg;
  if (!cfg.workerUrl || cfg.syncKey.trim().length < 4) {
    if (notify) showToast('请先填写 Worker 地址和同步口令');
    return;
  }
  const fpRes = await pullFitPulseSync(cfg);
  if (fpRes.ok) {
    state.fpCache = loadFitPulseCache();
  }
  const dietRes = await pullDietFromCloud(cfg);
  if (dietRes.ok && dietRes.days) {
    // 按日期合并（较新的胜出）
    for (const [d, remoteDay] of Object.entries(dietRes.days)) {
      const localDay = state.dietDays[d];
      if (!localDay || (remoteDay.updatedAt || 0) > (localDay.updatedAt || 0)) {
        state.dietDays[d] = remoteDay;
      }
    }
    saveDietDays(state.dietDays);
  }
  renderDietView();
  if (notify) showToast(fpRes.ok ? '已与 FitPulse 双向同步完成' : fpRes.message);
}

function initEvents() {
  // 主 Tab 切换
  document.querySelectorAll('[data-main-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mainTab = btn.dataset.mainTab;
      document.querySelectorAll('[data-main-tab]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('viewDiet').style.display = state.mainTab === 'diet' ? '' : 'none';
      document.getElementById('viewPlan').style.display = state.mainTab === 'plan' ? '' : 'none';
      document.getElementById('viewRecipe').style.display = state.mainTab === 'recipe' ? '' : 'none';
      if (state.mainTab === 'plan') renderWeekPlanView();
      if (state.mainTab === 'recipe') renderRecipeGrid();
    });
  });

  // 预算档位快捷点击
  document.querySelectorAll('[data-budget-preset]').forEach(btn => {
    btn.onclick = () => {
      document.getElementById('planBudgetInput').value = btn.dataset.budgetPreset;
      document.getElementById('genLocalPlanBtn').click();
    };
  });

  // 周食谱生成与交互
  document.getElementById('genLocalPlanBtn').onclick = () => {
    const weeklyBudgetYuan = Number(document.getElementById('planBudgetInput').value) || 150;
    const overrideKcal = Number(document.getElementById('planKcalInput').value) || 0;
    const cookwareFilter = document.getElementById('planCookwareSelect').value;
    const excludeText = document.getElementById('planExcludeInput').value.trim();
    state.weekPlan = generateLocalWeekPlan({
      startDate: getNextMondayIso(localTodayStr()),
      fpCache: state.fpCache,
      syncCfg: state.syncCfg,
      overrideKcal,
      weeklyBudgetYuan,
      excludeText,
      cookwareFilter,
      customPrices: state.customPrices
    });
    state.groceryChecked = {};
    saveWeekPlan(state.weekPlan);
    saveGroceryChecked(state.groceryChecked);
    renderWeekPlanView();
    showToast(`已按 ¥${weeklyBudgetYuan} 预算生成下周食谱与小象买菜清单`);
  };

  document.getElementById('genAiPlanBtn').onclick = async () => {
    const weeklyBudgetYuan = Number(document.getElementById('planBudgetInput').value) || 150;
    const overrideKcal = Number(document.getElementById('planKcalInput').value) || 0;
    const cookwareFilter = document.getElementById('planCookwareSelect').value;
    const excludeText = document.getElementById('planExcludeInput').value.trim();
    const budget = computeDailyBudget(localTodayStr(), state.fpCache, state.syncCfg);
    const btn = document.getElementById('genAiPlanBtn');
    btn.disabled = true;
    btn.textContent = 'AI 规划中...';
    try {
      state.weekPlan = await generateAiWeekPlan({
        startDate: getNextMondayIso(localTodayStr()),
        fpCache: state.fpCache,
        syncCfg: state.syncCfg,
        overrideKcal,
        weeklyBudgetYuan,
        excludeText,
        cookwareFilter,
        aiConfig: budget.aiConfig
      });
      state.groceryChecked = {};
      saveWeekPlan(state.weekPlan);
      saveGroceryChecked(state.groceryChecked);
      renderWeekPlanView();
      showToast(`✨ AI 已按 ¥${weeklyBudgetYuan} 预算定制下周食谱`);
    } catch (err) {
      showToast(err.message || 'AI 规划失败');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI 定制';
    }
  };

  // 小象超市价格校准弹窗
  document.getElementById('openPriceCalibBtn').onclick = () => {
    document.getElementById('priceCalibModal').classList.add('open');
  };
  document.getElementById('resetPricesBtn').onclick = () => {
    state.customPrices = {};
    saveCustomPrices({});
    closeModal('priceCalibModal');
    renderWeekPlanView();
    showToast('已恢复默认小象参考价');
  };
  document.getElementById('runPriceCalibBtn').onclick = async () => {
    const raw = document.getElementById('xiaoxiangOrderInput').value.trim();
    if (!raw) { showToast('请先粘贴小象订单或商品价格文本'); return; }
    const budget = computeDailyBudget(localTodayStr(), state.fpCache, state.syncCfg);
    const btn = document.getElementById('runPriceCalibBtn');
    btn.disabled = true;
    btn.textContent = '提取中...';
    try {
      const res = await calibratePricesFromXiaoxiangText(raw, budget.aiConfig);
      state.customPrices = res.prices;
      closeModal('priceCalibModal');
      document.getElementById('xiaoxiangOrderInput').value = '';
      renderWeekPlanView();
      showToast(`已校准 ${res.updated} 项小象超市真实单价`);
    } catch (err) {
      showToast(err.message || '价格提取失败');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI 提取并保存';
    }
  };

  document.getElementById('copyGroceryBtn').onclick = async () => {
    if (!state.weekPlan) return;
    const txt = buildPlainGroceryText(state.weekPlan);
    try {
      await navigator.clipboard.writeText(txt);
      showToast('买菜清单已复制，直接去微信粘贴吧');
    } catch {
      showToast('复制失败，请手动选中清单');
    }
  };

  document.getElementById('weekPlanContainer').onclick = e => {
    const openEl = e.target.closest('[data-plan-open]');
    if (openEl) {
      const rid = openEl.dataset.planOpen;
      if (rid) {
        openRecipeDetail(rid);
      } else {
        const urls = getPlatformUrls(openEl.dataset.planName + ' 减脂餐 做法');
        window.open(urls.bili, '_blank', 'noopener');
      }
      return;
    }
    const swapBtn = e.target.closest('[data-swap-day]');
    if (swapBtn && state.weekPlan) {
      const dIdx = Number(swapBtn.dataset.swapDay);
      const mType = swapBtn.dataset.swapMeal;
      const cookwareFilter = document.getElementById('planCookwareSelect').value;
      const excludeText = document.getElementById('planExcludeInput').value.trim();
      swapSingleMeal(state.weekPlan, dIdx, mType, excludeText, cookwareFilter);
      saveWeekPlan(state.weekPlan);
      renderWeekPlanView();
      showToast('已换一道同热量菜谱，买菜清单已同步更新');
      return;
    }
    const logBtn = e.target.closest('[data-log-day]');
    if (logBtn && state.weekPlan) {
      const dIdx = Number(logBtn.dataset.logDay);
      const mType = logBtn.dataset.logMeal;
      const day = state.weekPlan.days[dIdx];
      const meal = day && day.meals.find(m => m.mealType === mType);
      if (meal) {
        addDietEntries([{
          id: 'diet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: meal.name,
          weightMode: 'serving',
          weightModeLabel: '周食谱1份',
          grams: 300,
          kcal: meal.kcal,
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
          matched: true,
          source: 'recipe'
        }], mType);
        showToast(`已将「${meal.name}」记入今日${MEAL_LABELS[mType]}`);
      }
    }
  };

  document.getElementById('weekGroceryContainer').addEventListener('change', e => {
    const cb = e.target.closest('[data-gcheck]');
    if (!cb) return;
    state.groceryChecked[cb.dataset.gcheck] = cb.checked;
    saveGroceryChecked(state.groceryChecked);
  });

  document.getElementById('weekGroceryContainer').addEventListener('click', e => {
    const priceBtn = e.target.closest('[data-edit-price]');
    if (priceBtn) {
      const name = priceBtn.dataset.editPrice;
      const cur = priceBtn.dataset.curPrice;
      const unitLbl = priceBtn.dataset.unitLbl;
      const val = prompt(`修改「${name} (${unitLbl})」的小象超市单价（元）：`, cur);
      if (val !== null) {
        const num = parseFloat(val);
        if (num > 0) {
          state.customPrices[name] = { unitPrice: Number(num.toFixed(1)), unitLabel: unitLbl };
          saveCustomPrices(state.customPrices);
          renderWeekPlanView();
          showToast(`已更新 ${name} 单价为 ¥${num.toFixed(1)}/${unitLbl}`);
        }
      }
      return;
    }
    if (e.target.id === 'importToFridgeBtn' && state.weekPlan) {
      const { groups } = buildWeeklyGroceryList(state.weekPlan, state.customPrices);
      const checkedNames = Object.keys(state.groceryChecked).filter(k => state.groceryChecked[k]);
      const allNames = groups.flatMap(g => g.items.map(i => i.name));
      const toImport = checkedNames.length ? checkedNames : allNames;
      toImport.forEach(ing => {
        if (!state.selectedIngs.includes(ing)) state.selectedIngs.push(ing);
      });
      document.getElementById('tabRecipeBtn').click();
      showToast(`已将 ${toImport.length} 种食材入库我的冰箱，为你匹配现成菜谱`);
      return;
    }
    if (e.target.id === 'resetGroceryCheckBtn') {
      state.groceryChecked = {};
      saveGroceryChecked(state.groceryChecked);
      renderWeekPlanView();
    }
  });

  // 日期切换
  document.getElementById('prevDateBtn').onclick = () => {
    state.currentDate = addDaysIso(state.currentDate, -1);
    renderDietView();
  };
  document.getElementById('nextDateBtn').onclick = () => {
    state.currentDate = addDaysIso(state.currentDate, 1);
    renderDietView();
  };

  // 餐次切换
  document.getElementById('mealPills').onclick = e => {
    const btn = e.target.closest('[data-meal]');
    if (!btn) return;
    state.activeMeal = btn.dataset.meal;
    renderDietView();
  };

  // 记一笔（本地秒算）
  const handleLocalLog = () => {
    const input = document.getElementById('foodInput');
    const txt = input.value.trim();
    if (!txt) return;
    const entries = parseFoodInput(txt);
    if (!entries.length) return;
    addDietEntries(entries, state.activeMeal);
    input.value = '';
    const total = entries.reduce((s, e) => s + e.kcal, 0);
    const hasUnmatched = entries.some(e => !e.matched);
    showToast(hasUnmatched ? `已记入 +${total} kcal（含未收录项，可点击条目微调或用 AI）` : `已记入 ${entries.length} 项（+${total} kcal）`);
  };

  document.getElementById('logFoodBtn').onclick = handleLocalLog;
  document.getElementById('foodInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); handleLocalLog(); }
  });

  // AI 估算
  document.getElementById('aiFoodBtn').onclick = async () => {
    const input = document.getElementById('foodInput');
    const txt = input.value.trim();
    if (!txt) { showToast('先输入你吃了什么，再点 AI 估算'); return; }
    const budget = computeDailyBudget(state.currentDate, state.fpCache, state.syncCfg);
    const btn = document.getElementById('aiFoodBtn');
    btn.disabled = true;
    btn.textContent = '估算中...';
    try {
      const entries = await estimateFoodWithAi(txt, budget.aiConfig);
      addDietEntries(entries, state.activeMeal);
      input.value = '';
      const total = entries.reduce((s, e) => s + e.kcal, 0);
      showToast(`AI 估算完成并记入 +${total} kcal`);
    } catch (err) {
      showToast(err.message || 'AI 估算失败');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI';
    }
  };

  // 快捷填入
  document.getElementById('quickLogRow').onclick = e => {
    const chip = e.target.closest('[data-quick]');
    if (!chip) return;
    const entries = parseFoodInput(chip.dataset.quick);
    addDietEntries(entries, state.activeMeal);
    showToast(`已记入 ${entries[0].name}（+${entries[0].kcal} kcal）`);
  };

  // 点击餐单条目编辑
  document.getElementById('mealListContainer').onclick = e => {
    const row = e.target.closest('[data-edit-entry]');
    if (row) openEditEntryModal(row.dataset.editEntry);
  };

  document.getElementById('editEntryForm').onsubmit = e => {
    e.preventDefault();
    const id = document.getElementById('editEntryId').value;
    const day = getDayLog(state.currentDate);
    const item = day.entries.find(x => x.id === id);
    if (!item) return;
    const wm = document.getElementById('editEntryMode').value;
    const labelMap = { dry: '干重', raw: '生重', cooked: '熟重', serving: '按份' };
    item.name = document.getElementById('editEntryName').value.trim();
    item.weightMode = wm;
    item.weightModeLabel = labelMap[wm] || '净重';
    item.grams = Number(document.getElementById('editEntryGrams').value) || 100;
    item.kcal = Number(document.getElementById('editEntryKcal').value) || 0;
    item.protein = Number(document.getElementById('editEntryPro').value) || 0;
    item.carbs = Number(document.getElementById('editEntryCarb').value) || 0;
    item.fat = Number(document.getElementById('editEntryFat').value) || 0;
    item.matched = true;
    recalcDayTotals(day);
    commitDietDays();
    closeModal('editEntryModal');
    showToast('已更新该条记录');
  };

  document.getElementById('deleteEntryBtn').onclick = () => {
    const id = document.getElementById('editEntryId').value;
    const day = getDayLog(state.currentDate);
    day.entries = day.entries.filter(x => x.id !== id);
    recalcDayTotals(day);
    commitDietDays();
    closeModal('editEntryModal');
    showToast('已删除');
  };

  // 联动设置弹窗
  document.getElementById('syncPillBtn').onclick = () => {
    document.getElementById('cfgWorkerUrl').value = state.syncCfg.workerUrl || '';
    document.getElementById('cfgSyncKey').value = state.syncCfg.syncKey || '';
    document.getElementById('cfgManualKcal').value = state.syncCfg.manualKcal || 1800;
    document.getElementById('cfgManualPro').value = state.syncCfg.manualProtein || 120;
    document.getElementById('cfgManualCarb').value = state.syncCfg.manualCarbs || 180;
    document.getElementById('cfgManualFat').value = state.syncCfg.manualFat || 55;
    document.getElementById('syncModal').classList.add('open');
  };

  document.getElementById('syncForm').onsubmit = async e => {
    e.preventDefault();
    state.syncCfg = {
      workerUrl: document.getElementById('cfgWorkerUrl').value.trim(),
      syncKey: document.getElementById('cfgSyncKey').value.trim(),
      manualKcal: Number(document.getElementById('cfgManualKcal').value) || 1800,
      manualProtein: Number(document.getElementById('cfgManualPro').value) || 120,
      manualCarbs: Number(document.getElementById('cfgManualCarb').value) || 180,
      manualFat: Number(document.getElementById('cfgManualFat').value) || 55
    };
    saveSyncConfig(state.syncCfg);
    closeModal('syncModal');
    renderDietView();
    if (state.syncCfg.workerUrl && state.syncCfg.syncKey.length >= 4) {
      await runCloudSync(true);
    } else {
      showToast('已保存本地预算');
    }
  };

  document.getElementById('pullNowBtn').onclick = async () => {
    state.syncCfg.workerUrl = document.getElementById('cfgWorkerUrl').value.trim();
    state.syncCfg.syncKey = document.getElementById('cfgSyncKey').value.trim();
    saveSyncConfig(state.syncCfg);
    await runCloudSync(true);
  };

  // 找菜谱交互
  document.getElementById('recipeSearchInput').oninput = e => {
    state.recipeQuery = e.target.value;
    renderRecipeGrid();
  };
  document.getElementById('toggleFilterBtn').onclick = () => {
    const box = document.getElementById('collapsibleFilters');
    box.style.display = box.style.display === 'none' ? 'flex' : 'none';
  };
  document.getElementById('categoryStrip').onclick = e => {
    const p = e.target.closest('[data-cat]');
    if (p) { state.category = p.dataset.cat; renderRecipeGrid(); }
  };
  document.getElementById('cookwareRow').onclick = e => {
    const c = e.target.closest('[data-cw]');
    if (c) { state.cookware = c.dataset.cw; renderRecipeGrid(); }
  };
  document.getElementById('quickIngGroupTabs').onclick = e => {
    const t = e.target.closest('[data-qgroup]');
    if (t) { state.activeQuickGroup = Number(t.dataset.qgroup); renderRecipeControls(); }
  };
  document.getElementById('quickIngChips').onclick = e => {
    const c = e.target.closest('[data-pick-ing]');
    if (!c) return;
    const ing = c.dataset.pickIng;
    const idx = state.selectedIngs.indexOf(ing);
    if (idx >= 0) state.selectedIngs.splice(idx, 1);
    else state.selectedIngs.push(ing);
    renderRecipeGrid();
  };
  document.getElementById('selectedIngsBar').onclick = e => {
    const rm = e.target.closest('[data-rm-ing]');
    if (rm) {
      state.selectedIngs = state.selectedIngs.filter(x => x !== rm.dataset.rmIng);
      renderRecipeGrid();
    }
    if (e.target.id === 'clearIngsBtn') {
      state.selectedIngs = [];
      renderRecipeGrid();
    }
  };
  document.getElementById('recipeSortSelect').onchange = e => {
    state.sortBy = e.target.value;
    renderRecipeGrid();
  };
  document.getElementById('recipeGrid').onclick = e => {
    const card = e.target.closest('[data-open-recipe]');
    if (card) openRecipeDetail(card.dataset.openRecipe);
  };
  document.getElementById('randomRecipeBtn').onclick = () => {
    const list = getFilteredRecipes();
    if (!list.length) return;
    openRecipeDetail(list[Math.floor(Math.random() * list.length)].recipe.id);
  };
  document.getElementById('openFavBtn').onclick = openFavModal;

  // 关闭弹窗
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => closeModal(btn.dataset.close);
  });
  document.querySelectorAll('.modal-backdrop').forEach(bd => {
    bd.onclick = e => { if (e.target === bd) bd.classList.remove('open'); };
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
  });
}

// 启动：先隐式接收从 fit.zovoel.me 跳过来携带的 #k=口令&d=日期
const incoming = consumeIncomingHashParams();
if (incoming.date) state.currentDate = incoming.date;
if (incoming.key && incoming.key !== state.syncCfg.syncKey) {
  state.syncCfg.syncKey = incoming.key;
  saveSyncConfig(state.syncCfg);
}
renderDietView();
initEvents();
if (state.syncCfg.workerUrl && state.syncCfg.syncKey.trim().length >= 4) {
  runCloudSync(false);
}
