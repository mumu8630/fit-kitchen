// 轻食厨房 V2 · 智能流程化饮食助手主控

const MEAL_LABELS = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };

const state = {
  mainTab: 'flow', // 'flow' | 'recipe'
  syncCfg: loadSyncConfig(),
  fpCache: loadFitPulseCache(),
  dietDays: loadDietDays(),
  flow: loadFlowState(),
  customPrices: loadCustomPrices(),
  groceryChecked: loadGroceryChecked(),

  // Step 1 早/午/晚分栏状态与各自独立的简单口味倾向
  activePickSlot: 'lunch', // 'breakfast' | 'lunch' | 'dinner'
  randBf: 0,
  randLunch: 5,
  randDinner: 5,
  slotPrefs: {
    breakfast: [],
    lunch: ['面条'],
    dinner: []
  },

  // Step 3 执行视图当前查看的日期偏移 (0=今天, 1=明天, 2=后天, 0..6)
  execDayOffset: 0,
  showFullWeek: false,

  // 自定义克重弹窗上下文
  cwContext: null, // { dayIdx, mealId }

  // 找菜谱页状态
  recipeQuery: '',
  selectedIngs: [],
  activeQuickGroup: 0,
  recipeCategory: 'all',
  cookware: 'all',
  sortBy: 'match'
};

let cloudPushTimer = null;
let toastTimer = null;

function showToast(msg) {
  const el = document.getElementById('toastEl');
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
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

// ==================== 饮食记录与云端回传 ====================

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
  if (state.syncCfg.workerUrl && state.syncCfg.syncKey.trim().length >= 4) {
    if (cloudPushTimer) clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(async () => {
      await pushDietToCloud(state.syncCfg, state.dietDays);
    }, 1000);
  }
}

function logEntriesToDate(dateStr, entries, mealType, replaceMealTag) {
  const day = getDayLog(dateStr);
  if (replaceMealTag) {
    day.entries = day.entries.filter(e => e.planMealId !== replaceMealTag);
  }
  entries.forEach(e => {
    day.entries.push({ ...e, mealType, planMealId: replaceMealTag || undefined });
  });
  recalcDayTotals(day);
  state.dietDays[dateStr] = day;
  commitDietDays();
}

// ==================== 顶部同步状态 & 显式同步弹窗 ====================

function renderSyncPill() {
  const today = localTodayStr();
  const budget = computeDailyBudget(today, state.fpCache, state.syncCfg);
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncPillText');
  const jumpBtn = document.getElementById('jumpFitBtn');
  if (jumpBtn) jumpBtn.href = buildFitJumpUrl(state.syncCfg);

  if (budget.linked) {
    dot.classList.add('linked');
    txt.textContent = `已同步 · ${budget.dayLabel}`;
  } else {
    dot.classList.remove('linked');
    txt.textContent = state.syncCfg.syncKey ? '点此拉取同步' : '4位口令同步';
  }
}

