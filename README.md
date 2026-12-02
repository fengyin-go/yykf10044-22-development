# 苗木标记本

育苗技术员在田间离线标记苗木生长、虫害观测和土壤样本，回到网络后核对本机留存记录。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 样地登记 | `plot` | 样地 | 样地编号、地理位置、面积亩数 |
| 苗木标记 | `seedling` | 苗木 | 苗木编号、树种名称、种植日期 |
| 生长记录 | `growth` | 生长记录 | 记录日期、株高变化、胸径变化 |
| 虫害观测 | `pest` | 虫害观测 | 观测日期、虫害种类、危害等级 |
| 土壤样本 | `soil` | 土壤样本 | 采样日期、采样深度、酸碱度pH |
| 现场拍照 | `photo` | 现场拍照 | 拍摄日期、拍摄对象、照片描述 |
| 浇水日志 | `water` | 浇水日志 | 浇水日期、浇水量升、浇水方式 |
| 施肥记录 | `fertilizer` | 施肥记录 | 施肥日期、肥料种类、施用量克 |
| 移栽记录 | `transplant` | 移栽记录 | 移栽日期、移出样地、移入样地 |
| 死亡报告 | `death` | 死亡报告 | 死亡日期、死亡原因、处置方式 |
| 树种目录 | `species` | 树种 | 树种名称、科属分类、适宜土壤 |
| 供苗记录 | `supplier` | 供苗记录 | 供应商名称、供苗批次、供苗数量 |
| 苗圃分区 | `zone` | 苗圃分区 | 分区编号、分区面积、灌溉方式 |
| 气候记录 | `climate` | 气候记录 | 记录日期、最高温度、最低温度 |
| 修剪记录 | `pruning` | 修剪记录 | 修剪日期、修剪类型、修剪强度 |
| 支撑桩 | `stake` | 支撑桩 | 桩体编号、安装日期、桩体材质 |
| 覆根记录 | `mulch` | 覆根记录 | 覆根日期、覆盖材料、覆盖厚度 |
| 根系检查 | `root` | 根系检查 | 检查日期、根系深度、须根密度 |
| 冠幅测量 | `canopy` | 冠幅测量 | 测量日期、东西冠幅、南北冠幅 |
| 采种记录 | `seed` | 采种记录 | 采集日期、母树编号、种子数量 |

## 分次施肥续作（N4 演练场景）

施肥记录在通用工作台之外，新增了一套「本轮分次施肥凭条」续作流程，覆盖任务描述的完整交班对账场景：

- 施肥手机续作页：`/fertilizer/continue`（侧边栏「施肥续作·手机」，施肥记录页顶部也有
  「📱 手机续作入口」并内嵌完整工作台）。支持退出/锁屏后一键恢复，状态全部持久化。
- 浇水员另一部手机（离线端）：`/waterer/device`（侧边栏「浇水员手机」）。第一笔实际 2 升
  用水回执初始只保存在该设备的独立本地队列里。
- 领域逻辑集中在 `frontend/src/domain/fertilizer-round.ts`（纯函数、可离线单测），
  持久化在 `frontend/src/data/round-store.ts`，响应式服务在 `frontend/src/api/round-service.ts`，
  界面在 `frontend/src/components/FertilizerRoundPanel.vue` 与 `frontend/src/views/WatererDeviceView.vue`。

内置确定性场景（首次打开自动播种，面板上「重置 N4 演练场景」可还原）：

| 对象 | 初始事实 |
| --- | --- |
| N4 计划 | 总量 40 克，拆第一份 15 克（前班已施并锁定保存）、第二份 25 克（接班人待申请） |
| 原桶 B-OLD | 期初 6 升，第一份现场实领 2 升（`CLM-N4-S1-01`），账面可用 4 升；回执未核销前对第二份冻结 |
| 新补桶 B-NEW | 刚补入 3 升，供第二份合法接续领水 |
| 浇水员手机 | 回执 `RC-N4-S1-01`：凭 PZ-N4-01 实际出水 2 升，状态「离线待传」 |

硬约束（由领域层强制，界面与服务双层生效）：

1. 第一份 15 克已保存并锁定，退出、锁屏、刷新或重复提交都不会再施；第二份累计后全轮不得超过 40 克。
2. 领水即生成「实领记录」并扣减桶台账（只追加 `补入/领出/期初结存` 事件，余额由事件求和）；
   若前班凭条已交出但回执未查清，旧桶余额冻结，服务端拒绝把旧桶再发给下一份（下拉项禁用 + 错误回执）。
3. 上传离线回执时按回执号幂等合并，与对应实领记录分别核销，并把实际出水写入共享「浇水日志」
   （带 `施肥凭条=PZ-N4-01`）；重送/再次同步不重复入账、不重复核销、不回补任何桶余额。
4. 第二份从新补桶的领水与桶余额不受第一笔迟到补传影响；刷新后第一份的肥（15 克）与水（实领 2 升 + 核销回执）仍保留。

轮次台账键为 `nursery-marker:fertilizer-round:v1`，浇水员设备队列键为
`nursery-marker:waterer-device:v1`；镜像到通用模块表的记录用 `_roundLink` 幂等标识
（`round-fert-N4-S1/2`、`round-water-<回执号>`）。

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `nursery-marker:entries` 这一项，或调用 `resetModule(模块)`；
  N4 续作场景用续作面板上的「重置 N4 演练场景」（同时重置两个轮次键并清理轮次镜像行）。
- 仓库外的 `verify/` 目录（不参与前端构建）放了领域断言脚本与 Playwright 端到端演练脚本，
  可重复核对上述不变量。
