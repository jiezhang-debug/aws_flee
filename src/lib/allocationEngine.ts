export interface RawCostRecord {
  service: string;
  tag_Product: string;
  cost: number;
}

export interface AllocatedRecord {
  department: string;
  module: string;
  tag: string;
  service: string;
  allocatedCost: number;
}

// 4.1 基础标签映射机制
const TAG_ROUTING: Record<string, { department: string; module: string }> = {
  // 共用
  DataCollection: { department: '共用', module: 'DataCollection' },
  BI: { department: '共用', module: 'BI' },
  NAC: { department: '共用', module: 'NAC' },
  NewsReporter: { department: '共用', module: 'NewsReporter' },
  Nacos: { department: '共用', module: 'Nacos' },
  Feedback: { department: '共用', module: 'Feedback' },
  
  // SmartProduct
  'nothing x': { department: 'SmartProduct', module: 'nothing x' },
  xservice: { department: 'SmartProduct', module: 'xservice' },
  NothingOTA: { department: 'SmartProduct', module: 'NothingOTA' },
  TTS: { department: 'SmartProduct', module: 'TTS' },
  Mimi: { department: 'SmartProduct', module: 'Mimi' },
  LinkJumping: { department: 'SmartProduct', module: 'LinkJumping' },
  
  // Community
  'Nothing Community': { department: 'Community', module: 'Nothing Community' },
  
  // AI
  'essential-space': { department: 'AI', module: 'essential-space' },
  
  // Phone
  Watch1: { department: 'Phone', module: 'Watch1' },
  NothingWeatherServer: { department: 'Phone', module: 'NothingWeatherServer' },
  Wallpaper: { department: 'Phone', module: 'Wallpaper' },
  BetaOTA: { department: 'Phone', module: 'BetaOTA' },
  SharedWidget: { department: 'Phone', module: 'SharedWidget' },
  CommunityWidget: { department: 'Phone', module: 'CommunityWidget' },
  PushService: { department: 'Phone', module: 'PushService' },
  APPClassification: { department: 'Phone', module: 'APPClassification' },
  ShortLink: { department: 'Phone', module: 'ShortLink' },
  'Nothing-Preorder': { department: 'Phone', module: 'Nothing-Preorder' },
  Questionnaire: { department: 'Phone', module: 'Questionnaire' },
  BlindTest: { department: 'Phone', module: 'BlindTest' },
  IMEI: { department: 'Phone', module: 'IMEI' },
  GenWidgets: { department: 'Phone', module: 'GenWidgets' },
};

/**
 * AWS成本分摊引擎核心逻辑
 * 将原始账单记录转化为经过复杂业务规则分摊后的明细记录
 */
