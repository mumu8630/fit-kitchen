// 轻食厨房 V2 · 美食图映射 + 智能三步流转 + 蔬菜太杂一键替菜收敛 + 小象价库

const STORAGE_FLOW_V2 = 'fit_kitchen_flow_v2';
const STORAGE_GROCERY_CHECKED = 'fit_kitchen_grocery_checked_v1';
const STORAGE_CUSTOM_PRICES = 'fit_kitchen_xiaoxiang_prices_v1';

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// 小象超市（原美团买菜）常见减脂食材参考价库
const XIAOXIANG_DEFAULT_PRICES = {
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
  '豆腐': { unitPrice: 2.9, unitLabel: '1盒', mealsPerUnit: 2, costPerMeal: 1.5 },
  '豆皮': { unitPrice: 4.5, unitLabel: '250g', mealsPerUnit: 3, costPerMeal: 1.5 },
  '手擀面': { unitPrice: 6.9, unitLabel: '500g', mealsPerUnit: 6.5, costPerMeal: 1.1 },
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

// 为 220 道菜精准匹配：优先使用 13 张专业棚拍实拍成品图 + 10 张高颜值 AI 美食图补位（共 23 张）
function getRecipeImage(recipe) {
  if (!recipe) return 'images/photo-rice-teriyaki.jpg';
  const name = recipe.name || '';
  const cat = recipe.category || '';
  const ings = (recipe.ingredients || []).join(' ');

  if (cat === 'breakfast') {
    if (/松饼/.test(name)) return 'images/photo-breakfast-oats.jpg';
    if (/粥/.test(name)) return 'images/photo-soup-congee.jpg';
    if (/燕麦杯|酸奶|紫薯/.test(name)) return 'images/breakfast-oats.jpg';
    return 'images/breakfast-toast.jpg';
  }
  if (cat === 'noodle') {
    if (/云吞|清汤|鸡汤|手擀面配酱牛肉|阳春|萝卜丝/.test(name)) return 'images/photo-noodle-wonton.jpg';
    if (/意面|茄汁|番茄.*面|咖喱/.test(name)) return 'images/photo-noodle-pasta.jpg';
    if (/鱼.*面|酸菜巴沙鱼/.test(name)) return 'images/photo-dinner-fish.jpg';
    if (/虾|鱿鱼|海鲜/.test(name)) return 'images/photo-noodle-seafood.jpg';
    if (/担担|小面|麻辣|酸辣|油泼|椒麻|泡菜|酸汤|燃面|火鸡/.test(name)) return 'images/photo-noodle-spicy.jpg';
    if (/炒|焖|干拌|干捞|炸酱|打卤|京酱|热干|葱油|双菇|宫保|鱼香|木须|回锅/.test(name)) return 'images/photo-noodle-lomein.jpg';
    if (/凉|冷|麻酱|油醋|花生酱|青柠/.test(name)) return 'images/noodle-cold.jpg';
    return 'images/noodle-soup.jpg';
  }
  if (cat === 'cold' || cat === 'sauce') {
    if (/鸡|口水|手撕鸡/.test(name)) return 'images/photo-rice-kungpao.jpg';
    if (/牛|白肉/.test(name)) return 'images/photo-noodle-spicy.jpg';
    if (/虾/.test(name)) return 'images/photo-rice-shrimp.jpg';
    if (/豆腐/.test(name)) return 'images/photo-dinner-tofu.jpg';
    return 'images/cold-salad.jpg';
  }
  if (cat === 'soup') {
    if (/蛋|滑蛋|紫菜/.test(name)) return 'images/photo-soup-egg.jpg';
    if (/鱼/.test(name)) return 'images/photo-dinner-fish.jpg';
    if (/泡菜|酸汤|肥牛|寿喜/.test(name)) return 'images/soup-kimchi.jpg';
    return 'images/soup-tofu.jpg';
  }
  if (cat === 'ricecooker') {
    if (/鱼/.test(name)) return 'images/photo-dinner-fish.jpg';
    if (/虾/.test(name)) return 'images/photo-rice-shrimp.jpg';
    if (/番茄|南瓜|土豆/.test(name)) return 'images/ricecooker-tomato.jpg';
    if (/鸡/.test(name)) return 'images/photo-rice-teriyaki.jpg';
    return 'images/rice-beef.jpg';
  }
  if (cat === 'rice') {
    if (/无米|花菜|包菜/.test(name)) return 'images/stirfry-veg.jpg';
    if (/照烧|三色/.test(name)) return 'images/photo-rice-teriyaki.jpg';
    if (/鸡/.test(name)) return 'images/photo-rice-kungpao.jpg';
    if (/牛|肥牛/.test(name) || ings.includes('牛肉')) return 'images/rice-beef.jpg';
    if (/虾|鱼/.test(name) || ings.includes('虾仁')) return 'images/photo-rice-shrimp.jpg';
    return 'images/photo-rice-teriyaki.jpg';
  }
  // stirfry
  if (/麻婆|豆腐/.test(name)) return 'images/photo-dinner-tofu.jpg';
  if (/鲈鱼|巴沙鱼|龙利鱼/.test(name)) return 'images/photo-dinner-fish.jpg';
  if (/口蘑|芦笋|牛排|牛肉粒/.test(name)) return 'images/dinner-mushroom-beef.jpg';
  if (/牛|里脊/.test(name)) return 'images/photo-noodle-spicy.jpg';
  if (/虾|鱿鱼/.test(name)) return 'images/photo-rice-shrimp.jpg';
  if (/鸡/.test(name)) return 'images/photo-rice-kungpao.jpg';
  return 'images/stirfry-veg.jpg';
}

function loadFlowState() {
  const def = {
    stage: 'pick', // 'pick' | 'shop' | 'execute'
    weeklyBudgetYuan: 150,
    pickedIds: [],
    pickedByMeal: { breakfast: [], lunch: [], dinner: [] },
    customDishes: [], // 用户自己加的菜
    extraGroceries: [], // 用户手动加到买菜清单的菜
    schedule: null // { startDate, days: [{ date, title, dayLabel, targetKcal, meals: [...] }] }
  };
  try {
    const raw = localStorage.getItem(STORAGE_FLOW_V2);
    if (!raw) return def;
    const parsed = { ...def, ...JSON.parse(raw) };
    if (!parsed.pickedByMeal) {
      parsed.pickedByMeal = { breakfast: [], lunch: [...(parsed.pickedIds || [])], dinner: [] };
    }
    return parsed;
  } catch {
    return def;
  }
}

function syncPickedIdsFromSlots(flow) {
  const pm = flow.pickedByMeal || { breakfast: [], lunch: [], dinner: [] };
  flow.pickedIds = Array.from(new Set([...(pm.breakfast || []), ...(pm.lunch || []), ...(pm.dinner || [])]));
  return flow.pickedIds;
}

function saveFlowState(flow) {
  try { localStorage.setItem(STORAGE_FLOW_V2, JSON.stringify(flow)); } catch {}
}

function loadCustomPrices() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PRICES);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveCustomPrices(map) {
  try { localStorage.setItem(STORAGE_CUSTOM_PRICES, JSON.stringify(map)); } catch {}
}