function formatTimeHHMMSS(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function updateSyncModalVisibility(forceManual = false) {
  const key = document.getElementById('cfgSyncKey').value.trim();
  const manualForm = document.getElementById('manualBudgetForm');
  const toggleRow = document.getElementById('manualModeToggleRow');

  if (key.length >= 4 && !forceManual) {
    // 输了 4 位口令：隐藏手动目标表单，只聚焦同步操作与结果！
    manualForm.style.display = 'none';
    toggleRow.style.display = 'block';
  } else {
    manualForm.style.display = 'flex';
    toggleRow.style.display = 'none';
  }
}

function renderSyncReceipt(type, htmlMsg) {
  const box = document.getElementById('syncFeedbackBox');
  if (!htmlMsg) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.className = `sync-feedback ${type}`;
  box.innerHTML = htmlMsg;
}

function openSyncModal() {
  document.getElementById('cfgSyncKey').value = state.syncCfg.syncKey || '';
  document.getElementById('cfgManualKcal').value = state.syncCfg.manualKcal || 1800;
  document.getElementById('cfgManualPro').value = state.syncCfg.manualProtein || 120;
  document.getElementById('cfgManualCarb').value = state.syncCfg.manualCarbs || 180;
  document.getElementById('cfgManualFat').value = state.syncCfg.manualFat || 55;

  updateSyncModalVisibility(false);

  // 如果已有同步缓存，显式展示上次拉取成功的数据摘要
  if (state.fpCache && state.fpCache.profile && state.syncCfg.syncKey.length >= 4) {
    const today = localTodayStr();
    const b = computeDailyBudget(today, state.fpCache, state.syncCfg);
    const p = state.fpCache.profile;
    const goalText = p.fitnessGoal === 'bulk' ? '增肌期' : p.fitnessGoal === 'maintain' ? '维持期' : '减脂期';
    const aiText = (b.aiConfig && b.aiConfig.enabled && b.aiConfig.apiKey) ? 'AI 已就绪' : 'AI 未开启';
    renderSyncReceipt(
      'ok',
      `<strong>✅ 已同步 FitPulse（${formatTimeHHMMSS(state.fpCache.syncedAt)}）</strong><br/>` +
      `体重 ${p.weightKg || '-'}kg · ${goalText} · 今日 <b>${b.dayLabel}</b>（目标 ${b.targetKcal} kcal）<br/>` +
      `今日训练消耗 ${b.burnKcal} kcal · ${aiText}`
    );
  } else {
    renderSyncReceipt('', '');
  }

  document.getElementById('syncModal').classList.add('open');
}

async function runExplicitSync(fromModal = true) {
  const key = fromModal
    ? document.getElementById('cfgSyncKey').value.trim()
    : (state.syncCfg.syncKey || '').trim();

  if (key.length < 4) {
    if (fromModal) renderSyncReceipt('err', '❌ 请输入至少 4 位数字口令后再拉取同步。');
    return;
  }

  state.syncCfg.syncKey = key;
  state.syncCfg.workerUrl = state.syncCfg.workerUrl || FIT_SITE_URL;
  saveSyncConfig(state.syncCfg);
  if (fromModal) {
    updateSyncModalVisibility(false);
    renderSyncReceipt('loading', '⏳ 正在连接 fit.zovoel.me 拉取你的训练档案、今日预算与饮食记录...');
  }

  const fpRes = await pullFitPulseSync(state.syncCfg);
  if (!fpRes.ok) {
    if (fromModal) {
      renderSyncReceipt('err', `<strong>❌ 拉取失败</strong><br/>${escapeHTML(fpRes.message)}<br/><small>请确认你在 fit.zovoel.me 已用同一口令「上传备份」。</small>`);
    }
    renderSyncPill();
    return;
  }

  state.fpCache = loadFitPulseCache();
  const dietRes = await pullDietFromCloud(state.syncCfg);
  if (dietRes.ok && dietRes.days) {
    for (const [d, remoteDay] of Object.entries(dietRes.days)) {
      const localDay = state.dietDays[d];
      if (!localDay || (remoteDay.updatedAt || 0) > (localDay.updatedAt || 0)) {
        state.dietDays[d] = remoteDay;
      }
    }
    saveDietDays(state.dietDays);
  }

  const today = localTodayStr();
  const b = computeDailyBudget(today, state.fpCache, state.syncCfg);
  const p = state.fpCache.profile || {};
  const goalText = p.fitnessGoal === 'bulk' ? '增肌期' : p.fitnessGoal === 'maintain' ? '维持期' : '减脂期';
  const aiText = (b.aiConfig && b.aiConfig.enabled && b.aiConfig.apiKey) ? 'AI 已就绪' : 'AI 未开启';

  if (fromModal) {
    renderSyncReceipt(
      'ok',
      `<strong>✅ 拉取成功！（${formatTimeHHMMSS(Date.now())}）</strong><br/>` +
      `体重 ${p.weightKg || '-'}kg · ${goalText} · 今日 <b>${b.dayLabel}</b>（目标 ${b.targetKcal} kcal）<br/>` +
      `今日训练消耗 ${b.burnKcal} kcal · ${aiText}`
    );
  }

  renderSyncPill();
  renderCurrentFlowStage();
}

// ==================== 本周计划：三步流转渲染 ====================

function renderStepper() {
  const order = ['pick', 'shop', 'execute'];
  const curIdx = order.indexOf(state.flow.stage);
  document.querySelectorAll('#flowStepper .step-pill').forEach(btn => {
    const idx = order.indexOf(btn.dataset.stage);
    btn.classList.toggle('active', idx === curIdx);
    btn.classList.toggle('done', idx < curIdx);
  });
}

function renderCurrentFlowStage() {
  renderSyncPill();
  renderStepper();

  document.getElementById('stagePick').style.display = state.flow.stage === 'pick' ? '' : 'none';
  document.getElementById('stageShop').style.display = state.flow.stage === 'shop' ? '' : 'none';
  document.getElementById('stageExecute').style.display = state.flow.stage === 'execute' ? '' : 'none';

  if (state.flow.stage === 'pick') renderStagePick();
  else if (state.flow.stage === 'shop') renderStageShop();
  else renderStageExecute();
}

const SLOT_PREF_OPTIONS = {
  breakfast: [
    { key: '燕麦', label: '🥣 燕麦酸奶' },
    { key: '吐司', label: '🥪 吐司蛋饼' },
    { key: '鸡蛋', label: '🥚 高蛋白蛋' },
    { key: '玉米', label: '🌽 粗粮' }
  ],
  lunch: [
    { key: '面条', label: '🍜 爱吃面' },
    { key: '米饭', label: '🍚 盖饭/焖饭' },
    { key: '暖胃汤', label: '🍲 汤面/汤锅' },
    { key: '酸辣', label: '🌶️ 辣口味' },
    { key: '牛肉', label: '🥩 牛肉' },
    { key: '鸡肉', label: '🐔 鸡肉' },
    { key: '鱼虾', label: '🐟 鱼虾' }
  ],
  dinner: [
    { key: '暖胃汤', label: '🍲 暖胃汤' },
    { key: '凉拌', label: '🥗 凉拌清爽' },
    { key: '面条', label: '🍜 轻汤面' },
    { key: '酸辣', label: '🌶️ 辣口味' },
    { key: '鱼虾', label: '🐟 鱼虾' },
    { key: '牛肉', label: '🥩 牛肉' }
  ]
};

function getEnabledPickSlots() {
  const slots = [];
  if (state.randBf > 0) slots.push({ key: 'breakfast', label: '🌅 早饭', target: state.randBf });
  if (state.randLunch > 0) slots.push({ key: 'lunch', label: '☀️ 午饭', target: state.randLunch });
  if (state.randDinner > 0) slots.push({ key: 'dinner', label: '🌙 晚饭', target: state.randDinner });
  if (!slots.length) slots.push({ key: 'lunch', label: '☀️ 午饭', target: 5 });
  return slots;
}

function isRecipeSuitedForSlot(recipe, slotKey, prefTokens) {
  if (slotKey === 'breakfast') return recipe.category === 'breakfast';
  if (slotKey === 'lunch') {
    if (recipe.category === 'noodle' || recipe.category === 'ricecooker') return true;
    if (recipe.category === 'soup' && (prefTokens || []).includes('暖胃汤')) return true;
    return recipe.category === 'rice';
  }
  const likesNoodle = (prefTokens || []).some(p => p.includes('面'));
  return ['soup', 'stirfry', 'cold'].includes(recipe.category) ||
    (recipe.category === 'ricecooker' && recipe.calories <= 330) ||
    (likesNoodle && recipe.category === 'noodle' && recipe.calories <= 440);
}

function renderStagePick() {
  document.querySelectorAll('#pickBudgetPills .b-pill').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.budget) === (state.flow.weeklyBudgetYuan || 150));
  });
  document.getElementById('cntBf').textContent = state.randBf;
  document.getElementById('cntLunch').textContent = state.randLunch;
  document.getElementById('cntDinner').textContent = state.randDinner;

  // 只展示餐数 > 0 的板块
  const slots = getEnabledPickSlots();
  if (!slots.some(s => s.key === state.activePickSlot)) {
    state.activePickSlot = slots[0].key;
  }
  const pm = state.flow.pickedByMeal || { breakfast: [], lunch: [], dinner: [] };
  const curSlotObj = slots.find(s => s.key === state.activePickSlot) || slots[0];

  document.getElementById('pickMealSlotBar').innerHTML = slots.map(s => {
    const cur = (pm[s.key] || []).length;
    const isFull = cur >= s.target;
    return `
      <button class="slot-tab ${state.activePickSlot === s.key ? 'active' : ''} ${isFull ? 'filled' : ''}" data-pick-slot="${s.key}">
        <span>${s.label}</span>
        <span class="slot-cnt">${isFull ? '✓ ' : ''}${cur}/${s.target}</span>
      </button>
    `;
  }).join('');

  // 当前板块专属的极简口味倾向条 + 单栏随机按钮
  const activePrefs = state.slotPrefs[state.activePickSlot] || [];
  const prefOpts = SLOT_PREF_OPTIONS[state.activePickSlot] || [];
  document.getElementById('slotPrefBar').innerHTML = `
    <div class="slot-pref-top">
      <span class="slot-pref-title">${curSlotObj.label}倾向（可多选，不选则综合推）</span>
      <button type="button" class="btn-slot-dice" id="randomCurrentSlotBtn">🎲 随机选${curSlotObj.target}道${curSlotObj.label.slice(-2)}</button>
    </div>
    <div class="slot-pref-chips">
      ${prefOpts.map(o => `
        <button type="button" class="sp-chip ${activePrefs.includes(o.key) ? 'active' : ''}" data-slot-pref="${o.key}">${o.label}</button>
      `).join('')}
    </div>
  `;

  // 只展示当前板块对应的菜谱（自动把符合当前板块口味倾向的排最前面，不再强行砍掉米饭！）
  const all = getAllCatalogRecipes(state.flow).filter(r => r.category !== 'sauce');
  let list = all.filter(r => isRecipeSuitedForSlot(r, state.activePickSlot, activePrefs));
  const curSlotPicked = new Set(pm[state.activePickSlot] || []);

  list.sort((a, b) => {
    const pDiff = (curSlotPicked.has(b.id) ? 1 : 0) - (curSlotPicked.has(a.id) ? 1 : 0);
    if (pDiff !== 0) return pDiff;
    return scorePreferenceMatch(b, activePrefs) - scorePreferenceMatch(a, activePrefs);
  });

  document.getElementById('pickGrid').innerHTML = list.map((r, idx) => {
    const isPicked = curSlotPicked.has(r.id);
    const delay = Math.min(idx, 10) * 18;
    return `
      <article class="v-card ${isPicked ? 'picked' : ''}" style="animation-delay:${delay}ms" data-toggle-pick="${r.id}">
        <div class="v-img-wrap">
          <img src="${getRecipeImage(r)}" alt="${escapeHTML(r.name)}" loading="lazy" />
          <div class="v-scrim"></div>
          <span class="v-cal-pill">🔥 ${r.calories} · 蛋白${r.protein}g</span>
          <span class="v-check-badge">${isPicked ? '✓' : '+'}</span>
        </div>
        <div class="v-body">
          <div class="v-title">${escapeHTML(r.name)}</div>
          <div class="v-meta">
            <span class="v-ings">${r.ingredients.slice(0, 3).map(escapeHTML).join(' · ')}</span>
            <button type="button" class="text-btn" data-open-detail="${r.id}">做法</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  syncPickedIdsFromSlots(state.flow);
  const pickedRecipes = getPickedRecipes(state.flow);
  const sumEl = document.getElementById('pickSummaryText');
  const slotSummary = slots.map(s => `${s.label.slice(-2)} ${(pm[s.key] || []).length}/${s.target}`).join(' · ');
  sumEl.textContent = pickedRecipes.length ? slotSummary : `先挑${curSlotObj.label.slice(-2)}，或点「🎲 随机选」`;
}

// ---------- Step 2: 智能收敛替菜 & 核对买菜清单 ----------
function renderStageShop() {
  const pickedRecipes = getPickedRecipes(state.flow);
  const frag = analyzeIngredientFragmentation(pickedRecipes, state.customPrices);

  // 1. 视觉化「替换前 → 替换后」智能省菜卡片 + 全部一键优化
  const adviceEl = document.getElementById('smartAdviceContainer');
  if ((frag.tooManyVegs || frag.tooManyMeats) && frag.suggestions.length > 0) {
    const allCatalog = getAllCatalogRecipes(state.flow);
    const byId = new Map(allCatalog.map(r => [r.id, r]));
    const totalSavedYuan = Number(frag.suggestions.reduce((s, x) => s + (x.savedYuan || 0), 0).toFixed(1));
    adviceEl.innerHTML = `
      <div class="advice-card">
        <div class="advice-top">
          <div>
            <div class="advice-head">💡 蔬菜/肉类偏杂（${frag.vegCount}菜 / ${frag.meatCount}肉）</div>
            <div class="advice-sub">可替换为复用已有食材的同热量菜，少买不易浪费</div>
          </div>
          <button class="btn btn-primary" id="applyAllSwapsBtn">✨ 全部一键优化（省 ¥${totalSavedYuan}）</button>
        </div>
        <div class="swap-visual-list">
          ${frag.suggestions.map(s => {
            const fromR = byId.get(s.fromId);
            const toR = byId.get(s.toId);
            return `
              <div class="swap-visual-card">
                <div class="swap-compare-row">
                  <div class="swap-side before">
                    <img class="swap-thumb" src="${getRecipeImage(fromR)}" alt="${escapeHTML(s.fromName)}" />
                    <div class="swap-info">
                      <div class="swap-lbl">替换前</div>
                      <div class="swap-dish">${escapeHTML(s.fromName)}</div>
                    </div>
                  </div>
                  <div class="swap-arrow-circle">→</div>
                  <div class="swap-side after">
                    <img class="swap-thumb" src="${getRecipeImage(toR)}" alt="${escapeHTML(s.toName)}" />
                    <div class="swap-info">
                      <div class="swap-lbl">替换后</div>
                      <div class="swap-dish">${escapeHTML(s.toName)}</div>
                    </div>
                  </div>
                </div>
                <div class="swap-card-foot">
                  <span>少买：<b>${s.savedIngredients.map(escapeHTML).join('、')}</b> · <span class="swap-save-pill">省 ¥${s.savedYuan}</span></span>
                  <button class="text-btn" data-apply-swap-from="${s.fromId}" data-apply-swap-to="${s.toId}">只换这道</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (pickedRecipes.length > 0) {
    adviceEl.innerHTML = `
      <div class="sync-feedback ok" style="margin-bottom:14px;">
        ✅ <strong>食材结构很合理！</strong>本周共 ${frag.vegCount} 种蔬菜、${frag.meatCount} 种肉类，复用率高不易浪费。
      </div>
    `;
  } else {
    adviceEl.innerHTML = '';
  }

  // 2. 已选菜品小览
  document.getElementById('shopPickedTitle').textContent = `本周已选菜品（${pickedRecipes.length} 道）`;
  document.getElementById('shopPickedChips').innerHTML = pickedRecipes.map(r => `
    <span class="f-chip" style="display:inline-flex; align-items:center; gap:5px;">
      <span style="cursor:pointer;" data-open-detail="${r.id}">${escapeHTML(r.name)}</span>
      <button data-remove-picked="${r.id}" style="color:var(--ink-light);">×</button>
    </span>
  `).join('');

  // 3. 分类小象买菜清单
  const { groups, totalCost } = buildGroceryFromPicked(pickedRecipes, state.flow.extraGroceries, state.customPrices);
  const budgetYuan = state.flow.weeklyBudgetYuan || 150;
  const isOver = totalCost > budgetYuan * 1.08;

  document.getElementById('shopGroceryCard').innerHTML = `
    <div class="card-head-row" style="margin-bottom: 6px;">
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span class="section-title">🛒 本周买菜清单（小象参考价）</span>
        <span class="cost-badge ${isOver ? 'over' : ''}">预计 ¥${totalCost} / 预算 ¥${budgetYuan}</span>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button class="f-chip" id="openPriceCalibBtn">🏷️ 粘贴小象订单校准</button>
        <button class="f-chip" id="copyShopListBtn">📋 复制清单</button>
      </div>
    </div>
    <p class="muted-tip" style="margin-bottom:10px;">点任意 <b>¥价格</b> 可直接改成本地小象特价；下面也可手动追加本周想顺手买的菜或水果。</p>
    ${groups.map(g => `
      <div class="grocery-group">
        <div class="filter-label">${g.title}</div>
        <div class="grocery-grid">
          ${g.items.map(it => `
            <div class="grocery-item">
              <label style="display:flex; align-items:center; gap:6px; flex:1; cursor:pointer; min-width:0;">
                <input type="checkbox" data-gcheck="${escapeHTML(it.name)}" ${state.groceryChecked[it.name] ? 'checked' : ''} />
                <span>${escapeHTML(it.name)}</span>
                <span class="grocery-hint">${escapeHTML(it.hint)}</span>
              </label>
              <button type="button" class="price-pill" data-edit-price="${escapeHTML(it.name)}" data-cur-price="${it.unitPrice}" data-unit-lbl="${escapeHTML(it.unitLabel)}">¥${it.estYuan}</button>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('')}
    <div class="input-row" style="margin-top: 14px;">
      <input type="text" id="extraGroceryInput" class="clean-input" placeholder="手动加一条要买的菜（如：苹果、无糖酸奶、蒜）..." />
      <button type="button" class="btn btn-ghost" id="addExtraGroceryBtn">＋ 加进清单</button>
    </div>
  `;
}

// ---------- Step 3: 今日与后两天执行视图 ----------
function ensureScheduleExists() {
  if (!state.flow.schedule || !Array.isArray(state.flow.schedule.days) || !state.flow.schedule.days.length) {
    const picked = getPickedRecipes(state.flow);
    state.flow.schedule = buildScheduleFromPicked(picked, localTodayStr(), state.fpCache, state.syncCfg);
    saveFlowState(state.flow);
  }
}

function renderStageExecute() {
  ensureScheduleExists();
  const sched = state.flow.schedule;
  const todayStr = localTodayStr();

  // 找到今天在 7 天计划里的下标（若今天在计划内，则显示 今天/明天/后天；否则按 0/1/2）
  let todayIdx = sched.days.findIndex(d => d.date === todayStr);
  if (todayIdx < 0) todayIdx = 0;

  const activeIdx = Math.min(sched.days.length - 1, Math.max(0, todayIdx + state.execDayOffset));
  const activeDay = sched.days[activeIdx];
  const budget = computeDailyBudget(activeDay.date, state.fpCache, state.syncCfg);
  const dayLog = getDayLog(activeDay.date);

  // 1. 今天 / 明天 / 后天 切换胶囊
  const labels = ['今天', '明天', '后天'];
  document.getElementById('execDayTabs').innerHTML = [0, 1, 2].map(offset => {
    const idx = todayIdx + offset;
    if (idx >= sched.days.length) return '';
    return `<button class="day-tab ${state.execDayOffset === offset ? 'active' : ''}" data-exec-offset="${offset}">${labels[offset]} · ${sched.days[idx].date.slice(5)}</button>`;
  }).join('') + `<button class="day-tab ${state.showFullWeek ? 'active' : ''}" id="toggleFullWeekBtn">${state.showFullWeek ? '收起整周' : '整周 7 天'}</button>`;

  // 2. 今日预算与进度条
  document.getElementById('execDayBadge').textContent = budget.linked
    ? `${budget.dayLabel}${budget.burnKcal > 0 ? ` · 练消耗 ${budget.burnKcal} kcal` : ''}`
    : `目标 ${budget.targetKcal} kcal`;

  const remain = Math.round(budget.targetKcal - dayLog.totalKcal);
  const remainEl = document.getElementById('execRemainNum');
  remainEl.textContent = remain >= 0 ? remain : `+${Math.abs(remain)}`;
  remainEl.classList.toggle('over', remain < 0);
  document.getElementById('execRemainSub').textContent = remain >= 0
    ? `还可摄入 kcal · 已吃 ${dayLog.totalKcal} / 目标 ${budget.targetKcal}`
    : `已超出目标 kcal · 已吃 ${dayLog.totalKcal} / 目标 ${budget.targetKcal}`;

  const pct = (v, t) => Math.min(100, Math.round((v / Math.max(1, t)) * 100));
  document.getElementById('execProText').textContent = `${Math.round(dayLog.totalProtein)}/${budget.targetProtein}g`;
  document.getElementById('execCarbText').textContent = `${Math.round(dayLog.totalCarbs)}/${budget.targetCarbs}g`;
  document.getElementById('execFatText').textContent = `${Math.round(dayLog.totalFat)}/${budget.targetFat}g`;
  document.getElementById('execProFill').style.width = pct(dayLog.totalProtein, budget.targetProtein) + '%';
  document.getElementById('execCarbFill').style.width = pct(dayLog.totalCarbs, budget.targetCarbs) + '%';
  document.getElementById('execFatFill').style.width = pct(dayLog.totalFat, budget.targetFat) + '%';

  // 3. 整周 7 天折叠预览
  const fw = document.getElementById('fullWeekDrawer');
  if (state.showFullWeek) {
    fw.style.display = '';
    fw.innerHTML = `<div class="filter-label" style="margin-bottom:8px;">本周 7 天总览（点击某天直接查看）</div>` +
      sched.days.map((d, i) => `
        <div class="extra-entry-row" style="cursor:pointer;" data-jump-day-idx="${i}">
          <span><b>${escapeHTML(d.title)}</b> · ${d.meals.map(m => escapeHTML(m.name)).join(' / ')}</span>
          <span class="muted-tip">${d.meals.reduce((s, m) => s + m.kcal, 0)} kcal</span>
        </div>
      `).join('');
  } else {
    fw.style.display = 'none';
  }

  // 4. 当天三餐视觉执行卡片（完美复刻 / 自定义克重）
  document.getElementById('execMealCards').innerHTML = activeDay.meals.map(m => {
    const isDone = m.status === 'perfect' || m.status === 'custom';
    return `
      <article class="exec-meal-card ${isDone ? 'done' : ''}">
        <img class="exec-img" src="${m.image || 'images/rice-chicken.jpg'}" alt="${escapeHTML(m.name)}" data-open-detail="${m.recipeId || ''}" />
        <div class="exec-body">
          <div class="exec-top">
            <div>
              <div><span class="meal-badge">${MEAL_LABELS[m.mealType]}</span><span class="exec-title" data-open-detail="${m.recipeId || ''}">${escapeHTML(m.name)}</span></div>
              <div class="exec-meta">标准 ${m.kcal} kcal · 蛋白 ${m.protein}g · 碳水 ${m.carbs}g · 脂肪 ${m.fat}g</div>
              ${m.portionNote ? `<div class="exec-note">💡 ${escapeHTML(m.portionNote)}</div>` : ''}
            </div>
            <button class="text-btn" data-open-detail="${m.recipeId || ''}">看做法 →</button>
          </div>
          <div class="exec-actions">
            ${isDone
              ? `<span class="done-stamp">✅ ${m.status === 'perfect' ? '已完美复刻' : '已按自定义克重记账'}（${m.loggedKcal} kcal）</span>
                 <button class="f-chip" data-open-cw-day="${activeIdx}" data-open-cw-meal="${m.id}">重新调整克重</button>`
              : `<button class="btn btn-primary" data-perfect-day="${activeIdx}" data-perfect-meal="${m.id}">✅ 完美复刻 (${m.kcal} kcal)</button>
                 <button class="btn btn-ghost" data-open-cw-day="${activeIdx}" data-open-cw-meal="${m.id}">⚖️ 自定义克重</button>`
            }
          </div>
        </div>
      </article>
    `;
  }).join('');

  // 5. 今日额外饮食记录
  const extraEntries = dayLog.entries.filter(e => !e.planMealId);
  const extraListEl = document.getElementById('extraDietList');
  if (!extraEntries.length) {
    extraListEl.innerHTML = `<div class="muted-tip">暂无额外加餐或外卖记录</div>`;
  } else {
    extraListEl.innerHTML = extraEntries.map(e => `
      <div class="extra-entry-row">
        <span><b>${escapeHTML(e.name)}</b> <small class="muted-tip">${escapeHTML(e.weightModeLabel || '净重')} ${e.grams}g</small></span>
        <span><b>${e.kcal} kcal</b> <button data-del-extra="${e.id}" style="color:var(--ink-light); margin-left:6px;">×</button></span>
      </div>
    `).join('');
  }
}

// ==================== 自定义克重弹窗 ====================

function openCustomWeightModal(dayIdx, mealId) {
  const day = state.flow.schedule.days[dayIdx];
  const meal = day && day.meals.find(m => m.id === mealId);
  if (!meal) return;

  state.cwContext = { dayIdx, mealId };
  document.getElementById('cwTitle').textContent = `自定义克重 · ${meal.name}`;
  const r = getAllCatalogRecipes(state.flow).find(x => x.id === meal.recipeId);
  const preset = r && r.ingredientAmounts && r.ingredientAmounts.length
    ? r.ingredientAmounts.join('，')
    : `${meal.name} 1份`;

  const input = document.getElementById('cwInput');
  input.value = preset;
  updateCustomWeightPreview();
  document.getElementById('customWeightModal').classList.add('open');
}

function updateCustomWeightPreview() {
  const txt = document.getElementById('cwInput').value.trim();
  const prev = document.getElementById('cwPreview');
  if (!txt) { prev.textContent = '输入食物和克重后实时预览热量...'; return; }
  const items = parseFoodInput(txt);
  const sumKcal = items.reduce((s, x) => s + x.kcal, 0);
  const sumPro = items.reduce((s, x) => s + x.protein, 0);
  const sumCarb = items.reduce((s, x) => s + x.carbs, 0);
  const sumFat = items.reduce((s, x) => s + x.fat, 0);
  prev.innerHTML = `<strong>实时预览：共 ${sumKcal} kcal</strong>（蛋白 ${Math.round(sumPro)}g · 碳水 ${Math.round(sumCarb)}g · 脂肪 ${Math.round(sumFat)}g）<br/>` +
    items.map(x => `${escapeHTML(x.name)} ${x.weightModeLabel}${x.grams}g (${x.kcal}kcal)`).join(' + ');
}

// ==================== 菜谱详情弹窗 ====================

// 根据菜谱实际来源，只列出对应的教程平台渠道（不再每道菜硬塞三个平台）
function getSourcePlatformLinks(recipe) {
  const urls = getPlatformUrls(recipe);
  const src = String(recipe.source || '');
  const list = [];
  if (src.includes('小红书')) list.push({ cls: 'xhs', label: '📕 小红书原教程', url: urls.xhs });
  if (src.includes('抖音')) list.push({ cls: 'dy', label: '🎵 抖音原教程', url: urls.dy });
  if (src.includes('B站') || src.includes('b站')) list.push({ cls: 'bili', label: '📺 B站原教程', url: urls.bili });
  // 若无特定平台标记（家常菜/地方名面），默认仅列 B 站教学视频渠道
  if (!list.length) {
    list.push({ cls: 'bili', label: '📺 B站做法视频', url: urls.bili });
  }
  return list;
}

function openRecipeDetail(id) {
  const r = getAllCatalogRecipes(state.flow).find(x => x.id === id);
  if (!r) return;
  const channels = getSourcePlatformLinks(r);
  const isPicked = state.flow.pickedIds.includes(r.id);

  document.getElementById('detailHeroImg').src = getRecipeImage(r);
  document.getElementById('detailTitle').textContent = r.name;
  document.getElementById('detailMeta').textContent = `${r.calories} kcal · 蛋白 ${r.protein}g · 碳水 ${r.carbs}g · 脂肪 ${r.fat}g · ${(r.cookwares || []).join('/')} · ${r.time || 15}分钟`;

  const ings = (r.ingredientAmounts && r.ingredientAmounts.length) ? r.ingredientAmounts : r.ingredients;
  document.getElementById('detailBody').innerHTML = `
    <div>
      <div class="filter-label">准备食材</div>
      <div class="chip-row">${ings.map(i => `<span class="f-chip">${escapeHTML(i)}</span>`).join('')}</div>
    </div>
    ${r.seasonings && r.seasonings.length ? `<div><div class="filter-label">调料</div><p class="muted-tip">${r.seasonings.map(escapeHTML).join(' · ')}</p></div>` : ''}
    <div>
      <div class="filter-label">做法步骤</div>
      <ol class="detail-list">
        ${(r.steps || ['少油少盐快炒或蒸煮即可']).map((s, idx) => `<li><span class="step-dot">${idx + 1}</span><span>${escapeHTML(s)}</span></li>`).join('')}
      </ol>
    </div>
    ${r.tip ? `<div class="tip-note">💡 ${escapeHTML(r.tip)}</div>` : ''}
    <div>
      <div class="filter-label">来源教程渠道${r.source ? `（${escapeHTML(r.source)}）` : ''}</div>
      <div class="chip-row">
        ${channels.map(c => `<a class="plat-link ${c.cls}" href="${c.url}" target="_blank" rel="noopener">${c.label}</a>`).join('')}
      </div>
    </div>
  `;

  document.getElementById('detailFooter').innerHTML = `
    <button class="btn btn-ghost" id="detailPickToggleBtn">${isPicked ? '✓ 已在本周菜池' : '＋ 加入本周菜池'}</button>
    <button class="btn btn-primary" id="detailLogTodayBtn">＋ 直接记入今日饮食</button>
  `;

  document.getElementById('detailPickToggleBtn').onclick = () => {
    const idx = state.flow.pickedIds.indexOf(r.id);
    if (idx >= 0) state.flow.pickedIds.splice(idx, 1);
    else state.flow.pickedIds.push(r.id);
    saveFlowState(state.flow);
    openRecipeDetail(r.id);
    if (state.mainTab === 'flow') renderCurrentFlowStage();
  };

  document.getElementById('detailLogTodayBtn').onclick = () => {
    logEntriesToDate(localTodayStr(), [{
      id: 'diet-' + Date.now(),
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
    }], 'lunch');
    closeModal('detailModal');
    showToast(`已记入今日饮食（+${r.calories} kcal）`);
    if (state.flow.stage === 'execute') renderStageExecute();
  };

  document.getElementById('detailModal').classList.add('open');
}

// ==================== 独立「找菜谱」页 ====================

function normalizeIng(term) {
  const cleaned = term.trim().toLowerCase();
  if (!cleaned) return '';
  for (const [alias, canonical] of Object.entries(INGREDIENT_ALIASES)) {
    if (cleaned === alias.toLowerCase()) return canonical;
  }
  return cleaned;
}

const ING_EMOJI = {
  '鸡胸肉': '🍗', '去皮鸡腿肉': '🍗', '牛肉': '🥩', '肥牛卷': '🥩', '猪里脊': '🥓',
  '虾仁': '🍤', '虾滑': '🍤', '巴沙鱼': '🐟', '鱿鱼': '🦑', '鸡蛋': '🥚', '鸡爪': '🍗',
  '番茄': '🍅', '西兰花': '🥦', '包菜': '🥬', '洋葱': '🧅', '黄瓜': '🥒', '西葫芦': '🥒',
  '生菜': '🥬', '菠菜': '🥬', '白菜': '🥬', '青椒': '🫑', '胡萝卜': '🥕', '土豆': '🥔',
  '菌菇': '🍄', '金针菇': '🍄', '口蘑': '🍄', '香菇': '🍄', '木耳': '🍄', '冬瓜': '🍈',
  '白萝卜': '🥕', '芹菜': '🌿', '豆芽': '🌱', '花菜': '🥦', '海带': '🌿', '泡菜': '🌶️', '山药': '🍠',
  '豆腐': '🧈', '豆皮': '🧈', '手擀面': '🍜', '荞麦面': '🍜', '意大利面': '🍝', '魔芋面': '🍜',
  '杂粮饭': '🍚', '燕麦': '🥣', '全麦吐司': '🍞', '玉米': '🌽', '南瓜': '🎃',
  '红薯': '🍠', '紫薯': '🍠', '纯牛奶': '🥛', '无糖酸奶': '🥣', '香蕉': '🍌', '皮蛋': '🥚'
};

function renderRecipePage() {
  document.getElementById('recipeCatStrip').innerHTML = CATEGORIES.map(c => `
    <button class="cat-pill ${state.recipeCategory === c.id ? 'active' : ''}" data-rcat="${c.id}">${c.icon} ${c.label}</button>
  `).join('');

  document.getElementById('quickIngTabs').innerHTML = QUICK_INGREDIENTS.map((g, i) => `
    <button class="fg-tab ${i === state.activeQuickGroup ? 'active' : ''}" data-qgroup="${i}">${g.group}</button>
  `).join('');
  document.getElementById('quickIngChips').innerHTML = QUICK_INGREDIENTS[state.activeQuickGroup].items.map(ing => `
    <button class="ing-tile ${state.selectedIngs.includes(ing) ? 'active' : ''}" data-pick-ing="${ing}">
      ${ING_EMOJI[ing] || '🥗'} ${ing}
    </button>
  `).join('');

  // 互动冰箱托盘
  const bar = document.getElementById('selectedIngsBar');
  if (!state.selectedIngs.length) {
    bar.innerHTML = `<span class="tray-placeholder">点下方食材放进冰箱，菜谱自动匹配...</span>`;
  } else {
    bar.innerHTML = state.selectedIngs.map(ing => `
      <span class="tray-pill">${ING_EMOJI[ing] || '🥗'} ${escapeHTML(ing)} <button data-rm-ing="${escapeHTML(ing)}" style="color:#2b1d04; font-weight:800;">×</button></span>
    `).join('') + `<button class="fg-tab" id="clearIngsBtn" style="margin-left:auto;">清空</button>`;
  }

  const inputTerms = state.recipeQuery.split(/[\s,，、;；/+]+/).map(s => s.trim()).filter(Boolean);
  const allTerms = Array.from(new Set([...state.selectedIngs, ...inputTerms]));

  let results = getAllCatalogRecipes(state.flow)
    .filter(r => {
      if (state.recipeCategory !== 'all' && r.category !== state.recipeCategory) return false;
      if (state.cookware !== 'all' && !(r.cookwares || []).includes(state.cookware)) return false;
      return true;
    })
    .map(r => {
      const matched = [];
      const missing = [];
      (r.ingredients || []).forEach(ing => {
        const hit = allTerms.some(t => {
          const norm = normalizeIng(t).toLowerCase();
          return ing.toLowerCase().includes(norm) || norm.includes(ing.toLowerCase());
        });
        if (hit) matched.push(ing);
        else missing.push(ing);
      });
      let textHit = 0;
      if (inputTerms.length) {
        const hay = `${r.name} ${r.categoryLabel} ${(r.ingredients || []).join(' ')}`.toLowerCase();
        inputTerms.forEach(t => {
          if (hay.includes(t.toLowerCase()) || hay.includes(normalizeIng(t).toLowerCase())) textHit++;
          if (t.includes('面') && r.category === 'noodle') textHit++;
          if (t.includes('饭') && (r.category === 'rice' || r.category === 'ricecooker')) textHit++;
          if (t.includes('汤') && r.category === 'soup') textHit++;
        });
      }
      const ratio = r.ingredients.length ? matched.length / r.ingredients.length : 0;
      return { recipe: r, matched, missing, textHit, score: matched.length * 10 + ratio * 8 + textHit * 6 };
    });

  if (allTerms.length) results = results.filter(x => x.matched.length > 0 || x.textHit > 0);
  results.sort((a, b) => {
    if (state.sortBy === 'cal-asc') return a.recipe.calories - b.recipe.calories;
    if (state.sortBy === 'pro-desc') return b.recipe.protein - a.recipe.protein;
    if (state.sortBy === 'time-asc') return (a.recipe.time || 15) - (b.recipe.time || 15);
    if (b.score !== a.score) return b.score - a.score;
    return a.recipe.calories - b.recipe.calories;
  });

  const fullMatchCount = allTerms.length ? results.filter(x => x.missing.length === 0 && x.matched.length > 0).length : 0;
  document.getElementById('recipeCountText').textContent = allTerms.length
    ? `✨ 匹配到 ${results.length} 道减脂餐${fullMatchCount ? `（其中 ${fullMatchCount} 道现有食材直接开做！）` : ''}`
    : `共 ${results.length} 道减脂餐 · 点上方食材按冰箱库存匹配`;

  const grid = document.getElementById('recipeGrid');
  if (!results.length) {
    grid.innerHTML = `<div class="muted-tip" style="grid-column:1/-1; text-align:center; padding:32px;">冰箱这组菜暂时没匹配到，试试少选一两样食材吧！</div>`;
    return;
  }

  grid.innerHTML = results.map(({ recipe: r, matched, missing }) => {
    const badge = allTerms.length && matched.length > 0
      ? `<span class="v-match-badge">${missing.length === 0 ? '✅ 直接开做' : `还差 ${missing.length} 样`}</span>`
      : '';
    return `
      <article class="v-card" data-open-detail="${r.id}">
        <div class="v-img-wrap">
          <img src="${getRecipeImage(r)}" alt="${escapeHTML(r.name)}" loading="lazy" />
          <div class="v-scrim"></div>
          <span class="v-cal-pill">🔥 ${r.calories} · 蛋白${r.protein}g</span>
          ${badge}
        </div>
        <div class="v-body">
          <div class="v-title">${escapeHTML(r.name)}</div>
          <div class="v-meta">
            <span class="v-ings">${allTerms.length && missing.length ? `缺：${missing.slice(0, 2).map(escapeHTML).join('·')}` : (r.ingredients || []).slice(0, 3).map(escapeHTML).join(' · ')}</span>
            <span>⏱ ${r.time || 15}分</span>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

// ==================== 全局事件绑定 ====================

function initEvents() {
  // 顶栏 2 主入口
  document.querySelectorAll('[data-main-tab]').forEach(btn => {
    btn.onclick = () => {
      state.mainTab = btn.dataset.mainTab;
      document.querySelectorAll('[data-main-tab]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('viewFlow').style.display = state.mainTab === 'flow' ? '' : 'none';
      document.getElementById('viewRecipe').style.display = state.mainTab === 'recipe' ? '' : 'none';
      if (state.mainTab === 'flow') renderCurrentFlowStage();
      else renderRecipePage();
    };
  });

  // 顶部三步进度条
  document.getElementById('flowStepper').onclick = e => {
    const btn = e.target.closest('[data-stage]');
    if (!btn) return;
    const targetStage = btn.dataset.stage;
    if (targetStage === 'shop' && !state.flow.pickedIds.length) {
      showToast('先选几道本周想吃的菜，或者点「✨ 帮我智能预选」');
      return;
    }
    state.flow.stage = targetStage;
    saveFlowState(state.flow);
    renderCurrentFlowStage();
  };

  // 同步弹窗
  document.getElementById('syncPillBtn').onclick = openSyncModal;
  document.getElementById('cfgSyncKey').oninput = () => updateSyncModalVisibility(false);
  document.getElementById('showManualFallbackBtn').onclick = () => updateSyncModalVisibility(true);
  document.getElementById('pullNowBtn').onclick = () => runExplicitSync(true);
  document.getElementById('manualBudgetForm').onsubmit = e => {
    e.preventDefault();
    state.syncCfg.manualKcal = Number(document.getElementById('cfgManualKcal').value) || 1800;
    state.syncCfg.manualProtein = Number(document.getElementById('cfgManualPro').value) || 120;
    state.syncCfg.manualCarbs = Number(document.getElementById('cfgManualCarb').value) || 180;
    state.syncCfg.manualFat = Number(document.getElementById('cfgManualFat').value) || 55;
    saveSyncConfig(state.syncCfg);
    closeModal('syncModal');
    renderCurrentFlowStage();
    showToast('已保存本地手动预算');
  };

  // Step 1 事件：预算胶囊 + 早午晚餐数步进 + 板块切换 + 当前板块独立口味倾向与单栏随机
  document.getElementById('pickBudgetPills').onclick = e => {
    const p = e.target.closest('[data-budget]');
    if (!p) return;
    state.flow.weeklyBudgetYuan = Number(p.dataset.budget) || 150;
    saveFlowState(state.flow);
    renderStagePick();
  };

  document.querySelectorAll('[data-step-meal]').forEach(btn => {
    btn.onclick = () => {
      const m = btn.dataset.stepMeal;
      const d = Number(btn.dataset.delta);
      if (m === 'bf') state.randBf = Math.max(0, Math.min(7, state.randBf + d));
      if (m === 'lunch') state.randLunch = Math.max(0, Math.min(7, state.randLunch + d));
      if (m === 'dinner') state.randDinner = Math.max(0, Math.min(7, state.randDinner + d));
      renderStagePick();
    };
  });

  document.getElementById('pickMealSlotBar').onclick = e => {
    const t = e.target.closest('[data-pick-slot]');
    if (!t) return;
    state.activePickSlot = t.dataset.pickSlot;
    renderStagePick();
  };

  document.getElementById('slotPrefBar').onclick = e => {
    const pBtn = e.target.closest('[data-slot-pref]');
    if (pBtn) {
      const val = pBtn.dataset.slotPref;
      const arr = state.slotPrefs[state.activePickSlot] || [];
      const idx = arr.indexOf(val);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(val);
      state.slotPrefs[state.activePickSlot] = arr;
      renderStagePick();
      return;
    }
    if (e.target.id === 'randomCurrentSlotBtn') {
      const slots = getEnabledPickSlots();
      const curSlot = slots.find(s => s.key === state.activePickSlot) || slots[0];
      const slotKey = curSlot.key;
      const prefs = [...(state.slotPrefs[slotKey] || [])];
      const prev = (state.flow.pickedByMeal && state.flow.pickedByMeal[slotKey]) || [];
      const res = smartRandomRecommend({
        budgetYuan: state.flow.weeklyBudgetYuan || 150,
        bfCount: slotKey === 'breakfast' ? curSlot.target : 0,
        lunchCount: slotKey === 'lunch' ? curSlot.target : 0,
        dinnerCount: slotKey === 'dinner' ? curSlot.target : 0,
        preferences: prefs,
        prevPickedIds: prev,
        customPrices: state.customPrices
      });
      if (!state.flow.pickedByMeal) state.flow.pickedByMeal = { breakfast: [], lunch: [], dinner: [] };
      state.flow.pickedByMeal[slotKey] = (res.byMeal && res.byMeal[slotKey]) ? res.byMeal[slotKey] : res;
      syncPickedIdsFromSlots(state.flow);
      saveFlowState(state.flow);
      renderStagePick();
      showToast(`🎲 已按当前口味随机选好 ${curSlot.target} 道${curSlot.label.slice(-2)}（已置顶）`);
    }
  };
  document.getElementById('pickGrid').onclick = e => {
    const detailBtn = e.target.closest('[data-open-detail]');
    if (detailBtn) { openRecipeDetail(detailBtn.dataset.openDetail); return; }
    const card = e.target.closest('[data-toggle-pick]');
    if (!card) return;
    const id = card.dataset.togglePick;
    if (!state.flow.pickedByMeal) state.flow.pickedByMeal = { breakfast: [], lunch: [], dinner: [] };
    const slotArr = state.flow.pickedByMeal[state.activePickSlot] || [];
    const idx = slotArr.indexOf(id);
    if (idx >= 0) {
      slotArr.splice(idx, 1);
    } else {
      slotArr.push(id);
    }
    state.flow.pickedByMeal[state.activePickSlot] = slotArr;
    syncPickedIdsFromSlots(state.flow);
    saveFlowState(state.flow);

    // 如果当前栏刚好选满目标餐数，自动平滑引导切到下一个还没选满的栏位！
    const slots = getEnabledPickSlots();
    const curSlot = slots.find(s => s.key === state.activePickSlot);
    if (idx < 0 && curSlot && slotArr.length === curSlot.target) {
      const nextUnfilled = slots.find(s => s.key !== state.activePickSlot && (state.flow.pickedByMeal[s.key] || []).length < s.target);
      if (nextUnfilled) {
        state.activePickSlot = nextUnfilled.key;
        state.pickCategory = 'all';
        showToast(`${curSlot.label.slice(-2)}已选满 ${curSlot.target} 道，已自动切到「${nextUnfilled.label}」`);
      } else {
        showToast('所有餐次都已选满！可以点底部「核对买菜 →」了');
      }
    }
    renderStagePick();
  };
  document.getElementById('goToShopBtn').onclick = () => {
    if (!state.flow.pickedIds.length) {
      showToast('至少选 1 道菜，或点「✨ 帮我智能预选」');
      return;
    }
    state.flow.stage = 'shop';
    saveFlowState(state.flow);
    renderCurrentFlowStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 自己加一道菜弹窗
  document.getElementById('openCustomDishBtn').onclick = () => document.getElementById('customDishModal').classList.add('open');
  document.getElementById('customDishForm').onsubmit = e => {
    e.preventDefault();
    const cat = document.getElementById('cdCategory').value;
    const ings = document.getElementById('cdIngredients').value.split(/[\s,，、]+/).map(s => s.trim()).filter(Boolean);
    const dish = {
      id: 'user-' + Date.now(),
      name: document.getElementById('cdName').value.trim(),
      category: cat,
      categoryLabel: '自选菜',
      cookwares: ['炒锅'],
      time: 15,
      calories: Number(document.getElementById('cdCalories').value) || 420,
      protein: 30, carbs: 42, fat: 12,
      ingredients: ings,
      ingredientAmounts: ings,
      steps: ['按自己习惯少油少盐烹制即可。']
    };
    state.flow.customDishes.unshift(dish);
    state.flow.pickedIds.unshift(dish.id);
    saveFlowState(state.flow);
    e.target.reset();
    closeModal('customDishModal');
    renderStagePick();
    showToast(`已将「${dish.name}」加入本周菜池`);
  };

  // Step 2 事件
  document.getElementById('backToPickBtn').onclick = () => {
    state.flow.stage = 'pick';
    saveFlowState(state.flow);
    renderCurrentFlowStage();
  };
  document.getElementById('smartAdviceContainer').onclick = e => {
    if (e.target.id === 'applyAllSwapsBtn') {
      const pickedRecipes = getPickedRecipes(state.flow);
      const frag = analyzeIngredientFragmentation(pickedRecipes, state.customPrices);
      if (!frag.suggestions.length) return;
      frag.suggestions.forEach(s => {
        state.flow.pickedIds = state.flow.pickedIds.map(id => id === s.fromId ? s.toId : id);
        if (state.flow.pickedByMeal) {
          ['breakfast', 'lunch', 'dinner'].forEach(k => {
            state.flow.pickedByMeal[k] = (state.flow.pickedByMeal[k] || []).map(id => id === s.fromId ? s.toId : id);
          });
        }
      });
      syncPickedIdsFromSlots(state.flow);
      saveFlowState(state.flow);
      renderStageShop();
      showToast(`✨ 已全部一键优化 ${frag.suggestions.length} 道菜，买菜清单更精简了`);
      return;
    }
    const btn = e.target.closest('[data-apply-swap-from]');
    if (!btn) return;
    const fromId = btn.dataset.applySwapFrom;
    const toId = btn.dataset.applySwapTo;
    state.flow.pickedIds = state.flow.pickedIds.map(id => id === fromId ? toId : id);
    if (state.flow.pickedByMeal) {
      ['breakfast', 'lunch', 'dinner'].forEach(k => {
        state.flow.pickedByMeal[k] = (state.flow.pickedByMeal[k] || []).map(id => id === fromId ? toId : id);
      });
    }
    saveFlowState(state.flow);
    renderStageShop();
    showToast('已一键替换！买菜清单和总价已自动精简');
  };
  document.getElementById('shopPickedChips').onclick = e => {
    const rm = e.target.closest('[data-remove-picked]');
    if (rm) {
      state.flow.pickedIds = state.flow.pickedIds.filter(id => id !== rm.dataset.removePicked);
      saveFlowState(state.flow);
      renderStageShop();
      return;
    }
    const op = e.target.closest('[data-open-detail]');
    if (op) openRecipeDetail(op.dataset.openDetail);
  };
  document.getElementById('shopGroceryCard').addEventListener('change', e => {
    const cb = e.target.closest('[data-gcheck]');
    if (cb) { state.groceryChecked[cb.dataset.gcheck] = cb.checked; saveGroceryChecked(state.groceryChecked); }
  });
  document.getElementById('shopGroceryCard').onclick = async e => {
    if (e.target.id === 'addExtraGroceryBtn') {
      const inp = document.getElementById('extraGroceryInput');
      const items = inp.value.split(/[\s,，、]+/).map(s => s.trim()).filter(Boolean);
      if (!items.length) return;
      items.forEach(it => { if (!state.flow.extraGroceries.includes(it)) state.flow.extraGroceries.push(it); });
      saveFlowState(state.flow);
      renderStageShop();
      showToast(`已添加 ${items.join('、')} 到买菜清单`);
      return;
    }
    if (e.target.id === 'openPriceCalibBtn') {
      document.getElementById('priceCalibModal').classList.add('open');
      return;
    }
    if (e.target.id === 'copyShopListBtn') {
      const { groups, totalCost } = buildGroceryFromPicked(getPickedRecipes(state.flow), state.flow.extraGroceries, state.customPrices);
      const txt = [`【本周小象买菜清单 · 预计 ¥${totalCost}】`, ...groups.flatMap(g => [`\n${g.title}`, ...g.items.map(i => `- ${i.name} (${i.hint}) 约¥${i.estYuan}`)])].join('\n');
      try { await navigator.clipboard.writeText(txt); showToast('买菜清单已复制'); } catch { showToast('复制失败'); }
      return;
    }
    const pBtn = e.target.closest('[data-edit-price]');
    if (pBtn) {
      const name = pBtn.dataset.editPrice;
      const cur = pBtn.dataset.curPrice;
      const lbl = pBtn.dataset.unitLbl;
      const val = prompt(`修改「${name} (${lbl})」小象单价（元）：`, cur);
      if (val !== null && parseFloat(val) > 0) {
        state.customPrices[name] = { unitPrice: Number(parseFloat(val).toFixed(1)), unitLabel: lbl };
        saveCustomPrices(state.customPrices);
        renderStageShop();
      }
    }
  };

  document.getElementById('confirmBoughtBtn').onclick = () => {
    const picked = getPickedRecipes(state.flow);
    state.flow.schedule = buildScheduleFromPicked(picked, localTodayStr(), state.fpCache, state.syncCfg, state.flow.pickedByMeal);
    state.flow.stage = 'execute';
    state.execDayOffset = 0;
    saveFlowState(state.flow);
    renderCurrentFlowStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('本周 7 天饮食计划已就绪！今天起开始打卡吧');
  };

  // 小象价格 AI 校准
  document.getElementById('resetPricesBtn').onclick = () => {
    state.customPrices = {}; saveCustomPrices({}); closeModal('priceCalibModal'); renderStageShop(); showToast('已恢复默认参考价');
  };
  document.getElementById('runPriceCalibBtn').onclick = async () => {
    const raw = document.getElementById('xiaoxiangOrderInput').value.trim();
    if (!raw) return;
    const b = computeDailyBudget(localTodayStr(), state.fpCache, state.syncCfg);
    const btn = document.getElementById('runPriceCalibBtn');
    btn.disabled = true; btn.textContent = '提取中...';
    try {
      const res = await calibratePricesFromXiaoxiangText(raw, b.aiConfig);
      state.customPrices = res.prices;
      closeModal('priceCalibModal');
      renderStageShop();
      showToast(`已校准 ${res.updated} 项小象真实单价`);
    } catch (err) {
      showToast(err.message || '提取失败');
    } finally {
      btn.disabled = false; btn.textContent = '✨ AI 提取保存';
    }
  };

  // Step 3 执行视图事件
  document.getElementById('execDayTabs').onclick = e => {
    if (e.target.id === 'toggleFullWeekBtn') {
      state.showFullWeek = !state.showFullWeek;
      renderStageExecute();
      return;
    }
    const tab = e.target.closest('[data-exec-offset]');
    if (tab) {
      state.execDayOffset = Number(tab.dataset.execOffset);
      renderStageExecute();
    }
  };
  document.getElementById('fullWeekDrawer').onclick = e => {
    const row = e.target.closest('[data-jump-day-idx]');
    if (!row) return;
    const sched = state.flow.schedule;
    let todayIdx = sched.days.findIndex(d => d.date === localTodayStr());
    if (todayIdx < 0) todayIdx = 0;
    state.execDayOffset = Math.max(0, Number(row.dataset.jumpDayIdx) - todayIdx);
    state.showFullWeek = false;
    renderStageExecute();
  };

  document.getElementById('execMealCards').onclick = e => {
    const perfBtn = e.target.closest('[data-perfect-day]');
    if (perfBtn) {
      const dIdx = Number(perfBtn.dataset.perfectDay);
      const mId = perfBtn.dataset.perfectMeal;
      const day = state.flow.schedule.days[dIdx];
      const meal = day && day.meals.find(m => m.id === mId);
      if (!meal) return;
      meal.status = 'perfect';
      meal.loggedKcal = meal.kcal;
      saveFlowState(state.flow);
      logEntriesToDate(day.date, [{
        id: 'diet-' + Date.now(),
        name: meal.name,
        weightMode: 'serving',
        weightModeLabel: '完美复刻',
        grams: 300,
        kcal: meal.kcal,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
        matched: true,
        source: 'recipe'
      }], meal.mealType, meal.id);
      renderStageExecute();
      showToast(`✅ 已完美复刻「${meal.name}」（+${meal.kcal} kcal）`);
      return;
    }
    const cwBtn = e.target.closest('[data-open-cw-day]');
    if (cwBtn) {
      openCustomWeightModal(Number(cwBtn.dataset.openCwDay), cwBtn.dataset.openCwMeal);
      return;
    }
    const det = e.target.closest('[data-open-detail]');
    if (det && det.dataset.openDetail) openRecipeDetail(det.dataset.openDetail);
  };

  // 自定义克重弹窗事件
  document.getElementById('cwInput').oninput = updateCustomWeightPreview;
  document.getElementById('cwConfirmBtn').onclick = () => {
    if (!state.cwContext) return;
    const txt = document.getElementById('cwInput').value.trim();
    if (!txt) return;
    const entries = parseFoodInput(txt);
    const { dayIdx, mealId } = state.cwContext;
    const day = state.flow.schedule.days[dayIdx];
    const meal = day && day.meals.find(m => m.id === mealId);
    if (!meal) return;
    const totalKcal = entries.reduce((s, x) => s + x.kcal, 0);
    meal.status = 'custom';
    meal.loggedKcal = totalKcal;
    saveFlowState(state.flow);
    logEntriesToDate(day.date, entries, meal.mealType, meal.id);
    closeModal('customWeightModal');
    renderStageExecute();
    showToast(`⚖️ 已按自定义克重记入 ${totalKcal} kcal`);
  };
  document.getElementById('cwAiBtn').onclick = async () => {
    const txt = document.getElementById('cwInput').value.trim();
    if (!txt || !state.cwContext) return;
    const b = computeDailyBudget(localTodayStr(), state.fpCache, state.syncCfg);
    const btn = document.getElementById('cwAiBtn');
    btn.disabled = true; btn.textContent = 'AI 估算中...';
    try {
      const entries = await estimateFoodWithAi(txt, b.aiConfig);
      const { dayIdx, mealId } = state.cwContext;
      const day = state.flow.schedule.days[dayIdx];
      const meal = day && day.meals.find(m => m.id === mealId);
      const totalKcal = entries.reduce((s, x) => s + x.kcal, 0);
      meal.status = 'custom';
      meal.loggedKcal = totalKcal;
      saveFlowState(state.flow);
      logEntriesToDate(day.date, entries, meal.mealType, meal.id);
      closeModal('customWeightModal');
      renderStageExecute();
      showToast(`✨ AI 已估算并记入 ${totalKcal} kcal`);
    } catch (err) {
      showToast(err.message || 'AI 估算失败');
    } finally {
      btn.disabled = false; btn.textContent = '✨ AI 估算';
    }
  };

  // 额外加餐/外卖快录
  document.getElementById('toggleExtraLogBtn').onclick = () => {
    const box = document.getElementById('extraLogBox');
    box.style.display = box.style.display === 'none' ? '' : 'none';
  };
  document.getElementById('extraLogSubmitBtn').onclick = () => {
    const inp = document.getElementById('extraFoodInput');
    const txt = inp.value.trim();
    if (!txt) return;
    const sched = state.flow.schedule;
    let todayIdx = sched.days.findIndex(d => d.date === localTodayStr());
    if (todayIdx < 0) todayIdx = 0;
    const dateStr = sched.days[Math.min(sched.days.length - 1, todayIdx + state.execDayOffset)].date;
    const entries = parseFoodInput(txt);
    logEntriesToDate(dateStr, entries, 'snack');
    inp.value = '';
    renderStageExecute();
    showToast(`已记入 +${entries.reduce((s, e) => s + e.kcal, 0)} kcal`);
  };
  document.getElementById('extraLogAiBtn').onclick = async () => {
    const inp = document.getElementById('extraFoodInput');
    const txt = inp.value.trim();
    if (!txt) return;
    const b = computeDailyBudget(localTodayStr(), state.fpCache, state.syncCfg);
    const btn = document.getElementById('extraLogAiBtn');
    btn.disabled = true; btn.textContent = '...';
    try {
      const entries = await estimateFoodWithAi(txt, b.aiConfig);
      logEntriesToDate(localTodayStr(), entries, 'snack');
      inp.value = '';
      renderStageExecute();
      showToast(`✨ AI 记入 +${entries.reduce((s, e) => s + e.kcal, 0)} kcal`);
    } catch (err) { showToast(err.message || 'AI 估算失败'); }
    finally { btn.disabled = false; btn.textContent = '✨ AI'; }
  };
  document.getElementById('extraDietList').onclick = e => {
    const del = e.target.closest('[data-del-extra]');
    if (!del) return;
    const sched = state.flow.schedule;
    let todayIdx = sched.days.findIndex(d => d.date === localTodayStr());
    if (todayIdx < 0) todayIdx = 0;
    const dateStr = sched.days[Math.min(sched.days.length - 1, todayIdx + state.execDayOffset)].date;
    const day = getDayLog(dateStr);
    day.entries = day.entries.filter(x => x.id !== del.dataset.delExtra);
    recalcDayTotals(day);
    commitDietDays();
    renderStageExecute();
  };

  // 找菜谱页事件（互动点选冰箱）
  document.getElementById('recipeSearchInput').oninput = e => { state.recipeQuery = e.target.value; renderRecipePage(); };
  document.getElementById('recipeCookwareSelect').onchange = e => { state.cookware = e.target.value; renderRecipePage(); };
  document.getElementById('recipeCatStrip').onclick = e => {
    const p = e.target.closest('[data-rcat]');
    if (p) { state.recipeCategory = p.dataset.rcat; renderRecipePage(); }
  };
  document.getElementById('quickIngTabs').onclick = e => {
    const t = e.target.closest('[data-qgroup]');
    if (t) { state.activeQuickGroup = Number(t.dataset.qgroup); renderRecipePage(); }
  };
  document.getElementById('quickIngChips').onclick = e => {
    const c = e.target.closest('[data-pick-ing]');
    if (!c) return;
    const ing = c.dataset.pickIng;
    const idx = state.selectedIngs.indexOf(ing);
    if (idx >= 0) state.selectedIngs.splice(idx, 1);
    else state.selectedIngs.push(ing);
    renderRecipePage();
  };
  document.getElementById('selectedIngsBar').onclick = e => {
    const rm = e.target.closest('[data-rm-ing]');
    if (rm) { state.selectedIngs = state.selectedIngs.filter(x => x !== rm.dataset.rmIng); renderRecipePage(); }
    if (e.target.id === 'clearIngsBtn') { state.selectedIngs = []; renderRecipePage(); }
  };
  document.getElementById('recipeSortSelect').onchange = e => { state.sortBy = e.target.value; renderRecipePage(); };
  document.getElementById('recipeGrid').onclick = e => {
    const c = e.target.closest('[data-open-detail]');
    if (c) openRecipeDetail(c.dataset.openDetail);
  };
  document.getElementById('randomRecipeBtn').onclick = () => {
    const all = getAllCatalogRecipes(state.flow);
    openRecipeDetail(all[Math.floor(Math.random() * all.length)].id);
  };

  // 关闭弹窗
  document.querySelectorAll('[data-close]').forEach(btn => { btn.onclick = () => closeModal(btn.dataset.close); });
  document.querySelectorAll('.modal-backdrop').forEach(bd => { bd.onclick = e => { if (e.target === bd) bd.classList.remove('open'); }; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open')); });
}

// 启动：接收来自 fit.zovoel.me 的隐式口令并刷新
const incoming = consumeIncomingHashParams();
if (incoming.key && incoming.key !== state.syncCfg.syncKey) {
  state.syncCfg.syncKey = incoming.key;
  saveSyncConfig(state.syncCfg);
}
// 首次访问时如果还没挑过菜，自动停留在 Step 1 看图挑菜
initEvents();
renderCurrentFlowStage();
if (state.syncCfg.workerUrl && state.syncCfg.syncKey.trim().length >= 4) {
  runExplicitSync(false);
}
