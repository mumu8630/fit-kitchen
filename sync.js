// 轻食厨房 ↔ FitPulse Cloudflare Workers 双向联动与预算计算模块

const STORAGE_SYNC_CFG = 'fit_kitchen_sync_cfg_v1';
const STORAGE_FP_CACHE = 'fit_kitchen_fp_cache_v1';
const STORAGE_DIET_DAYS = 'fit_kitchen_diet_days_v1';
const SHARED_COOKIE_NAME = 'zovoel_sync_key';
const FIT_SITE_URL = 'https://fit.zovoel.me';

const DEFAULT_SYNC_CFG = {
  workerUrl: FIT_SITE_URL,
  syncKey: '',
  manualKcal: 1800,
  manualProtein: 120,
  manualCarbs: 180,
  manualFat: 55
};

function readSharedCookieKey() {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${SHARED_COOKIE_NAME}=([^;]+)`));
    return m ? decodeURIComponent(m[1]).trim() : '';
  } catch {
    return '';
  }
}

function writeSharedCookieKey(syncKey) {
  const trimmed = String(syncKey || '').trim();
  if (trimmed.length < 4) return;
  try {
    const host = window.location.hostname;
    const domainPart = (host === 'zovoel.me' || host.endsWith('.zovoel.me')) ? '; Domain=.zovoel.me' : '';
    const securePart = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${SHARED_COOKIE_NAME}=${encodeURIComponent(trimmed)}; Path=/; Max-Age=31536000; SameSite=Lax${domainPart}${securePart}`;
  } catch {}
}

function consumeIncomingHashParams() {
  const out = { key: '', date: '' };
  try {
    const hash = window.location.hash || '';
    if (!hash) return out;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const k = (params.get('k') || '').trim();
    const d = (params.get('d') || '').trim();
    if (k.length >= 4) out.key = k;
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) out.date = d;
    if (out.key || out.date) {
      params.delete('k');
      params.delete('d');
      const rest = params.toString();
      window.history.replaceState(null, '', window.location.pathname + window.location.search + (rest ? `#${rest}` : ''));
    }
  } catch {}
  return out;
}

function buildFitJumpUrl(cfg) {
  const base = cleanWorkerBase((cfg && cfg.workerUrl) || FIT_SITE_URL) || FIT_SITE_URL;
  const k = String((cfg && cfg.syncKey) || '').trim();
  return k.length >= 4 ? `${base}/#k=${encodeURIComponent(k)}` : base;
}

function loadSyncConfig() {
  let cfg = { ...DEFAULT_SYNC_CFG };
  try {
    const raw = localStorage.getItem(STORAGE_SYNC_CFG);
    if (raw) cfg = { ...DEFAULT_SYNC_CFG, ...JSON.parse(raw) };
  } catch {}

  if (!cfg.workerUrl) cfg.workerUrl = FIT_SITE_URL;

  const cookieKey = readSharedCookieKey();
  if (!cfg.syncKey && cookieKey.length >= 4) {
    cfg.syncKey = cookieKey;
    saveSyncConfig(cfg);
  } else if (cfg.syncKey && cfg.syncKey.trim().length >= 4 && !cookieKey) {
    writeSharedCookieKey(cfg.syncKey);
  }
  return cfg;
}

function saveSyncConfig(cfg) {
  const next = { ...DEFAULT_SYNC_CFG, ...cfg, workerUrl: cleanWorkerBase(cfg.workerUrl) || FIT_SITE_URL };
  try {
    localStorage.setItem(STORAGE_SYNC_CFG, JSON.stringify(next));
  } catch {}
  if (next.syncKey && next.syncKey.trim().length >= 4) {
    writeSharedCookieKey(next.syncKey);
  }
}