export function runAllocationEngine(rawRecords: RawCostRecord[]): AllocatedRecord[] {
  const result: AllocatedRecord[] = [];
  
  // 用于暂存规则2（EC2相关）的总费用
  let rule2TotalCost = 0;
  // 用于暂存规则3（RDS）的总费用
  let rule3TotalCost = 0;

  for (const record of rawRecords) {
    const { service, tag_Product, cost } = record;

    // 特殊情况处理 (Rule 4.3): 历史退款、抵扣券、税费无条件进入 IT 部门大账
    if (service.includes('Refund') || service.includes('Credit') || service.includes('Tax') || cost < 0) {
      result.push({
        department: 'IT',
        module: '财务调整/杂项',
        tag: tag_Product || 'N/A',
        service,
        allocatedCost: cost,
      });
      continue;
    }

    // 处理 Public 分摊矩阵 (Rule 4.2)
    // 假设这些服务没有有效 Product 标签或者命中硬编码规则
    if (service.includes('MongoDB Atlas')) { // ID 1
      if (cost <= 2500) {
        result.push({ department: 'SmartProduct', module: 'nothing x', tag: 'Public', service, allocatedCost: cost / 2 });
        result.push({ department: 'Phone', module: 'SharedWidget', tag: 'Public', service, allocatedCost: cost / 2 });
      } else {
        result.push({ department: 'SmartProduct', module: 'nothing x', tag: 'Public', service, allocatedCost: 1250 });
        result.push({ department: 'Phone', module: 'SharedWidget', tag: 'Public', service, allocatedCost: 1250 });
        result.push({ department: 'SmartProduct', module: 'nothing x', tag: 'Public', service, allocatedCost: cost - 2500 });
      }
      continue;
    }

    if (
      service === 'Savings Plans for Compute usage' ||
      service === 'EC2-其他' ||
      service === 'EC2-实例' ||
      service.includes('EC2') // 泛指EC2
    ) { // ID 2
      rule2TotalCost += cost;
      continue; // 稍后统一汇总计算
    }

    if (service.includes('Relational Database Service') || service === 'RDS') { // ID 3
      rule3TotalCost += cost;
      continue; // 稍后统一汇总计算
    }

    if (service.includes('Elastic Load Balancing') || service === 'ELB') { // ID 4
      result.push({ department: 'SmartProduct', module: 'nothing x', tag: 'Public', service, allocatedCost: cost });
      continue;
    }

    if (service.includes('Elastic Container Service for Kubernetes') || service === 'EKS') { // ID 5
      const splitCost = cost / 4;
      result.push({ department: 'SmartProduct', module: 'nothing x', tag: 'Public', service, allocatedCost: splitCost });
      result.push({ department: 'Phone', module: 'SharedWidget', tag: 'Public', service, allocatedCost: splitCost });
      result.push({ department: 'Phone', module: 'GenWidgets', tag: 'Public', service, allocatedCost: splitCost });
      result.push({ department: 'AI', module: 'essential-space', tag: 'Public', service, allocatedCost: splitCost });
      continue;
    }

    if (service.includes('Athena') || service.includes('Glue')) { // ID 6
      result.push({ department: '共用', module: 'BI', tag: 'Public', service, allocatedCost: cost });
      continue;
    }

    if (service.includes('Elastic File System') || service === 'EFS') { // ID 7
      result.push({ department: '共用', module: 'Nacos', tag: 'Public', service, allocatedCost: cost });
      continue;
    }

    if (service.includes('API Gateway') || service.includes('Redshift')) { // ID 8
      result.push({ department: '共用', module: 'DataCollection', tag: 'Public', service, allocatedCost: cost });
      continue;
    }

    // 常规标签路由机制 (Rule 4.1)
    if (tag_Product && TAG_ROUTING[tag_Product]) {
      const { department, module } = TAG_ROUTING[tag_Product];
      result.push({ department, module, tag: tag_Product, service, allocatedCost: cost });
      continue;
    }

    // 兜底规则 (ID 9) - 无法识别的非标签费用，全部进入 IT 部门大账
    result.push({
      department: 'IT',
      module: '公共杂项 (未分配)',
      tag: tag_Product || 'Public',
      service,
      allocatedCost: cost,
    });
  }

  // 结算 Rule 2: Phone : Smart : IT : Community = 10 : 6 : 1 : 1 (Total 18)
  if (rule2TotalCost > 0) {
    const unit = rule2TotalCost / 18;
    result.push({ department: 'Phone', module: 'Public分摊', tag: 'Public', service: 'EC2/SavingsPlans', allocatedCost: unit * 10 });
    result.push({ department: 'SmartProduct', module: 'Public分摊', tag: 'Public', service: 'EC2/SavingsPlans', allocatedCost: unit * 6 });
    result.push({ department: 'IT', module: 'Public分摊', tag: 'Public', service: 'EC2/SavingsPlans', allocatedCost: unit * 1 });
    result.push({ department: 'Community', module: 'Public分摊', tag: 'Public', service: 'EC2/SavingsPlans', allocatedCost: unit * 1 });
  }

  // 结算 Rule 3: Phone : Smart = 3 : 7 (Total 10)
  if (rule3TotalCost > 0) {
    const unit = rule3TotalCost / 10;
    result.push({ department: 'Phone', module: 'Public分摊', tag: 'Public', service: 'RDS', allocatedCost: unit * 3 });
    result.push({ department: 'SmartProduct', module: 'Public分摊', tag: 'Public', service: 'RDS', allocatedCost: unit * 7 });
  }

  // 精度控制 (保留4位小数，前端渲染时保留2位)
  return result.map(record => ({
    ...record,
    allocatedCost: Math.round(record.allocatedCost * 10000) / 10000
  }));
}
