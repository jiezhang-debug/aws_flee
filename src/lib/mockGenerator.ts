import { RawCostRecord } from './allocationEngine';

/**
 * AWS 账单 Mock 数据生成器
 * 用于在没有真实 AWS 凭证时，生成包含 PRD 涉及的各种特殊服务及 Product 标签的账单记录
 */
export function generateMockAWSData(month: string, isCurrentMonth = false): RawCostRecord[] {
  // 基础随机种子或者固定偏移量，确保每个月的数据有差异
  const baseMultiplier = isCurrentMonth ? 1.05 : 1.0; // 模拟本月成本上涨5%

  const records: RawCostRecord[] = [];

  // --- Rule 4.1 基础标签数据 ---
  const normalServices = ['AmazonEC2', 'AmazonS3', 'AWSLambda', 'AmazonCloudFront'];
  const productTags = [
    'DataCollection', 'BI', 'NAC', 'nothing x', 'xservice', 
    'essential-space', 'Watch1', 'SharedWidget', 'GenWidgets'
  ];

  for (const tag of productTags) {
    for (const srv of normalServices) {
      records.push({
        service: srv,
        tag_Product: tag,
        cost: (Math.random() * 1000 + 500) * baseMultiplier
      });
    }
  }

  // --- Rule 4.2 核心分摊矩阵特殊服务数据 ---
  // ID 1: MongoDB Atlas
  records.push({
    service: '[ MP Private Offer] - MongoDB Atlas on AWS - Contract with Usage (V6)',
    tag_Product: '',
    cost: 3000 * baseMultiplier // 大于 $2500，测试拆分逻辑
  });

  // ID 2: EC2 及 Savings Plans
  records.push({ service: 'Savings Plans for Compute usage', tag_Product: '', cost: 5000 * baseMultiplier });
  records.push({ service: 'EC2-其他', tag_Product: '', cost: 1200 * baseMultiplier });
  records.push({ service: 'EC2-实例', tag_Product: '', cost: 10000 * baseMultiplier });

  // ID 3: RDS
  records.push({ service: 'Relational Database Service (RDS)', tag_Product: '', cost: 2000 * baseMultiplier });

  // ID 4: ELB
  records.push({ service: 'Elastic Load Balancing (ELB)', tag_Product: '', cost: 800 * baseMultiplier });

  // ID 5: EKS
  records.push({ service: 'Elastic Container Service for Kubernetes (EKS)', tag_Product: '', cost: 4000 * baseMultiplier });

  // ID 6: Athena & Glue
  records.push({ service: 'Amazon Athena', tag_Product: '', cost: 450 * baseMultiplier });
  records.push({ service: 'AWS Glue', tag_Product: '', cost: 550 * baseMultiplier });

  // ID 7: EFS
  records.push({ service: 'Elastic File System (EFS)', tag_Product: '', cost: 600 * baseMultiplier });

  // ID 8: API Gateway & Redshift
  records.push({ service: 'Amazon API Gateway', tag_Product: '', cost: 300 * baseMultiplier });
  records.push({ service: 'Amazon Redshift', tag_Product: '', cost: 700 * baseMultiplier });

  // --- Rule 4.3 边缘场景 (退款、抵扣、税费) ---
  records.push({ service: 'AWS 官方历史服务退款 (Refund)', tag_Product: '', cost: -200 });
  records.push({ service: '官方赠送/授信的抵扣券 (Credits)', tag_Product: '', cost: -500 });
  records.push({ service: 'AWS 账单整体产生的相关税费 (Tax)', tag_Product: '', cost: 150 * baseMultiplier });

  // --- 新增未识别标签 (容错机制 ID 9) ---
  records.push({ service: 'Amazon DynamoDB', tag_Product: 'UnknownNewTagX', cost: 1500 * baseMultiplier });

  return records;
}
