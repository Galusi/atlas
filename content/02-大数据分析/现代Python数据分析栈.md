---
title: 现代 Python 数据分析栈与制造统计 SPC
domain: 大数据分析
branch: 数据工程与统计/分析工具链
role: 高效完成百万级表格清洗聚合、SQL 即席分析及产线过程能力 SPC/CPK 监控
alternatives:
  - Pandas
  - Polars
  - DuckDB
  - Plotly
tags:
  - 大数据分析
  - Python
  - SPC
---

> **坐标定位**：[[02-大数据分析/index|02 大数据分析与统计建模]] → 数据处理工具链 & 制造统计  
> **核心作用**：把散落在 CSV / Parquet / 数据库里的海量实验与产线记录，快速洗成干净的特征宽表和质量统计看板。

## 1. 现代本地分析“三剑客”分工

| 工具 | 定位 | 什么时候优先选它 |
|---|---|---|
| **Pandas** | 经典生态胶水 | 小中型表格（几十万行以内），与 `scikit-learn` / `scipy` / `statsmodels` 无缝对接 |
| **Polars** | Rust 编写的多线程列式 DataFrame | 百万～千万行表格清洗与特征构造，Lazy 执行计划比 Pandas 快 5–20 倍且省内存 |
| **DuckDB** | 嵌入式分析型 SQL 引擎 | 直接对本地海量 `.parquet` / `.csv` 写 SQL 做关联聚合，无需搭数据库服务器 |

## 2. 制造质量统计核心概念（SPC）
- **控制图（$\bar{X}-R$ / $I-MR$）**：区分产线波动是“正常随机波动”还是“特殊原因漂移”（如设备磨损、来料突变）。
- **过程能力指数（$C_p / C_{pk}$）**：
  $$C_{pk} = \min\left(\frac{USL - \mu}{3\sigma},\ \frac{\mu - LSL}{3\sigma}\right)$$
  同时衡量波动宽度（$\sigma$）与中心偏移（$\mu$）；工业产线通常要求关键尺寸/涂布参数 $C_{pk} \ge 1.33$。
- **与视觉检测打通**：将 [[YOLO与分割量化管线|视觉缺陷面积统计]] 接入 SPC 趋势图，可提前捕捉涂布/辊压异常漂移。