function loadFitPulseCache() {
  try {
    const raw = localStorage.getItem(STORAGE_FP_CACHE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveFitPulseCache(data) {
  try {
    localStorage.setItem(STORAGE_FP_CACHE, JSON.stringify(data));
  } catch {}
}

function loadDietDays() {
  try {
    const raw = localStorage.getItem(STORAGE_DIET_DAYS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveDietDays(days) {
  try {
    localStorage.setItem(STORAGE_DIET_DAYS, JSON.stringify(days));
  } catch {}
}

function localTodayStr() {
  const dt = new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function addDaysIso(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

// 计算指定日期在 FitPulse 中的预算与训练状态
function computeDailyBudget(dateStr, fpCache, syncCfg) {
  if (!fpCache || !fpCache.profile) {
    return {
      linked: false,
      dayLabel: '未联动 · 手动预算',
      dayType: 'manual',
      burnKcal: 0,
      targetKcal: syncCfg.manualKcal || 1800,
      targetProtein: syncCfg.manualProtein || 120,
      targetCarbs: syncCfg.manualCarbs || 180,
      targetFat: syncCfg.manualFat || 55,
      aiConfig: null
    };
  }

  const p = fpCache.profile;
  const workouts = Array.isArray(fpCache.workouts) ? fpCache.workouts : [];
  const dayWorkouts = workouts.filter(w => w.date === dateStr);
  const burnKcal = dayWorkouts.reduce((s, w) => s + (Number(w.totalKcal) || 0), 0);

  // 基础代谢 Mifflin-St Jeor
  const w = Number(p.weightKg) || 70;
  const h = Number(p.heightCm) || 175;
  const age = Number(p.age) || 28;
  const bmr = p.sex === 'female'
    ? 10 * w + 6.25 * h - 5 * age - 161
    : 10 * w + 6.25 * h - 5 * age + 5;

  const actMap = { sedentary: 1.25, light: 1.375, moderate: 1.5 };
  const tdee = bmr * (actMap[p.activityLevel] || 1.35);

  const goal = p.fitnessGoal || 'cut';
  const deficit = goal === 'cut' ? -450 : goal === 'bulk' ? 250 : 0;

  // 判断当天是否训练日（有打卡或按排班）
  let isTrainDay = burnKcal > 0;
  if (!isTrainDay && fpCache.plan && fpCache.plan.schedule && fpCache.plan.schedule.startDate) {
    const sch = fpCache.plan.schedule;
    const [sy, sm, sd] = sch.startDate.split('-').map(Number);
    const [cy, cm, cd] = dateStr.split('-').map(Number);
    const diff = Math.round((Date.UTC(cy, cm - 1, cd) - Date.UTC(sy, sm - 1, sd)) / 86400000);
    const trainDays = sch.trainDays || 3;
    const restDays = sch.restDays || 1;
    const cycle = trainDays + restDays;
    if (diff >= 0 && cycle > 0) {
      isTrainDay = (diff % cycle) < trainDays;
    }
  }

  let dayLabel = isTrainDay ? '训练日' : '休息日';
  let targetKcal = Math.round(tdee + deficit + (isTrainDay ? Math.max(150, Math.round(burnKcal * 0.5)) : -100));
  targetKcal = Math.max(1200, targetKcal);

  // 蛋白优先（减脂约 1.8g/kg），碳水按训练日/碳水循环调节
  let targetProtein = Math.round(w * (goal === 'cut' ? 1.8 : 1.6));
  let targetFat = Math.round((targetKcal * 0.24) / 9);
  let targetCarbs = Math.max(60, Math.round((targetKcal - targetProtein * 4 - targetFat * 9) / 4));

  // 如果 FitPulse 开启了 112113 碳水循环
  if (p.dietMode === 'cycle112113' && p.cycleStartDate) {
    const [sy, sm, sd] = p.cycleStartDate.split('-').map(Number);
    const [cy, cm, cd] = dateStr.split('-').map(Number);
    const diff = Math.round((Date.UTC(cy, cm - 1, cd) - Date.UTC(sy, sm - 1, sd)) / 86400000);
    const pattern = [1, 1, 2, 1, 1, 3]; // 1=低碳 2=中碳 3=高碳
    const slot = diff >= 0 ? pattern[diff % 6] : 1;
    if (slot === 1) {
      dayLabel = '112113 · 低碳日';
      targetCarbs = Math.round(w * 1.4);
      targetKcal = Math.round(targetProtein * 4 + targetCarbs * 4 + targetFat * 9);
    } else if (slot === 2) {
      dayLabel = '112113 · 中碳日';
      targetCarbs = Math.round(w * 2.4);
      targetKcal = Math.round(targetProtein * 4 + targetCarbs * 4 + targetFat * 9);
    } else {
      dayLabel = '112113 · 高碳日';
      targetCarbs = Math.round(w * 3.5);
      targetFat = Math.round(w * 0.6);
      targetKcal = Math.round(targetProtein * 4 + targetCarbs * 4 + targetFat * 9);
    }
  }

  return {
    linked: true,
    dayLabel,
    dayType: isTrainDay ? 'train' : 'rest',
    burnKcal: Math.round(burnKcal),
    targetKcal,
    targetProtein,
    targetCarbs,
    targetFat,
    aiConfig: p.aiConfig || null
  };
}

function cleanWorkerBase(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

async function pullFitPulseSync(cfg) {
  const base = cleanWorkerBase(cfg.workerUrl);
  const key = String(cfg.syncKey || '').trim();
  if (!base || key.length < 4) {
    return { ok: false, message: '请填写完整的 Worker 地址和至少 4 位同步口令' };
  }
  try {
    const res = await fetch(`${base}/api/sync`, {
      method: 'GET',
      headers: { 'X-Sync-Key': key }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, message: err.error || `拉取 FitPulse 失败 (${res.status})` };
    }
    const data = await res.json();
    saveFitPulseCache({
      profile: data.profile || null,
      workouts: Array.isArray(data.workouts) ? data.workouts : [],
      plan: data.plan || null,
      syncedAt: Date.now()
    });
    return { ok: true, data, message: '已同步 FitPulse 训练与身体档案' };
  } catch (e) {
    return { ok: false, message: '网络或跨域异常，请确认 FitPulse Worker 已重新部署' };
  }
}

async function pullDietFromCloud(cfg) {
  const base = cleanWorkerBase(cfg.workerUrl);
  const key = String(cfg.syncKey || '').trim();
  if (!base || key.length < 4) return { ok: false };
  try {
    const res = await fetch(`${base}/api/diet`, {
      method: 'GET',
      headers: { 'X-Sync-Key': key }
    });
    if (!res.ok) return { ok: false };
    const payload = await res.json();
    if (payload && typeof payload.days === 'object' && payload.days !== null) {
      return { ok: true, days: payload.days, updatedAt: payload.updatedAt || 0 };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

async function pushDietToCloud(cfg, days) {
  const base = cleanWorkerBase(cfg.workerUrl);
  const key = String(cfg.syncKey || '').trim();
  if (!base || key.length < 4) return { ok: false };
  try {
    const res = await fetch(`${base}/api/diet`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Sync-Key': key
      },
      body: JSON.stringify({ days, updatedAt: Date.now() })
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}
