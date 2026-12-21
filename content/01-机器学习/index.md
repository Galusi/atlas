---
title: 01 机器学习全景树
description: 监督学习、无监督学习、调参可解释性与科学计算 ML 的结构化分层地图
tags:
  - 机器学习
  - MOC
---

## 学科结构树

```mermaid
flowchart LR
    Root["01 机器学习"]
    Root --> Sup["1. 监督学习"]
    Root --> Unsup["2. 无监督学习"]
    Root --> Eng["3. 优化与可解释性"]
    Root --> Sci["4. 科学计算 ML"]

    Sup --> Tree["树模型: XGBoost / LightGBM / CatBoost"]
    Sup --> Linear["线性模型: Ridge / Lasso / SVM"]
    Sup --> DL["深度学习: MLP / ResNet / Transformer"]

    Unsup --> Cluster["聚类: K-Means / HDBSCAN / GMM"]
    Unsup --> Dim["降维: PCA / t-SNE / UMAP"]
    Unsup --> Anom["表格异常: Isolation Forest / OCSVM"]

    Eng --> Tune["超参优化: 贝叶斯优化 Optuna / BoTorch"]
    Eng --> XAI["可解释性: SHAP / PDP / ICE"]
    Eng --> Val["评估防泄漏: GroupKFold / 阈值调优"]

    Sci --> PINN["物理信息网络: PhysicsNeMo / DeepXDE"]
    Sci --> Surr["代理模型: 高斯过程 GPR / FNO"]
```

## 快速选型定位表

| 你遇到的问题 | 对应分支 | 首选方法 / 工具 | 一句话作用 |
|---|---|---|---|
| 结构化表格参数预测性能 | 监督学习 / 树模型 | [[XGBoost与GBDT树模型\|XGBoost / LightGBM / CatBoost]] | 工业表格数据精度与稳定性最高的默认基线 |
| 给历史设计方案自动分群找规律 | 无监督学习 / 聚类降维 | [[聚类与降维分析\|K-Means / HDBSCAN + UMAP]] | 无需标签识别方案族谱与离群样本 |
| 搞清每个参数贡献多大、怎么自动寻优 | 优化与可解释性 | [[SHAP与贝叶斯优化\|SHAP + Optuna / BoTorch]] | 定量拆解单因子与交互贡献，少次实验找最优组合 |
| 样本少但有物理偏微分方程先验 | 科学计算 ML | [[PyBaMM与机理数据融合建模\|PhysicsNeMo / GPR 代理模型]] | 将物理机理约束融入神经网络，提升外推泛化 |

## 已沉淀核心卡片

- [[XGBoost与GBDT树模型]]
- [[聚类与降维分析]]
- [[SHAP与贝叶斯优化]]
