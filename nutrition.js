// 本地中国饮食克重与干重/熟重营养计算引擎 + AI 估算兜底

const FOOD_NUTRITION_DB = [
  // ========== 主食（严格区分干重 / 湿面 / 熟重） ==========
  {
    name: '手擀面',
    aliases: ['楼下手擀面', '手工面', '拉面', '刀削面', '切面', '碱水面', '阳春面', '面条'],
    defaultMode: 'cooked',
    unitGrams: { '碗': 180, '份': 180, '把': 80 },
    modes: {
      dry: { kcal: 352, protein: 11.2, carbs: 73.0, fat: 1.2, label: '干重' },
      raw: { kcal: 284, protein: 9.0, carbs: 59.0, fat: 1.0, label: '湿鲜面' },
      cooked: { kcal: 116, protein: 3.6, carbs: 24.0, fat: 0.4, label: '熟重' }
    }
  },
  {
    name: '挂面',
    aliases: ['龙须面', '白挂面', '鸡蛋挂面'],
    defaultMode: 'dry',
    unitGrams: { '把': 80, '碗': 180 },
    modes: {
      dry: { kcal: 348, protein: 10.5, carbs: 73.5, fat: 1.0, label: '干重' },
      cooked: { kcal: 112, protein: 3.4, carbs: 23.8, fat: 0.3, label: '熟重' }
    }
  },
  {
    name: '荞麦面',
    aliases: ['黑荞麦面', '苦荞面', '纯荞麦面', '全麦面'],
    defaultMode: 'dry',
    unitGrams: { '把': 70, '块': 60, '碗': 180 },
    modes: {
      dry: { kcal: 340, protein: 12.2, carbs: 68.0, fat: 2.0, label: '干重' },
      cooked: { kcal: 110, protein: 4.0, carbs: 22.0, fat: 0.6, label: '熟重' }
    }
  },
  {
    name: '意大利面',
    aliases: ['意面', '通心粉', '全麦意面'],
    defaultMode: 'dry',
    unitGrams: { '把': 75, '份': 180 },
    modes: {
      dry: { kcal: 352, protein: 12.5, carbs: 71.0, fat: 1.5, label: '干重' },
      cooked: { kcal: 131, protein: 4.7, carbs: 26.5, fat: 0.6, label: '熟重' }
    }
  },
  {
    name: '魔芋面',
    aliases: ['魔芋丝', '魔芋结', '魔芋凉皮', '魔芋'],
    defaultMode: 'cooked',
    unitGrams: { '盒': 200, '袋': 200, '份': 200 },
    modes: {
      cooked: { kcal: 12, protein: 0.2, carbs: 2.5, fat: 0.1, label: '熟重' },
      dry: { kcal: 12, protein: 0.2, carbs: 2.5, fat: 0.1, label: '净重' }
    }
  },
  {
    name: '米饭',
    aliases: ['白米饭', '大米饭', '大米', '杂粮饭', '糙米饭', '糙米', '二米饭', '黑米饭'],
    defaultMode: 'cooked',
    unitGrams: { '碗': 150, '小碗': 120, '半碗': 80, '份': 150 },
    modes: {
      dry: { kcal: 346, protein: 7.4, carbs: 77.2, fat: 0.8, label: '生米干重' },
      raw: { kcal: 346, protein: 7.4, carbs: 77.2, fat: 0.8, label: '生米干重' },
      cooked: { kcal: 116, protein: 2.6, carbs: 25.8, fat: 0.3, label: '熟饭' }
    }
  },
  {
    name: '燕麦',
    aliases: ['燕麦片', '生燕麦', '纯燕麦', '即食燕麦'],
    defaultMode: 'dry',
    unitGrams: { '勺': 12, '把': 30, '份': 40 },
    modes: {
      dry: { kcal: 377, protein: 13.5, carbs: 66.0, fat: 6.7, label: '干重' },
      cooked: { kcal: 70, protein: 2.5, carbs: 12.2, fat: 1.2, label: '熟粥' }
    }
  },
  {
    name: '全麦吐司',
    aliases: ['吐司', '全麦面包', '面包', '全麦卷饼', '卷饼皮'],
    defaultMode: 'cooked',
    unitGrams: { '片': 40, '张': 45, '个': 60 },
    modes: {
      cooked: { kcal: 248, protein: 9.5, carbs: 45.0, fat: 3.4, label: '成品' }
    }
  },
  {
    name: '馒头',
    aliases: ['白馒头', '全麦馒头', '花卷', '杂粮馒头'],
    defaultMode: 'cooked',
    unitGrams: { '个': 90, '半个': 45 },
    modes: {
      cooked: { kcal: 223, protein: 7.0, carbs: 47.0, fat: 1.1, label: '熟重' }
    }
  },
  {
    name: '玉米',
    aliases: ['甜玉米', '糯玉米', '玉米棒', '玉米粒'],
    defaultMode: 'cooked',
    unitGrams: { '根': 160, '半根': 80, '段': 80 },
    modes: {
      cooked: { kcal: 112, protein: 4.0, carbs: 22.8, fat: 1.2, label: '可食部' }
    }
  },
  {
    name: '红薯',
    aliases: ['地瓜', '烤红薯', '蒸红薯', '番薯', '紫薯'],
    defaultMode: 'cooked',
    unitGrams: { '个': 150, '块': 100 },
    modes: {
      cooked: { kcal: 99, protein: 1.5, carbs: 23.0, fat: 0.2, label: '熟重' },
      raw: { kcal: 86, protein: 1.4, carbs: 20.1, fat: 0.2, label: '生重' }
    }
  },
  {
    name: '南瓜',
    aliases: ['贝贝南瓜', '板栗南瓜', '蒸南瓜'],
    defaultMode: 'cooked',
    unitGrams: { '块': 120, '个': 200 },
    modes: {
      cooked: { kcal: 68, protein: 1.8, carbs: 15.5, fat: 0.2, label: '熟重' }
    }
  },
  {
    name: '土豆',
    aliases: ['马铃薯', '洋芋', '蒸土豆'],
    defaultMode: 'cooked',
    unitGrams: { '个': 150, '半个': 75 },
    modes: {
      cooked: { kcal: 81, protein: 2.0, carbs: 17.8, fat: 0.2, label: '熟重' },
      raw: { kcal: 77, protein: 2.0, carbs: 17.2, fat: 0.1, label: '生重' }
    }
  },
  {
    name: '山药',
    aliases: ['铁棍山药', '蒸山药'],
    defaultMode: 'cooked',
    unitGrams: { '段': 100, '根': 180 },
    modes: {
      cooked: { kcal: 57, protein: 1.9, carbs: 12.4, fat: 0.2, label: '熟重' }
    }
  },

  // ========== 肉蛋海鲜（区分生重 / 熟重） ==========
  {
    name: '鸡胸肉',
    aliases: ['鸡胸', '鸡小胸', '水煮鸡胸', '即食鸡胸', '煎鸡胸'],
    defaultMode: 'raw',
    unitGrams: { '块': 150, '袋': 100, '片': 80 },
    modes: {
      raw: { kcal: 118, protein: 24.0, carbs: 0.5, fat: 1.9, label: '生重' },
      cooked: { kcal: 165, protein: 31.0, carbs: 0.5, fat: 3.6, label: '熟重' }
    }
  },
  {
    name: '去皮鸡腿肉',
    aliases: ['鸡腿肉', '鸡腿', '琵琶腿', '卤鸡腿'],
    defaultMode: 'raw',
    unitGrams: { '个': 120, '只': 120 },
    modes: {
      raw: { kcal: 130, protein: 20.5, carbs: 0.5, fat: 5.0, label: '生重' },
      cooked: { kcal: 178, protein: 26.0, carbs: 0.5, fat: 7.5, label: '熟重' }
    }
  },
  {
    name: '牛肉',
    aliases: ['牛里脊', '牛腱子', '卤牛肉', '酱牛肉', '瘦牛肉', '牛肉片', '牛排'],
    defaultMode: 'raw',
    unitGrams: { '块': 150, '片': 20, '份': 120 },
    modes: {
      raw: { kcal: 125, protein: 21.5, carbs: 0.5, fat: 4.2, label: '生重' },
      cooked: { kcal: 195, protein: 31.0, carbs: 1.0, fat: 7.2, label: '熟重' }
    }
  },
  {
    name: '肥牛卷',
    aliases: ['肥牛', '肥牛片', '牛腩'],
    defaultMode: 'raw',
    unitGrams: { '卷': 18, '片': 18, '份': 100 },
    modes: {
      raw: { kcal: 245, protein: 17.0, carbs: 0.5, fat: 19.0, label: '生重' },
      cooked: { kcal: 270, protein: 21.0, carbs: 0.5, fat: 20.0, label: '熟重' }
    }
  },
  {
    name: '猪里脊',
    aliases: ['里脊肉', '纯瘦肉', '瘦猪肉', '猪肉丝'],
    defaultMode: 'raw',
    unitGrams: { '份': 120 },
    modes: {
      raw: { kcal: 143, protein: 20.5, carbs: 1.0, fat: 6.2, label: '生重' },
      cooked: { kcal: 198, protein: 27.5, carbs: 1.0, fat: 8.8, label: '熟重' }
    }
  },
  {
    name: '虾仁',
    aliases: ['大虾', '基围虾', '鲜虾', '白灼虾', '虾'],
    defaultMode: 'raw',
    unitGrams: { '只': 12, '个': 12, '份': 100 },
    modes: {
      raw: { kcal: 85, protein: 18.6, carbs: 0.8, fat: 0.8, label: '生重' },
      cooked: { kcal: 105, protein: 22.5, carbs: 0.8, fat: 1.1, label: '熟重' }
    }
  },
  {
    name: '虾滑',
    aliases: ['纯虾滑', '鲜虾滑'],
    defaultMode: 'raw',
    unitGrams: { '份': 120, '袋': 150 },
    modes: {
      raw: { kcal: 108, protein: 17.5, carbs: 5.5, fat: 1.5, label: '净重' },
      cooked: { kcal: 118, protein: 19.0, carbs: 6.0, fat: 1.6, label: '熟重' }
    }
  },
  {
    name: '巴沙鱼',
    aliases: ['龙利鱼', '巴沙鱼柳', '鱼柳', '鲈鱼', '鳕鱼', '鱼肉'],
    defaultMode: 'raw',
    unitGrams: { '块': 150, '片': 150 },
    modes: {
      raw: { kcal: 88, protein: 16.5, carbs: 0.5, fat: 2.2, label: '生重' },
      cooked: { kcal: 112, protein: 21.0, carbs: 0.5, fat: 2.8, label: '熟重' }
    }
  },
  {
    name: '鱿鱼',
    aliases: ['鱿鱼须', '鱿鱼卷'],
    defaultMode: 'raw',
    unitGrams: { '份': 150 },
    modes: {
      raw: { kcal: 82, protein: 16.0, carbs: 2.5, fat: 1.0, label: '生重' },
      cooked: { kcal: 108, protein: 21.0, carbs: 3.0, fat: 1.3, label: '熟重' }
    }
  },
  {
    name: '鸡蛋',
    aliases: ['水煮蛋', '荷包蛋', '煎蛋', '茶叶蛋', '卤蛋', '滑蛋', '炒蛋', '蛋'],
    defaultMode: 'cooked',
    unitGrams: { '个': 50, '颗': 50, '只': 50 },
    modes: {
      cooked: { kcal: 144, protein: 12.8, carbs: 1.2, fat: 9.6, label: '去壳重' }
    }
  },
  {
    name: '鸡蛋白',
    aliases: ['蛋清'],
    defaultMode: 'cooked',
    unitGrams: { '个': 33, '颗': 33 },
    modes: {
      cooked: { kcal: 52, protein: 11.0, carbs: 0.7, fat: 0.2, label: '净重' }
    }
  },

  // ========== 豆制品 / 奶制品 ==========
  {
    name: '嫩豆腐',
    aliases: ['内酯豆腐', '绢豆腐', '南豆腐', '豆腐'],
    defaultMode: 'cooked',
    unitGrams: { '盒': 300, '半盒': 150, '块': 150 },
    modes: {
      cooked: { kcal: 55, protein: 5.5, carbs: 2.5, fat: 2.6, label: '净重' }
    }
  },
  {
    name: '老豆腐',
    aliases: ['北豆腐', '卤水豆腐', '冻豆腐'],
    defaultMode: 'cooked',
    unitGrams: { '块': 150 },
    modes: {
      cooked: { kcal: 98, protein: 11.0, carbs: 2.8, fat: 4.8, label: '净重' }
    }
  },
  {
    name: '豆皮',
    aliases: ['千张', '豆腐皮', '百叶', '豆腐干', '豆干'],
    defaultMode: 'cooked',
    unitGrams: { '张': 50, '份': 80 },
    modes: {
      cooked: { kcal: 244, protein: 24.5, carbs: 8.0, fat: 12.5, label: '净重' }
    }
  },
  {
    name: '纯牛奶',
    aliases: ['牛奶', '脱脂牛奶', '低脂牛奶'],
    defaultMode: 'cooked',
    unitGrams: { '盒': 250, '杯': 250, 'ml': 1 },
    modes: {
      cooked: { kcal: 65, protein: 3.3, carbs: 4.8, fat: 3.6, label: '每100ml' }
    }
  },
  {
    name: '无糖酸奶',
    aliases: ['酸奶', '希腊酸奶', '简醇'],
    defaultMode: 'cooked',
    unitGrams: { '杯': 120, '盒': 135, '勺': 25 },
    modes: {
      cooked: { kcal: 68, protein: 4.2, carbs: 5.0, fat: 3.2, label: '净重' }
    }
  },
  {
    name: '无糖豆浆',
    aliases: ['豆浆'],
    defaultMode: 'cooked',
    unitGrams: { '杯': 300, '碗': 300 },
    modes: {
      cooked: { kcal: 31, protein: 3.0, carbs: 1.5, fat: 1.4, label: '每100ml' }
    }
  },

  // ========== 蔬菜与菌菇 ==========
  {
    name: '西兰花',
    aliases: ['绿花菜'],
    defaultMode: 'cooked',
    unitGrams: { '朵': 30, '份': 150 },
    modes: { cooked: { kcal: 36, protein: 3.5, carbs: 4.5, fat: 0.4, label: '净重' } }
  },
  {
    name: '包菜',
    aliases: ['卷心菜', '圆白菜', '高丽菜', '手撕包菜'],
    defaultMode: 'cooked',
    unitGrams: { '份': 150, '半个': 200 },
    modes: { cooked: { kcal: 25, protein: 1.5, carbs: 4.6, fat: 0.2, label: '净重' } }
  },
  {
    name: '生菜',
    aliases: ['油麦菜', '青菜', '小白菜', '油菜', '上海青', '绿叶菜', '菠菜', '空心菜', '菜心', '生菜叶'],
    defaultMode: 'cooked',
    unitGrams: { '把': 150, '份': 150, '片': 20 },
    modes: { cooked: { kcal: 20, protein: 1.8, carbs: 2.8, fat: 0.3, label: '净重' } }
  },
  {
    name: '白菜',
    aliases: ['娃娃菜', '大白菜'],
    defaultMode: 'cooked',
    unitGrams: { '棵': 220, '份': 150 },
    modes: { cooked: { kcal: 18, protein: 1.5, carbs: 3.1, fat: 0.2, label: '净重' } }
  },
  {
    name: '番茄',
    aliases: ['西红柿', '圣女果', '小番茄'],
    defaultMode: 'cooked',
    unitGrams: { '个': 150, '颗': 15 },
    modes: { cooked: { kcal: 20, protein: 0.9, carbs: 4.0, fat: 0.2, label: '净重' } }
  },
  {
    name: '黄瓜',
    aliases: ['青瓜', '拍黄瓜'],
    defaultMode: 'cooked',
    unitGrams: { '根': 160, '半根': 80 },
    modes: { cooked: { kcal: 16, protein: 0.8, carbs: 2.9, fat: 0.2, label: '净重' } }
  },
  {
    name: '西葫芦',
    aliases: ['角瓜'],
    defaultMode: 'cooked',
    unitGrams: { '根': 250, '份': 150 },
    modes: { cooked: { kcal: 18, protein: 0.8, carbs: 3.2, fat: 0.2, label: '净重' } }
  },
  {
    name: '冬瓜',
    aliases: ['带皮冬瓜'],
    defaultMode: 'cooked',
    unitGrams: { '份': 200 },
    modes: { cooked: { kcal: 12, protein: 0.4, carbs: 2.6, fat: 0.2, label: '净重' } }
  },
  {
    name: '青椒',
    aliases: ['彩椒', '尖椒', '螺丝椒', '甜椒'],
    defaultMode: 'cooked',
    unitGrams: { '个': 80 },
    modes: { cooked: { kcal: 22, protein: 1.0, carbs: 4.5, fat: 0.2, label: '净重' } }
  },
  {
    name: '洋葱',
    aliases: ['紫洋葱'],
    defaultMode: 'cooked',
    unitGrams: { '个': 180, '半个': 90 },
    modes: { cooked: { kcal: 40, protein: 1.1, carbs: 9.0, fat: 0.2, label: '净重' } }
  },
  {
    name: '胡萝卜',
    aliases: ['红萝卜'],
    defaultMode: 'cooked',
    unitGrams: { '根': 120, '半根': 60 },
    modes: { cooked: { kcal: 39, protein: 1.0, carbs: 8.8, fat: 0.2, label: '净重' } }
  },
  {
    name: '菌菇',
    aliases: ['金针菇', '口蘑', '香菇', '白玉菇', '蟹味菇', '杏鲍菇', '平菇', '蘑菇'],
    defaultMode: 'cooked',
    unitGrams: { '把': 100, '个': 25, '份': 120 },
    modes: { cooked: { kcal: 28, protein: 2.6, carbs: 4.2, fat: 0.3, label: '净重' } }
  },
  {
    name: '木耳',
    aliases: ['黑木耳', '凉拌木耳'],
    defaultMode: 'cooked',
    unitGrams: { '把': 80, '份': 100 },
    modes: { cooked: { kcal: 27, protein: 1.5, carbs: 6.0, fat: 0.2, label: '泡发重' } }
  },
  {
    name: '芹菜',
    aliases: ['西芹', '香芹'],
    defaultMode: 'cooked',
    unitGrams: { '份': 150 },
    modes: { cooked: { kcal: 16, protein: 0.8, carbs: 3.0, fat: 0.1, label: '净重' } }
  },
  {
    name: '豆芽',
    aliases: ['绿豆芽', '黄豆芽'],
    defaultMode: 'cooked',
    unitGrams: { '把': 120, '份': 150 },
    modes: { cooked: { kcal: 18, protein: 2.1, carbs: 2.9, fat: 0.1, label: '净重' } }
  },
  {
    name: '花菜',
    aliases: ['菜花', '白花菜'],
    defaultMode: 'cooked',
    unitGrams: { '份': 150 },
    modes: { cooked: { kcal: 24, protein: 2.1, carbs: 4.6, fat: 0.2, label: '净重' } }
  },
  {
    name: '海带',
    aliases: ['海带丝', '海带结', '裙带菜', '紫菜'],
    defaultMode: 'cooked',
    unitGrams: { '份': 100 },
    modes: { cooked: { kcal: 16, protein: 1.2, carbs: 2.5, fat: 0.1, label: '泡发重' } }
  },
  {
    name: '泡菜',
    aliases: ['辣白菜', '韩式泡菜'],
    defaultMode: 'cooked',
    unitGrams: { '份': 80 },
    modes: { cooked: { kcal: 30, protein: 1.5, carbs: 5.5, fat: 0.3, label: '净重' } }
  },
  {
    name: '香蕉',
    aliases: ['小米蕉'],
    defaultMode: 'cooked',
    unitGrams: { '根': 100, '半根': 50 },
    modes: { cooked: { kcal: 93, protein: 1.4, carbs: 22.0, fat: 0.2, label: '去皮重' } }
  },
  {
    name: '苹果',
    aliases: ['梨', '橙子', '柚子', '桃子', '蓝莓', '草莓'],
    defaultMode: 'cooked',
    unitGrams: { '个': 180, '份': 150 },
    modes: { cooked: { kcal: 52, protein: 0.4, carbs: 13.5, fat: 0.2, label: '可食部' } }
  },
  {
    name: '芝麻酱',
    aliases: ['麻酱', '花生酱'],
    defaultMode: 'cooked',
    unitGrams: { '勺': 15 },
    modes: { cooked: { kcal: 618, protein: 19.0, carbs: 16.0, fat: 53.0, label: '净重' } }
  },
  {
    name: '食用油',
    aliases: ['橄榄油', '花生油', '玉米油', '香油', '油'],
    defaultMode: 'cooked',
    unitGrams: { '勺': 10, '茶匙': 5 },
    modes: { cooked: { kcal: 899, protein: 0, carbs: 0, fat: 99.9, label: '净重' } }
  }
];

