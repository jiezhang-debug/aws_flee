# AWS 云成本自动化分摊管理平台 — PRD 需求变更记录

> 文档版本：V1.1 (变更追溯版)  
> 基于 PRD：V1.0 正式发布版 (2026-05-23)  
> 变更日期：2026-05-25

---

## 变更 1：业务归属（部门）列 — 单元格合并 + 固定排序

### 原始需求 (PRD 3.1.1)
表格展示「账号 - 业务归属(部门) - 业务模块 - 标签 - M-1月费用 - M月费用 - 较上月增加」矩阵，每行独立渲染，未对部门列做合并或排序约束。

### 变更描述
1. **单元格合并**：同一部门下的所有业务行，部门列合并为一个单元格（HTML rowSpan），仅首行渲染部门名称 badge，其余行不再重复渲染。
2. **固定排序**：部门列按以下顺序排列，不再按数据出现顺序或模块字面排序：

> 共用 → SmartProduct → Community → AI → Phone → IT

3. 部门列合并且未展开时 `align-top`，展开后 `align-middle` 垂直居中（见变更 2）。

### 实现位置
- `src/components/DashboardClient.tsx`：定义 `DEPARTMENT_ORDER` 排序规则 + rowSpan 计算逻辑。
- `src/components/CostMatrixTable.tsx`：根据 `departmentRowSpan` 判断是否渲染 `<td>`，使用 HTML `rowSpan` 合并。

---

## 变更 2：业务模块（Module）列 — 动态对齐 + 单元格合并

### 原始需求 (PRD 3.1.1)
模块列为平铺渲染，每行独立显示模块名称。

### 变更描述
1. **单元格合并**：同一模块下的所有行（包括父行和可展开的 Public 子行），模块列使用 rowSpan 合并为一格。
2. **动态对齐规则**：
   - 折叠状态（未点击展开）：`align-top`，文字靠单元格顶部。
   - 展开状态（点击标签展开 Public 子行后）：`align-middle`，文字在合并单元格中垂直居中。
3. Public 子行在模块列显示为「└ Public 分摊」。

### 实现位置
- `src/components/CostMatrixTable.tsx`：根据 `hasExpandablePublic && isExpanded` 动态切换 `align-top` / `align-middle`，使用 `useMemo` 计算有效 visible rowSpan。

---

## 变更 3：账号列 — 全局合并居中

### 原始需求 (PRD 3.1.1)
账号列每行显示「主业务账号」。

### 变更描述
账号列跨**所有可见行**合并为一个单元格（rowSpan = 总可见行数），仅首行渲染「主业务账号」，文字 `text-center align-middle` 垂直水平居中。其余行不再渲染该列 `<td>`。

### 实现位置
- `src/components/DashboardClient.tsx`：计算 `accountRowSpan`，仅第 0 行设 rowSpan = 总行数。
- `src/components/CostMatrixTable.tsx`：`accountRowSpan > 0` 渲染 + `text-center align-middle`。

---

## 变更 4：标签信息（Tag）列 — 可点击展开 Public 明细

### 原始需求 (PRD 3.1.1)
标签列为纯文本展示。

### 变更描述
1. 若当前模块存在「Public」标签行（公摊费用），该模块的标签文字变为**可点击按钮**（ChevronRight/ChevronDown 图标 + 标签名）。
2. **折叠态**：仅显示标签名称（如 `▶ BI`），Public 子行隐藏。
3. **展开态**：显示 `▼ BI`，下方展开一行 Public 子行：
   - 模块列显示「└ Public 分摊」
   - 标签列显示「Public」
   - M-1/M/MoM 列显示对应公摊费用
4. 父子行费用独立：父行仅显示标签直标费用，Public 子行显示公摊费用，互不叠加。

### 实现位置
- `src/components/DashboardClient.tsx`：聚合逻辑中将 Public 行识别为 `isSubRow: true`，挂载到同模块非 Public 行下作为 `parentKey` 关联。
- `src/components/CostMatrixTable.tsx`：`expandedKeys` state 控制展开/折叠，`hidden` class 控制子行显隐。

---

## 变更 5：行宽缩小

### 原始需求
表格单元格默认使用 `px-6 py-4` 的内边距。

### 变更描述
所有单元格（`<th>` / `<td>`）内边距缩小为 `px-4 py-2.5`，提高信息密度，减少纵向滚动距离。表头同步缩小。

### 影响范围
- `src/components/CostMatrixTable.tsx`：所有 `<th>` 和 `<td>` 的 className。

---

## 变更 6：行合并 rowSpan 动态重算

### 原始需求
rowSpan 在 Daten 聚合阶段静态计算，不感知运行时展开/折叠。

### 变更描述
合并单元格的 rowSpan 改为**运行时动态计算**：
- 使用 `useMemo` 依赖 `expandedKeys` state，每次展开/折叠时重新统计每个部门、每个模块的可见行数。
- 折叠的子行不计入可见行数，rowSpan 随之缩减，保证表结构始终正确。

### 实现位置
- `src/components/CostMatrixTable.tsx`：`effectiveSpans` useMemo，遍历 data 数组过滤隐藏子行后计算 moduleVisibleAfter / deptVisibleAfter。

---

## 变更 7：公共分摊（Public）行归类规则

### 原始需求
Public 分摊行作为独立行展示，与其他标签行平级排列。

### 变更描述
Public 分摊行不再独立展示，改为**挂载到同模块非 Public 行下方作为子行**：
- 仅有 Public 行的模块（如 Phone/Public分摊）保持独立行不变。
- 同模块同时存在普通标签和 Public 标签时，Public 行折叠为子行。

### 实现位置
- `src/components/DashboardClient.tsx`：`matrixData` useMemo 中的 `moduleMap.forEach` 逻辑：`publicEntries` 匹配到 `normalEntries` 后 shift，剩余的独立处理。

---

## 影响评估

| 模块 | 影响范围 | 风险 |
|------|---------|------|
| 前端矩阵表格 | CostMatrixTable、DashboardClient 重构 | 低 — 编译通过，逻辑自洽 |
| Excel 导出 | ExportExcelButton 导出数据源改为 flatExportData | 低 — 导出始终为展开全量 |
| 后端 / API | 无影响 | — |

---

*本变更记录由 Cline AI 编程助手基于实际代码改动自动生成并归档。*