---
title: 02 大数据分析与统计建模全景树
description: 数据清洗、单因子统计检验、多因子耦合 DOE 与制造质量统计 SPC 的结构化地图
tags:
  - 大数据分析
  - 统计建模
  - MOC
---

## 学科结构树

```mermaid
flowchart LR
    Root["02 大数据分析与统计建模"]
    Root --> ETL["1. 数据清洗与特征工程"]
    Root --> Uni["2. 探索与单因子分析"]
    Root --> Multi["3. 多因子耦合与 DOE"]
    Root --> SPC["4. 制造统计与可视化"]

    ETL --> Tools["工具: Pandas / Polars / DuckDB / SQL"]
    ETL --> Prep["清洗: 缺失值 / 异常值 / 交互特征"]

    Uni --> Corr["相关性: Pearson / Spearman / 互信息"]
    Uni --> Test["假设检验: t检验 / ANOVA / 非参数检验"]

    Multi --> DOE["试验设计: 正交 / LHS / 响应面 RSM"]
    Multi --> Sens["敏感性与耦合: Sobol / PLS / 交互回归"]

    SPC --> QC["质量统计: SPC 控制图 / CPK / 帕累托"]
    SPC --> Viz["可视化: Plotly / Seaborn / Matplotlib"]
```

## 快速选型定位表

| 你遇到的问题 | 对应分支 | 首选方法 / 工具 | 一句话作用 |
|---|---|---|---|
| 百万行级表格/CSV 快速清洗聚合 | 数据处理工具链 | [[现代Python数据分析栈\|Polars / DuckDB / Pandas]] | 本地毫秒级 SQL 与列式特征处理 |
| 判断单个设计参数是否显著影响性能 | 单因子关联分析 | [[单因子关联与统计检验\|Spearman / 互信息 / ANOVA]] | 区分真实相关性与随机噪声，筛选候选关键因子 |
| 分析多个参数交互作用与最优窗口 | 多因子耦合与 DOE | [[多因子耦合与试验设计DOE\|LHS / RSM / Sobol / PLS]] | 量化耦合效应，用更少实验覆盖高维参数空间 |

## 已沉淀核心卡片

- [[单因子关联与统计检验]]
- [[多因子耦合与试验设计DOE]]
- [[现代Python数据分析栈]]