function detectWeightMode(segment) {
  if (/干重|干面|干的|干粉|生米|干\d/.test(segment)) return 'dry';
  if (/湿面|鲜面|生重|生的|生肉/.test(segment)) return 'raw';
  if (/熟重|煮熟|熟的|熟饭|熟面|熟肉|卤|煮/.test(segment)) return 'cooked';
  return null;
}

function matchFoodItem(cleanName) {
  const lower = cleanName.toLowerCase();
  let best = null;
  let bestLen = 0;

  for (const item of FOOD_NUTRITION_DB) {
    const names = [item.name, ...(item.aliases || [])];
    for (const candidate of names) {
      const cLow = candidate.toLowerCase();
      if (lower.includes(cLow) && cLow.length > bestLen) {
        best = item;
        bestLen = cLow.length;
      }
    }
  }
  return best;
}

function extractGramsAndUnit(segment, foodItem) {
  // 1. 显式克/g/ml/两/斤
  const gramMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|G|克|ml|ML|毫升)/);
  if (gramMatch) {
    return { grams: Math.round(parseFloat(gramMatch[1])), unitLabel: null };
  }
  const liangMatch = segment.match(/(\d+(?:\.\d+)?)\s*两/);
  if (liangMatch) {
    return { grams: Math.round(parseFloat(liangMatch[1]) * 50), unitLabel: `${liangMatch[1]}两` };
  }
  const jinMatch = segment.match(/(\d+(?:\.\d+)?)\s*斤/);
  if (jinMatch) {
    return { grams: Math.round(parseFloat(jinMatch[1]) * 500), unitLabel: `${jinMatch[1]}斤` };
  }

  // 2. 中文“半”或数字 + 常见量词（个、碗、片、根、块、盒、把、勺、只、颗、杯、份）
  const cnNumMap = { '半': 0.5, '一': 1, '两': 2, '二': 2, '三': 3, '四': 4, '五': 5 };
  const unitMatch = segment.match(/(\d+(?:\.\d+)?|[半一两二三四五])\s*(小碗|半碗|碗|个|颗|只|片|张|根|段|块|盒|袋|把|勺|杯|朵|棵|份|卷)/);
  if (unitMatch) {
    const rawQty = unitMatch[1];
    const qty = cnNumMap[rawQty] !== undefined ? cnNumMap[rawQty] : parseFloat(rawQty);
    const unit = unitMatch[2];
    const defaultUnits = {
      '碗': 150, '小碗': 120, '半碗': 80, '个': 80, '颗': 50, '只': 50,
      '片': 40, '张': 45, '根': 150, '段': 100, '块': 120, '盒': 200,
      '袋': 150, '把': 100, '勺': 15, '杯': 250, '朵': 30, '棵': 200, '份': 150, '卷': 20
    };
    const perUnit = (foodItem && foodItem.unitGrams && foodItem.unitGrams[unit]) || defaultUnits[unit] || 100;
    return { grams: Math.max(5, Math.round(qty * perUnit)), unitLabel: `${rawQty}${unit}` };
  }

  // 3. 纯数字兜底（默认克）
  const bareNum = segment.match(/(\d+(?:\.\d+)?)/);
  if (bareNum) {
    return { grams: Math.round(parseFloat(bareNum[1])), unitLabel: null };
  }

  // 4. 没写数字时给一个合理默认份量
  return { grams: 100, unitLabel: '默认1份' };
}

