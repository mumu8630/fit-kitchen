// 下周减脂食谱智能规划（预算 × 热量双约束 + 小象超市参考价库 + AI 校准）

const STORAGE_WEEK_PLAN = 'fit_kitchen_week_plan_v1';
const STORAGE_GROCERY_CHECKED = 'fit_kitchen_grocery_checked_v1';
const STORAGE_CUSTOM_PRICES = 'fit_kitchen_xiaoxiang_prices_v1';

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// 小象超市（原美团买菜）常见减脂食材参考价库（按常见购买规格与均价）
const XIAOXIANG_DEFAULT_PRICES = {
  // 肉蛋海鲜（高蛋白）
  '鸡胸肉': { unitPrice: 13.9, unitLabel: '500g', mealsPerUnit: 3.5, costPerMeal: 4.0 },
  '去皮鸡腿肉': { unitPrice: 16.9, unitLabel: '500g', mealsPerUnit: 3, costPerMeal: 5.6 },
  '猪里脊': { unitPrice: 15.9, unitLabel: '400g', mealsPerUnit: 3, costPerMeal: 5.3 },
  '牛肉': { unitPrice: 23.9, unitLabel: '250g', mealsPerUnit: 2, costPerMeal: 12.0 },
  '肥牛卷': { unitPrice: 22.9, unitLabel: '250g', mealsPerUnit: 2, costPerMeal: 11.5 },
  '虾仁': { unitPrice: 21.9, unitLabel: '200g', mealsPerUnit: 2, costPerMeal: 11.0 },
  '虾滑': { unitPrice: 19.9, unitLabel: '150g', mealsPerUnit: 1.2, costPerMeal: 16.5 },
  '巴沙鱼': { unitPrice: 16.8, unitLabel: '500g', mealsPerUnit: 3, costPerMeal: 5.6 },
  '鱿鱼': { unitPrice: 18.9, unitLabel: '300g', mealsPerUnit: 2, costPerMeal: 9.5 },
  '鸡蛋': { unitPrice: 11.9, unitLabel: '12枚', mealsPerUnit: 6, costPerMeal: 2.0 },
  '鸡爪': { unitPrice: 19.9, unitLabel: '500g', mealsPerUnit: 2, costPerMeal: 10.0 },

  // 蔬菜菌菇
  '西兰花': { unitPrice: 4.9, unitLabel: '1颗', mealsPerUnit: 2, costPerMeal: 2.5 },
  '包菜': { unitPrice: 2.9, unitLabel: '1颗', mealsPerUnit: 3, costPerMeal: 1.0 },
  '番茄': { unitPrice: 5.5, unitLabel: '500g', mealsPerUnit: 2.5, costPerMeal: 2.2 },
  '黄瓜': { unitPrice: 3.9, unitLabel: '500g', mealsPerUnit: 3, costPerMeal: 1.3 },
  '生菜': { unitPrice: 3.5, unitLabel: '300g', mealsPerUnit: 2, costPerMeal: 1.8 },
  '菠菜': { unitPrice: 4.2, unitLabel: '300g', mealsPerUnit: 2, costPerMeal: 2.1 },
  '白菜': { unitPrice: 4.5, unitLabel: '娃娃菜2棵', mealsPerUnit: 2.5, costPerMeal: 1.8 },
  '西葫芦': { unitPrice: 3.5, unitLabel: '1根', mealsPerUnit: 2, costPerMeal: 1.8 },
  '冬瓜': { unitPrice: 3.2, unitLabel: '500g', mealsPerUnit: 2.5, costPerMeal: 1.3 },
  '白萝卜': { unitPrice: 2.8, unitLabel: '1根', mealsPerUnit: 3, costPerMeal: 1.0 },
  '洋葱': { unitPrice: 3.2, unitLabel: '500g', mealsPerUnit: 4, costPerMeal: 0.8 },
  '青椒': { unitPrice: 4.5, unitLabel: '300g', mealsPerUnit: 3, costPerMeal: 1.5 },
  '胡萝卜': { unitPrice: 3.5, unitLabel: '500g', mealsPerUnit: 4, costPerMeal: 0.9 },
  '菌菇': { unitPrice: 5.9, unitLabel: '200g', mealsPerUnit: 2, costPerMeal: 3.0 },
  '金针菇': { unitPrice: 3.5, unitLabel: '200g', mealsPerUnit: 2, costPerMeal: 1.8 },
  '口蘑': { unitPrice: 7.9, unitLabel: '250g', mealsPerUnit: 2, costPerMeal: 4.0 },
  '香菇': { unitPrice: 6.5, unitLabel: '250g', mealsPerUnit: 3, costPerMeal: 2.2 },
  '木耳': { unitPrice: 6.9, unitLabel: '干100g', mealsPerUnit: 6, costPerMeal: 1.2 },
  '海带': { unitPrice: 4.5, unitLabel: '250g', mealsPerUnit: 3, costPerMeal: 1.5 },
  '芹菜': { unitPrice: 3.8, unitLabel: '350g', mealsPerUnit: 2.5, costPerMeal: 1.5 },
  '豆芽': { unitPrice: 2.5, unitLabel: '300g', mealsPerUnit: 2, costPerMeal: 1.3 },
  '花菜': { unitPrice: 4.9, unitLabel: '1颗', mealsPerUnit: 2.5, costPerMeal: 2.0 },
  '土豆': { unitPrice: 3.9, unitLabel: '500g', mealsPerUnit: 3, costPerMeal: 1.3 },
  '山药': { unitPrice: 8.9, unitLabel: '500g', mealsPerUnit: 3, costPerMeal: 3.0 },
  '泡菜': { unitPrice: 8.9, unitLabel: '300g', mealsPerUnit: 3, costPerMeal: 3.0 },

  // 主食与豆奶制品
  '豆腐': { unitPrice: 2.9, unitLabel: '1盒', mealsPerUnit: 2, costPerMeal: 1.5 },
  '豆皮': { unitPrice: 4.5, unitLabel: '250g', mealsPerUnit: 3, costPerMeal: 1.5 },
  '荞麦面': { unitPrice: 9.9, unitLabel: '500g', mealsPerUnit: 7, costPerMeal: 1.4 },
  '意大利面': { unitPrice: 12.9, unitLabel: '500g', mealsPerUnit: 7, costPerMeal: 1.9 },
  '魔芋面': { unitPrice: 11.9, unitLabel: '3盒装', mealsPerUnit: 3, costPerMeal: 4.0 },
  '杂粮饭': { unitPrice: 12.9, unitLabel: '1kg杂粮米', mealsPerUnit: 12, costPerMeal: 1.1 },
  '燕麦': { unitPrice: 14.9, unitLabel: '1kg纯燕麦', mealsPerUnit: 20, costPerMeal: 0.8 },
  '全麦吐司': { unitPrice: 11.9, unitLabel: '1袋', mealsPerUnit: 5, costPerMeal: 2.4 },
  '玉米': { unitPrice: 7.9, unitLabel: '2根装', mealsPerUnit: 4, costPerMeal: 2.0 },
  '红薯': { unitPrice: 6.9, unitLabel: '1kg', mealsPerUnit: 6, costPerMeal: 1.2 },
  '紫薯': { unitPrice: 7.9, unitLabel: '500g', mealsPerUnit: 4, costPerMeal: 2.0 },
  '南瓜': { unitPrice: 8.9, unitLabel: '贝贝南瓜2个', mealsPerUnit: 4, costPerMeal: 2.2 },
  '纯牛奶': { unitPrice: 14.9, unitLabel: '1L', mealsPerUnit: 5, costPerMeal: 3.0 },
  '无糖酸奶': { unitPrice: 16.9, unitLabel: '400g', mealsPerUnit: 4, costPerMeal: 4.2 },
  '香蕉': { unitPrice: 6.9, unitLabel: '500g', mealsPerUnit: 5, costPerMeal: 1.4 },
  '皮蛋': { unitPrice: 9.9, unitLabel: '4枚', mealsPerUnit: 4, costPerMeal: 2.5 }
};