function loadGroceryChecked() {
  try {
    const raw = localStorage.getItem(STORAGE_GROCERY_CHECKED);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveGroceryChecked(map) {
  try { localStorage.setItem(STORAGE_GROCERY_CHECKED, JSON.stringify(map)); } catch {}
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
    recipe.ingredients.reduce((s, ing) => s + getIngredientPriceInfo(ing, customPrices).costPerMeal, 0).toFixed(1)
  );
}

function formatShortDateWithWeekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${WEEKDAY_NAMES[dt.getUTCDay()]} · ${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getAllCatalogRecipes(flow) {
  const custom = (flow && Array.isArray(flow.customDishes)) ? flow.customDishes : [];
  return [...custom, ...RECIPES];
}

function getPickedRecipes(flow) {
  const all = getAllCatalogRecipes(flow);
  const map = new Map(all.map(r => [r.id, r]));
  return (flow.pickedIds || []).map(id => map.get(id)).filter(Boolean);
}

// 判断一道菜与用户个人喜好的匹配度（用于全力优先搜索相关美食）
function scorePreferenceMatch(recipe, prefTokens) {
  if (!prefTokens || !prefTokens.length) return 0;
  const hay = `${recipe.name} ${recipe.categoryLabel} ${(recipe.tags || []).join(' ')} ${(recipe.ingredients || []).join(' ')} ${(recipe.cookwares || []).join(' ')}`.toLowerCase();
  let score = 0;
  for (const raw of prefTokens) {
    const t = raw.trim().toLowerCase();
    if (!t) continue;
    if (t === '少米饭' || t === '不吃米饭') {
      if (recipe.category === 'rice' || (recipe.ingredients || []).includes('杂粮饭')) score -= 20;
      else score += 4;
      continue;
    }
    if ((t === '米饭' || t === '盖饭' || t === '焖饭') && (recipe.category === 'rice' || recipe.category === 'ricecooker')) {
      score += 25;
      continue;
    }
    if ((t === '面条' || t === '爱吃面' || t === '面') && recipe.category === 'noodle') {
      score += 25;
      continue;
    }
    if ((t === '暖胃汤' || t === '汤') && recipe.category === 'soup') {
      score += 20;
      continue;
    }
    if ((t === '凉拌' || t === '凉拌清爽') && recipe.category === 'cold') {
      score += 20;
      continue;
    }
    if ((t === '鱼虾' || t === '鱼虾海鲜' || t === '海鲜') && /虾|鱼|鱿鱼/.test(hay)) {
      score += 20;
      continue;
    }
    if ((t === '酸辣' || t === '酸辣重口' || t === '辣') && /酸|辣|麻|泡菜|咖喱|孜然|椒/.test(hay)) {
      score += 18;
      continue;
    }
    if ((t === '牛肉' || t === '牛肉控') && /牛/.test(hay)) {
      score += 20;
      continue;
    }
    if ((t === '鸡肉' || t === '鸡肉控') && /鸡/.test(hay)) {
      score += 20;
      continue;
    }
    if ((t === '电饭煲' || t === '电饭煲懒人') && (recipe.cookwares || []).includes('电饭煲')) {
      score += 18;
      continue;
    }
    if (hay.includes(t)) score += 22;
  }
  return score;
}

// 真随机 + 个人喜好全力优先 + 预算与分餐数量（早/午/晚）推荐，自动减少纯米饭占比
function smartRandomRecommend({
  budgetYuan = 150,
  bfCount = 2,
  lunchCount = 5,
  dinnerCount = 5,
  preferences = [],
  prevPickedIds = [],
  customPrices = null
}) {
  const prices = customPrices || loadCustomPrices();
  const prevSet = new Set(prevPickedIds || []);
  const prefs = (preferences || []).map(s => String(s).trim()).filter(Boolean);
  const wantsRice = prefs.some(p => p.includes('米饭') && !p.includes('少') && !p.includes('不'));
  const likesNoodle = prefs.some(p => p.includes('面'));

  const chosen = [];
  const chosenSet = new Set();
  const maxCost = budgetYuan <= 110 ? 12.5 : budgetYuan <= 165 ? 17.5 : 99;

  const byMeal = { breakfast: [], lunch: [], dinner: [] };
  const sampleInto = (rawPool, count, downweightRice, slotKey) => {
    if (count <= 0) return;
    const base = rawPool.filter(r => !chosenSet.has(r.id) && r.category !== 'sauce');

    const scored = base.map(r => {
      let prefScore = scorePreferenceMatch(r, prefs);
      const affordable = estimateRecipeCost(r, prices) <= maxCost;
      const isFresh = !prevSet.has(r.id);
      return { r, prefScore, affordable, isFresh };
    });

    const shuffled = shuffleArray(scored).sort((a, b) => {
      if (b.prefScore !== a.prefScore) return b.prefScore - a.prefScore;
      if (a.affordable !== b.affordable) return a.affordable ? -1 : 1;
      if (a.isFresh !== b.isFresh) return a.isFresh ? -1 : 1;
      return 0;
    });

    for (const item of shuffled) {
      if (chosen.length >= 25) break;
      if (!chosenSet.has(item.r.id)) {
        chosen.push(item.r.id);
        chosenSet.add(item.r.id);
        byMeal[slotKey].push(item.r.id);
        count--;
        if (count <= 0) break;
      }
    }
  };

  sampleInto(RECIPES.filter(r => r.category === 'breakfast'), bfCount, false, 'breakfast');

  const lunchPool = RECIPES.filter(r => ['noodle', 'ricecooker', 'rice'].includes(r.category));
  sampleInto(lunchPool, lunchCount, true, 'lunch');

  const dinnerPool = RECIPES.filter(r =>
    ['soup', 'stirfry', 'cold'].includes(r.category) ||
    (r.category === 'ricecooker' && r.calories <= 320) ||
    (likesNoodle && r.category === 'noodle' && r.calories <= 430)
  );
  sampleInto(dinnerPool, dinnerCount, true, 'dinner');

  chosen.byMeal = byMeal;
  return chosen;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function smartPreselectForBudget(budgetYuan, customPrices) {
  return smartRandomRecommend({ budgetYuan, bfCount: 2, lunchCount: 5, dinnerCount: 5, customPrices });
}

// ==================== 核心：智能食材分散度分析与一键替菜建议 ====================

function analyzeIngredientFragmentation(pickedRecipes, customPrices) {
  const prices = customPrices || loadCustomPrices();
  const vegSet = new Set(QUICK_INGREDIENTS[1].items);
  const meatSet = new Set(QUICK_INGREDIENTS[0].items);

  const vegCounts = new Map();
  const meatCounts = new Map();
  const allCounts = new Map();

  pickedRecipes.forEach(r => {
    (r.ingredients || []).forEach(ing => {
      allCounts.set(ing, (allCounts.get(ing) || 0) + 1);
      if (vegSet.has(ing)) vegCounts.set(ing, (vegCounts.get(ing) || 0) + 1);
      if (meatSet.has(ing)) meatCounts.set(ing, (meatCounts.get(ing) || 0) + 1);
    });
  });

  const vegCount = vegCounts.size;
  const meatCount = meatCounts.size;
  const tooManyVegs = vegCount > 6;
  const tooManyMeats = meatCount > 4;

  const suggestions = [];
  if (!tooManyVegs && !tooManyMeats) {
    return { vegCount, meatCount, tooManyVegs, tooManyMeats, suggestions };
  }

  // 找出仅出现 1 次的“孤立蔬菜/肉类”
  const orphanIngs = new Set();
  if (tooManyVegs) {
    for (const [ing, c] of vegCounts.entries()) if (c === 1) orphanIngs.add(ing);
  }
  if (tooManyMeats) {
    for (const [ing, c] of meatCounts.entries()) if (c === 1) orphanIngs.add(ing);
  }

  // 核心高频食材（已经买了 >=2 次，或本次保留的核心）
  const coreIngs = new Set(Array.from(allCounts.entries()).filter(([, c]) => c >= 2).map(([k]) => k));
  const pickedIdSet = new Set(pickedRecipes.map(r => r.id));

  // 找出包含孤立食材最多的菜，优先给出替换方案
  const culpritRecipes = pickedRecipes
    .map(r => ({
      recipe: r,
      orphans: (r.ingredients || []).filter(i => orphanIngs.has(i))
    }))
    .filter(x => x.orphans.length > 0)
    .sort((a, b) => b.orphans.length - a.orphans.length);

  for (const { recipe: fromR, orphans } of culpritRecipes) {
    if (suggestions.length >= 3) break;

    // 寻找同分类（或相近正餐类）、热量接近、且不引入新孤立食材的替代菜
    const sameGroup = r => {
      if (r.category === fromR.category) return true;
      if (['rice', 'noodle', 'ricecooker'].includes(fromR.category) && ['rice', 'noodle', 'ricecooker'].includes(r.category)) return true;
      if (['soup', 'stirfry', 'cold'].includes(fromR.category) && ['soup', 'stirfry', 'cold'].includes(r.category)) return true;
      return false;
    };

    const candidates = RECIPES
      .filter(r => !pickedIdSet.has(r.id) && r.category !== 'sauce' && sameGroup(r))
      .map(r => {
        const calDiff = Math.abs(r.calories - fromR.calories);
        if (calDiff > 160) return null;
        // 替代菜不能再包含新的孤立蔬菜/肉
        const newVegMeat = r.ingredients.filter(i => (vegSet.has(i) || meatSet.has(i)) && !allCounts.has(i));
        if (newVegMeat.length > 0) return null;
        const reuseHits = r.ingredients.filter(i => coreIngs.has(i) || (allCounts.has(i) && !orphanIngs.has(i))).length;
        return { r, score: reuseHits * 30 - calDiff * 0.2 };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    if (candidates.length > 0) {
      const toR = candidates[0].r;
      const savedYuan = Number(
        orphans.reduce((s, ing) => s + getIngredientPriceInfo(ing, prices).unitPrice, 0).toFixed(1)
      );
      suggestions.push({
        fromId: fromR.id,
        fromName: fromR.name,
        toId: toR.id,
        toName: toR.name,
        toCalories: toR.calories,
        savedIngredients: orphans,
        savedYuan,
        reason: `「${fromR.name}」单独用到了 ${orphans.join('、')}，换成「${toR.name}」可直接复用已买食材，少买 ${orphans.length} 样菜（约省 ¥${savedYuan}）`
      });
    }
  }

  return { vegCount, meatCount, tooManyVegs, tooManyMeats, suggestions };
}

// 汇总已选菜品 + 手动加菜 的分类小象采购清单
function buildGroceryFromPicked(pickedRecipes, extraGroceries, customPrices) {
  const prices = customPrices || loadCustomPrices();
  const counts = new Map();

  pickedRecipes.forEach(r => {
    (r.ingredients || []).forEach(ing => {
      const clean = String(ing).trim();
      if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
    });
  });

  (extraGroceries || []).forEach(extra => {
    const clean = String(extra).trim();
    if (clean && !counts.has(clean)) counts.set(clean, 1);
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

// ==================== 买菜确认后：把已选菜编排为本周 7 天饮食计划 ====================

function toScheduleMeal(recipe, mealType, targetKcal) {
  const diff = targetKcal - recipe.calories;
  let portionNote = '';
  let extraKcal = 0, extraPro = 0, extraCarb = 0, extraFat = 0;

  if (diff >= 180) {
    portionNote = '建议配 1颗水煮蛋 + 半碗杂粮饭(80g)';
    extraKcal = 170; extraPro = 9; extraCarb = 21; extraFat = 5;
  } else if (diff >= 100) {
    portionNote = '建议配 1颗水煮蛋或1杯无糖豆浆';
    extraKcal = 90; extraPro = 8; extraCarb = 4; extraFat = 5;
  } else if (diff <= -120) {
    portionNote = '主食减量 1/3 更贴合今日预算';
    extraKcal = -90; extraCarb = -22;
  }

  return {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mealType,
    recipeId: recipe.id,
    name: recipe.name,
    image: getRecipeImage(recipe),
    kcal: Math.max(120, Math.round(recipe.calories + extraKcal)),
    protein: Math.max(5, Math.round(recipe.protein + extraPro)),
    carbs: Math.max(5, Math.round(recipe.carbs + extraCarb)),
    fat: Math.max(2, Math.round(recipe.fat + extraFat)),
    ingredients: [...(recipe.ingredients || [])],
    portionNote,
    status: 'pending', // 'pending' | 'perfect' | 'custom'
    loggedKcal: null,
    loggedSummary: ''
  };
}

function buildScheduleFromPicked(pickedRecipes, startDate, fpCache, syncCfg, pickedByMeal) {
  const allPool = pickedRecipes.length ? pickedRecipes : RECIPES.slice(0, 9);
  const byId = new Map(allPool.map(r => [r.id, r]));

  const hasExplicitSlots = pickedByMeal && (
    (pickedByMeal.breakfast && pickedByMeal.breakfast.length > 0) ||
    (pickedByMeal.lunch && pickedByMeal.lunch.length > 0) ||
    (pickedByMeal.dinner && pickedByMeal.dinner.length > 0)
  );

  const bfPool = hasExplicitSlots
    ? (pickedByMeal.breakfast || []).map(id => byId.get(id)).filter(Boolean)
    : allPool.filter(r => r.category === 'breakfast');
  const lunchPool = hasExplicitSlots
    ? (pickedByMeal.lunch || []).map(id => byId.get(id)).filter(Boolean)
    : allPool.filter(r => ['rice', 'noodle', 'ricecooker'].includes(r.category));
  const dinnerPool = hasExplicitSlots
    ? (pickedByMeal.dinner || []).map(id => byId.get(id)).filter(Boolean)
    : allPool.filter(r => ['soup', 'stirfry', 'cold', 'ricecooker'].includes(r.category));

  const useBf = hasExplicitSlots ? bfPool : (bfPool.length ? bfPool : RECIPES.filter(r => r.category === 'breakfast').slice(0, 3));
  const useLunch = lunchPool.length ? lunchPool : allPool;
  const useDinner = dinnerPool.length ? dinnerPool : allPool;

  const days = [];
  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysIso(startDate, i);
    const budget = computeDailyBudget(dateStr, fpCache, syncCfg);
    const targetKcal = budget.targetKcal;

    const meals = [];
    if (useBf.length > 0) {
      meals.push(toScheduleMeal(useBf[i % useBf.length], 'breakfast', Math.round(targetKcal * 0.25)));
    }
    if (useLunch.length > 0) {
      meals.push(toScheduleMeal(useLunch[i % useLunch.length], 'lunch', Math.round(targetKcal * (useBf.length ? 0.40 : 0.52))));
    }
    if (useDinner.length > 0) {
      let dinner = useDinner[i % useDinner.length];
      if (meals.length && dinner.id === meals[meals.length - 1].recipeId && useDinner.length > 1) {
        dinner = useDinner[(i + 1) % useDinner.length];
      }
      meals.push(toScheduleMeal(dinner, 'dinner', Math.round(targetKcal * (useBf.length ? 0.35 : 0.48))));
    }

    days.push({
      date: dateStr,
      title: formatShortDateWithWeekday(dateStr),
      dayLabel: budget.linked ? budget.dayLabel : `目标 ${targetKcal} kcal`,
      targetKcal,
      meals
    });
  }

  return { startDate, createdAt: Date.now(), days };
}

// AI 解析小象订单文本校准本地单价
async function calibratePricesFromXiaoxiangText(rawText, aiConfig) {
  if (!aiConfig || !aiConfig.enabled || !aiConfig.apiKey || !aiConfig.baseUrl) {
    throw new Error('未检测到可用 AI 配置（请在 FitPulse 开启 AI 并同步一次）');
  }
  const base = aiConfig.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const knownNames = Object.keys(XIAOXIANG_DEFAULT_PRICES).join('、');

  const prompt = `从用户粘贴的小象超市订单文本中提取食材单价，映射到以下标准食材名：${knownNames}。
只返回纯 JSON 对象，格式如：{"鸡胸肉":{"unitPrice":11.9,"unitLabel":"500g"}}。
用户输入：${rawText}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${aiConfig.apiKey}` },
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    XIAOXIANG_DEFAULT_PRICES,
    getRecipeImage,
    smartRandomRecommend,
    smartPreselectForBudget,
    analyzeIngredientFragmentation,
    buildGroceryFromPicked,
    buildScheduleFromPicked
  };
}