function calcEntryFromFoodItem(foodItem, displayName, grams, explicitMode, rawSegment) {
  const modeKey = (explicitMode && foodItem.modes[explicitMode])
    ? explicitMode
    : (foodItem.modes[foodItem.defaultMode] ? foodItem.defaultMode : Object.keys(foodItem.modes)[0]);

  const ref = foodItem.modes[modeKey];
  const factor = grams / 100;

  let kcal = ref.kcal * factor;
  let protein = ref.protein * factor;
  let carbs = ref.carbs * factor;
  let fat = ref.fat * factor;

  // 家常炒菜/煎炸用油微调（仅对非纯油/非干重主食）
  let oilNote = '';
  const isStirFry = /炒|煎|红烧|爆|油泼|干煸/.test(rawSegment) && !/无油|水煮|白灼|清蒸|凉拌/.test(rawSegment);
  if (isStirFry && modeKey !== 'dry' && foodItem.name !== '食用油') {
    const extraFat = /外卖|重油|红烧/.test(rawSegment) ? 6.5 : 3.0;
    fat += extraFat;
    kcal += extraFat * 9;
    oilNote = extraFat > 5 ? ' · 含外卖炒油' : ' · 含少许炒油';
  }

  return {
    id: 'diet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    name: displayName,
    weightMode: modeKey,
    weightModeLabel: ref.label || (modeKey === 'dry' ? '干重' : modeKey === 'raw' ? '生重' : '熟重'),
    grams,
    kcal: Math.round(kcal),
    protein: Number(protein.toFixed(1)),
    carbs: Number(carbs.toFixed(1)),
    fat: Number(fat.toFixed(1)),
    per100: ref,
    matched: true,
    source: 'local',
    note: `按${foodItem.name}(${ref.label}) ${ref.kcal}kcal/100g${oilNote}`
  };
}