function loadCustomPrices() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PRICES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCustomPrices(map) {
  try {
    localStorage.setItem(STORAGE_CUSTOM_PRICES, JSON.stringify(map));
  } catch {}
}

function getIngredientPriceInfo(ingName, customPrices) {
  const custom = customPrices && customPrices[ingName];
  const base = XIAOXIANG_DEFAULT_PRICES[ingName] || { unitPrice: 5.5, unitLabel: '1份', mealsPerUnit: 2, costPerMeal: 2.8 };
  if (custom && typeof custom.unitPrice === 'number' && custom.unitPrice > 0) {
    return {
      unitPrice: Number(custom.unitPrice.toFixed(1)),
      unitLabel: custom.unitLabel || base.unitLabel,
      mealsPerUnit: base.mealsPerUnit,
      costPerMeal: Number((custom.unitPrice / Math.max(1, base.mealsPerUnit)).toFixed(1)),
      isCustom: true
    };
  }
  return { ...base, isCustom: false };
}

function estimateRecipeCost(recipe, customPrices) {
  if (!recipe || !Array.isArray(recipe.ingredients)) return 6;
  return Number(
    recipe.ingredients
      .reduce((sum, ing) => sum + getIngredientPriceInfo(ing, customPrices).costPerMeal, 0)
      .toFixed(1)
  );
}