function parseFoodInput(rawText) {
  const segments = String(rawText || '')
    .split(/[\n,，、;；+＋]+/)
    .map(s => s.trim())
    .filter(Boolean);

  return segments.map(seg => {
    const explicitMode = detectWeightMode(seg);
    const foodItem = matchFoodItem(seg);
    const { grams } = extractGramsAndUnit(seg, foodItem);

    // 清理展示名（去掉重量数字和单位，保留“楼下手擀面”等用户原话）
    let displayName = seg
      .replace(/(\d+(?:\.\d+)?)\s*(?:g|G|克|ml|ML|毫升|两|斤)/g, '')
      .replace(/(\d+(?:\.\d+)?|[半一两二三四五])\s*(小碗|半碗|碗|个|颗|只|片|张|根|段|块|盒|袋|把|勺|杯|朵|棵|份|卷)/g, '')
      .replace(/干重|熟重|生重/g, '')
      .trim();
    if (!displayName) displayName = foodItem ? foodItem.name : seg;

    if (foodItem) {
      return calcEntryFromFoodItem(foodItem, displayName, grams, explicitMode, seg);
    }

    // 未命中本地库：给出保守估算并标记 matched: false 提示可 AI 估算或手动改
    const fallbackKcal = Math.round(grams * 1.2);
    return {
      id: 'diet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: displayName,
      weightMode: explicitMode || 'cooked',
      weightModeLabel: explicitMode === 'dry' ? '干重' : explicitMode === 'raw' ? '生重' : '熟重',
      grams,
      kcal: fallbackKcal,
      protein: Number((grams * 0.06).toFixed(1)),
      carbs: Number((grams * 0.14).toFixed(1)),
      fat: Number((grams * 0.04).toFixed(1)),
      per100: { kcal: 120, protein: 6, carbs: 14, fat: 4 },
      matched: false,
      source: 'local',
      note: '本地库未精确收录（可点「AI估算」或点击条目微调）'
    };
  });
}

async function estimateFoodWithAi(rawText, aiConfig) {
  if (!aiConfig || !aiConfig.enabled || !aiConfig.apiKey || !aiConfig.baseUrl) {
    throw new Error('未检测到可用的 AI 配置（请在 FitPulse 设置并开启 AI，然后同步一次）');
  }
  const base = aiConfig.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;

  const prompt = `你是专业中国营养师。把用户输入的饮食文本解析成 JSON 数组，严格区分干重/生重/熟重（例如干面条约350kcal/100g，煮熟面条约115kcal/100g）。
只返回纯 JSON 数组，不要 Markdown 代码块，格式如下：
[{"name":"楼下手擀面","weightMode":"dry","grams":80,"kcal":282,"protein":9,"carbs":58,"fat":1,"note":"按干手擀面约352kcal/100g估算"}]
weightMode 只能是 "dry" | "raw" | "cooked" | "serving"。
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
        { role: 'system', content: '你只输出合法的 JSON 数组。' },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!res.ok) {
    throw new Error(`AI 接口请求失败 (${res.status})`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('AI 返回格式无法解析');
  const arr = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(arr) || !arr.length) throw new Error('AI 未识别出食物条目');

  return arr.map(item => {
    const grams = Math.max(1, Math.round(Number(item.grams) || 100));
    const kcal = Math.max(0, Math.round(Number(item.kcal) || 0));
    const protein = Number((Number(item.protein) || 0).toFixed(1));
    const carbs = Number((Number(item.carbs) || 0).toFixed(1));
    const fat = Number((Number(item.fat) || 0).toFixed(1));
    const wm = ['dry', 'raw', 'cooked', 'serving'].includes(item.weightMode) ? item.weightMode : 'cooked';
    return {
      id: 'diet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: String(item.name || '未知食物'),
      weightMode: wm,
      weightModeLabel: wm === 'dry' ? '干重' : wm === 'raw' ? '生重' : '熟重',
      grams,
      kcal,
      protein,
      carbs,
      fat,
      per100: {
        kcal: Math.round((kcal / grams) * 100),
        protein: Number(((protein / grams) * 100).toFixed(1)),
        carbs: Number(((carbs / grams) * 100).toFixed(1)),
        fat: Number(((fat / grams) * 100).toFixed(1))
      },
      matched: true,
      source: 'ai',
      note: item.note ? `AI估算 · ${item.note}` : 'AI 智能估算'
    };
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FOOD_NUTRITION_DB, parseFoodInput, estimateFoodWithAi };
}