function loadSavedWeekPlan() {
  try {
    const raw = localStorage.getItem(STORAGE_WEEK_PLAN);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveWeekPlan(plan) {
  try {
    localStorage.setItem(STORAGE_WEEK_PLAN, JSON.stringify(plan));
  } catch {}
}

function loadGroceryChecked() {
  try {
    const raw = localStorage.getItem(STORAGE_GROCERY_CHECKED);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveGroceryChecked(map) {
  try {
    localStorage.setItem(STORAGE_GROCERY_CHECKED, JSON.stringify(map));
  } catch {}
}

function getNextMondayIso(baseDateStr) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dow = dt.getUTCDay();
  const daysToNextMon = dow === 0 ? 1 : (8 - dow);
  dt.setUTCDate(dt.getUTCDate() + daysToNextMon);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function formatShortDateWithWeekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${WEEKDAY_NAMES[dt.getUTCDay()]} · ${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function filterPoolForPlan(recipes, excludeText, cookwareFilter) {
  const excludes = String(excludeText || '')
    .split(/[\s,，、;；]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  return recipes.filter(r => {
    if (r.category === 'sauce') return false;
    if (cookwareFilter && cookwareFilter !== 'all' && !r.cookwares.includes(cookwareFilter)) {
      if (!r.cookwares.includes('免开火')) return false;
    }
    if (excludes.length) {
      const hay = `${r.name} ${r.ingredients.join(' ')}`.toLowerCase();
      if (excludes.some(ex => hay.includes(ex))) return false;
    }
    return true;
  });
}

// 预算 × 热量双约束选菜：计算“小象结账新增整包成本”，预算紧时自动复用已买食材做出不同菜式
function pickBestRecipe(pool, targetKcal, usedIds, options = {}) {
  if (!pool.length) return null;
  const { preferLowCarb = false, budgetYuan = 150, usedIngs = new Set(), customPrices = {} } = options;
  const isTight = budgetYuan <= 120;
  const isMid = budgetYuan > 120 && budgetYuan <= 180;
  // 极省/均衡预算允许高性价比菜谱一周适度复用，让小象整包下单总价贴合预算
  const fresh = (isTight || isMid) ? pool : pool.filter(r => !usedIds.has(r.id));
  const candidates = fresh.length ? fresh : pool;

  const newPackWeight = isTight ? 60 : isMid ? 34 : 3;
  const mealCostWeight = isTight ? 18 : isMid ? 10 : 0;

  const scored = candidates.map(r => {
    const calDiff = Math.abs(r.calories - targetKcal) * 0.4;
    const proBonus = r.protein * 1.4;
    const carbPenalty = preferLowCarb ? r.carbs * 0.9 : 0;
    const repeatPenalty = usedIds.has(r.id) ? (isTight ? 55 : 140) : 0;

    // 新增整包采购成本：如果某样食材本周还没买过，加上它在小象买 1 包的真实单价惩罚
    let newPackCost = 0;
    let reuseCount = 0;
    r.ingredients.forEach(ing => {
      if (usedIngs.has(ing)) {
        reuseCount++;
      } else {
        newPackCost += getIngredientPriceInfo(ing, customPrices).unitPrice;
      }
    });

    const mealCost = estimateRecipeCost(r, customPrices);
    const reuseBonus = reuseCount * (isTight ? 36 : isMid ? 18 : 6);
    const jitter = Math.random() * (isTight ? 20 : 40);

    return {
      r,
      cost: calDiff + carbPenalty + repeatPenalty + newPackCost * newPackWeight + mealCost * mealCostWeight - proBonus - reuseBonus + jitter
    };
  });

  scored.sort((a, b) => a.cost - b.cost);
  return scored[0].r;
}

function toMealSlot(recipe, mealType, targetKcal, customPrices) {
  if (!recipe) {
    return {
      mealType,
      recipeId: null,
      name: '自选高蛋白轻食',
      kcal: targetKcal,
      protein: 25,
      carbs: 30,
      fat: 8,
      estCost: 6,
      ingredients: ['鸡蛋', '生菜'],
      portionNote: ''
    };
  }
  const diff = targetKcal - recipe.calories;
  let portionNote = '';
  let extraKcal = 0;
  let extraPro = 0;
  let extraCarb = 0;
  let extraFat = 0;

  if (diff >= 180) {
    portionNote = '+ 1颗水煮蛋 & 半碗杂粮饭(约80g)';
    extraKcal = 170; extraPro = 9; extraCarb = 21; extraFat = 5;
  } else if (diff >= 100) {
    portionNote = '+ 1颗水煮蛋或1杯无糖豆浆';
    extraKcal = 90; extraPro = 8; extraCarb = 4; extraFat = 5;
  } else if (diff <= -120) {
    portionNote = '主食减量 1/3 控制热量';
    extraKcal = -90; extraCarb = -22;
  }

  return {
    mealType,
    recipeId: recipe.id,
    name: recipe.name,
    kcal: Math.max(120, Math.round(recipe.calories + extraKcal)),
    protein: Math.max(5, Math.round(recipe.protein + extraPro)),
    carbs: Math.max(5, Math.round(recipe.carbs + extraCarb)),
    fat: Math.max(2, Math.round(recipe.fat + extraFat)),
    estCost: estimateRecipeCost(recipe, customPrices),
    ingredients: [...recipe.ingredients],
    portionNote
  };
}

function generateLocalWeekPlan({ startDate, fpCache, syncCfg, overrideKcal, weeklyBudgetYuan, excludeText, cookwareFilter, customPrices }) {
  const prices = customPrices || loadCustomPrices();
  const budgetYuan = Number(weeklyBudgetYuan) > 0 ? Number(weeklyBudgetYuan) : 150;
  // 按周预算反推平均每餐成本上限（留出余量应对整包采购）
  const avgMealBudget = budgetYuan / 21;
  const maxBfCost = Math.max(3.5, avgMealBudget * 0.75);
  const maxMainCost = Math.max(5.5, avgMealBudget * 1.15);

  const pool = filterPoolForPlan(RECIPES, excludeText, cookwareFilter);
  const bfPool = pool.filter(r => r.category === 'breakfast');
  const lunchPool = pool.filter(r => ['rice', 'noodle', 'ricecooker'].includes(r.category));
  const dinnerPool = pool.filter(r => ['soup', 'stirfry', 'cold', 'ricecooker'].includes(r.category));

  const usedIds = new Set();
  const usedIngs = new Set();
  const days = [];

  const markUsed = r => {
    if (!r) return;
    usedIds.add(r.id);
    r.ingredients.forEach(i => usedIngs.add(i));
  };

  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysIso(startDate, i);
    const budget = computeDailyBudget(dateStr, fpCache, syncCfg);
    const targetKcal = overrideKcal > 0 ? overrideKcal : budget.targetKcal;
    const isLowCarb = budget.dayLabel.includes('低碳') || budget.dayType === 'rest';

    const bfTarget = Math.round(targetKcal * 0.25);
    const lunchTarget = Math.round(targetKcal * 0.40);
    const dinnerTarget = Math.round(targetKcal * 0.35);

    const bf = pickBestRecipe(bfPool.length ? bfPool : pool, bfTarget, usedIds, {
      preferLowCarb: false, budgetYuan, usedIngs, customPrices: prices
    });
    markUsed(bf);

    const lunch = pickBestRecipe(lunchPool.length ? lunchPool : pool, lunchTarget, usedIds, {
      preferLowCarb: isLowCarb, budgetYuan, usedIngs, customPrices: prices
    });
    markUsed(lunch);

    const dinner = pickBestRecipe(dinnerPool.length ? dinnerPool : pool, dinnerTarget, usedIds, {
      preferLowCarb: true, budgetYuan, usedIngs, customPrices: prices
    });
    markUsed(dinner);

    days.push({
      date: dateStr,
      title: formatShortDateWithWeekday(dateStr),
      dayLabel: budget.linked ? budget.dayLabel : `目标 ${targetKcal} kcal`,
      targetKcal,
      meals: [
        toMealSlot(bf, 'breakfast', bfTarget, prices),
        toMealSlot(lunch, 'lunch', lunchTarget, prices),
        toMealSlot(dinner, 'dinner', dinnerTarget, prices)
      ]
    });
  }

  return {
    id: 'wp-' + Date.now(),
    source: 'local',
    startDate,
    targetKcalBase: overrideKcal || computeDailyBudget(startDate, fpCache, syncCfg).targetKcal,
    weeklyBudgetYuan: budgetYuan,
    excludeText: excludeText || '',
    cookwareFilter: cookwareFilter || 'all',
    createdAt: Date.now(),
    days
  };
}

function swapSingleMeal(plan, dayIndex, mealType, excludeText, cookwareFilter, customPrices) {
  const prices = customPrices || loadCustomPrices();
  const day = plan.days[dayIndex];
  if (!day) return plan;
  const pool = filterPoolForPlan(RECIPES, excludeText, cookwareFilter);
  const subPool = mealType === 'breakfast'
    ? pool.filter(r => r.category === 'breakfast')
    : mealType === 'lunch'
      ? pool.filter(r => ['rice', 'noodle', 'ricecooker'].includes(r.category))
      : pool.filter(r => ['soup', 'stirfry', 'cold', 'ricecooker'].includes(r.category));

  const usedThisWeek = new Set();
  const usedIngs = new Set();
  plan.days.forEach(d => d.meals.forEach(m => {
    if (m.recipeId) usedThisWeek.add(m.recipeId);
    (m.ingredients || []).forEach(i => usedIngs.add(i));
  }));

  const ratio = mealType === 'breakfast' ? 0.25 : mealType === 'lunch' ? 0.40 : 0.35;
  const target = Math.round(day.targetKcal * ratio);
  const picked = pickBestRecipe(subPool.length ? subPool : pool, target, usedThisWeek, {
    preferLowCarb: mealType === 'dinner', budgetYuan: plan.weeklyBudgetYuan || 150, usedIngs, customPrices: prices
  });
  const idx = day.meals.findIndex(m => m.mealType === mealType);
  if (idx >= 0 && picked) {
    day.meals[idx] = toMealSlot(picked, mealType, target, prices);
  }
  return plan;
}

// 汇总下周分类采购清单 + 小象超市预计分项价格与总花费
function buildWeeklyGroceryList(plan, customPrices) {
  if (!plan || !Array.isArray(plan.days)) return { groups: [], totalCost: 0 };
  const prices = customPrices || loadCustomPrices();

  const counts = new Map();
  plan.days.forEach(d => {
    d.meals.forEach(m => {
      (m.ingredients || []).forEach(ing => {
        const clean = String(ing).trim();
        if (!clean) return;
        counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
  });

  const proteinSet = new Set(QUICK_INGREDIENTS[0].items);
  const vegSet = new Set(QUICK_INGREDIENTS[1].items);

  const groups = [
    { title: '🥩 肉蛋海鲜（核心蛋白）', items: [] },
    { title: '🥬 蔬菜菌菇（膳食纤维）', items: [] },
    { title: '🌾 主食 · 豆奶制品', items: [] }
  ];

  let totalCost = 0;

  Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .forEach(([name, count]) => {
      const pInfo = getIngredientPriceInfo(name, prices);
      const packs = Math.max(1, Math.ceil(count / Math.max(1, pInfo.mealsPerUnit)));
      const estYuan = Number((packs * pInfo.unitPrice).toFixed(1));
      totalCost += estYuan;

      const entry = {
        name,
        count,
        packs,
        unitLabel: pInfo.unitLabel,
        unitPrice: pInfo.unitPrice,
        estYuan,
        isCustomPrice: pInfo.isCustom,
        hint: `${packs}×${pInfo.unitLabel}`
      };

      if (proteinSet.has(name)) groups[0].items.push(entry);
      else if (vegSet.has(name)) groups[1].items.push(entry);
      else groups[2].items.push(entry);
    });

  return {
    groups: groups.filter(g => g.items.length > 0),
    totalCost: Number(totalCost.toFixed(1))
  };
}

// 用 AI 解析用户粘贴的小象超市订单/购物车文本，自动校准本地单价
async function calibratePricesFromXiaoxiangText(rawText, aiConfig) {
  if (!aiConfig || !aiConfig.enabled || !aiConfig.apiKey || !aiConfig.baseUrl) {
    throw new Error('未检测到可用 AI 配置（请在 FitPulse 开启 AI 并同步一次）');
  }
  const base = aiConfig.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const knownNames = Object.keys(XIAOXIANG_DEFAULT_PRICES).join('、');

  const prompt = `从用户粘贴的小象超市/买菜订单文本中提取食材单价，映射到以下标准食材名（若匹配）：${knownNames}。
只返回纯 JSON 对象，格式如：{"鸡胸肉":{"unitPrice":11.9,"unitLabel":"500g"},"西兰花":{"unitPrice":4.5,"unitLabel":"1颗"}}。
用户输入：${rawText}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${aiConfig.apiKey}`
    },
    body: JSON.stringify({
      model: aiConfig.model || 'gpt-4o-mini',
      temperature: 0.1,
      messages: [
        { role: 'system', content: '你只输出合法的 JSON 对象。' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!res.ok) throw new Error(`AI 请求失败 (${res.status})`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('未能从文本中识别出价格');
  const parsed = JSON.parse(match[0]);
  const current = loadCustomPrices();
  let updated = 0;
  for (const [k, v] of Object.entries(parsed)) {
    if (v && Number(v.unitPrice) > 0) {
      current[k] = {
        unitPrice: Number(Number(v.unitPrice).toFixed(1)),
        unitLabel: String(v.unitLabel || (XIAOXIANG_DEFAULT_PRICES[k]?.unitLabel || '1份'))
      };
      updated++;
    }
  }
  if (!updated) throw new Error('未识别到有效价格条目');
  saveCustomPrices(current);
  return { updated, prices: current };
}

async function generateAiWeekPlan({ startDate, fpCache, syncCfg, overrideKcal, weeklyBudgetYuan, excludeText, cookwareFilter, aiConfig }) {
  if (!aiConfig || !aiConfig.enabled || !aiConfig.apiKey || !aiConfig.baseUrl) {
    throw new Error('未检测到可用 AI 配置（请在 FitPulse 开启 AI 并同步一次，或直接用「生成下周食谱」）');
  }
  const base = aiConfig.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const budgetYuan = Number(weeklyBudgetYuan) > 0 ? Number(weeklyBudgetYuan) : 150;

  const daySpecs = [];
  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysIso(startDate, i);
    const b = computeDailyBudget(dateStr, fpCache, syncCfg);
    daySpecs.push({
      date: dateStr,
      dayLabel: b.linked ? b.dayLabel : '常规减脂日',
      targetKcal: overrideKcal > 0 ? overrideKcal : b.targetKcal
    });
  }

  const prompt = `你是专业中国减脂营养师，熟悉小象超市（原美团买菜）食材价格。请根据用户下周每天的热量目标和「一周买菜总预算 ¥${budgetYuan}」，生成接地气、高性价比、食材复用率高的一周中国胃减脂食谱。
用户厨具：${cookwareFilter === 'all' ? '炒锅、电热锅、电饭煲' : cookwareFilter}
忌口/备注：${excludeText || '无'}
下周每日目标：${JSON.stringify(daySpecs)}

严格只输出纯 JSON 对象（不要 Markdown 代码块），格式：
{"days":[{"date":"2026-12-14","dayLabel":"训练日","targetKcal":1800,"meals":[{"mealType":"breakfast","name":"无面粉燕麦蛋饼","kcal":380,"protein":24,"carbs":42,"fat":10,"ingredients":["燕麦","鸡蛋"],"portionNote":"燕麦35g+鸡蛋2个"}]}]}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${aiConfig.apiKey}`
    },
    body: JSON.stringify({
      model: aiConfig.model || 'gpt-4o-mini',
      temperature: 0.4,
      messages: [
        { role: 'system', content: '你只输出合法的 JSON 对象。' },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!res.ok) throw new Error(`AI 请求失败 (${res.status})`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI 返回内容无法解析');
  const parsed = JSON.parse(match[0]);
  if (!parsed || !Array.isArray(parsed.days) || !parsed.days.length) {
    throw new Error('AI 未返回完整的 7 天食谱');
  }

  return {
    id: 'wp-ai-' + Date.now(),
    source: 'ai',
    startDate,
    targetKcalBase: overrideKcal || daySpecs[0].targetKcal,
    weeklyBudgetYuan: budgetYuan,
    excludeText: excludeText || '',
    cookwareFilter: cookwareFilter || 'all',
    createdAt: Date.now(),
    days: parsed.days.map((d, i) => ({
      date: d.date || daySpecs[i]?.date || addDaysIso(startDate, i),
      title: formatShortDateWithWeekday(d.date || daySpecs[i]?.date || addDaysIso(startDate, i)),
      dayLabel: d.dayLabel || daySpecs[i]?.dayLabel || '减脂日',
      targetKcal: Number(d.targetKcal) || daySpecs[i]?.targetKcal || 1800,
      meals: (d.meals || []).map(m => ({
        mealType: m.mealType || 'lunch',
        recipeId: null,
        name: String(m.name || '减脂餐'),
        kcal: Math.round(Number(m.kcal) || 450),
        protein: Math.round(Number(m.protein) || 30),
        carbs: Math.round(Number(m.carbs) || 45),
        fat: Math.round(Number(m.fat) || 10),
        ingredients: Array.isArray(m.ingredients) ? m.ingredients : [],
        portionNote: m.portionNote || ''
      }))
    }))
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    XIAOXIANG_DEFAULT_PRICES,
    getNextMondayIso,
    estimateRecipeCost,
    generateLocalWeekPlan,
    swapSingleMeal,
    buildWeeklyGroceryList
  };
}
