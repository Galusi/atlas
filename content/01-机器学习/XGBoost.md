---
title: XGBoost
domain: 机器学习
branch: 监督学习/树模型与集成学习/GBDT 梯度提升
role: 二阶泰勒展开 + L1/L2 正则的稳健 GBDT 标杆，支持单调约束与 TreeSHAP
alternatives:
  - LightGBM
  - CatBoost
  - Random Forest 随机森林
tags:
  - 机器学习
  - 监督学习
  - 树模型
  - GBDT
  - XGBoost
---

> **坐标定位**：[[01-机器学习/index|01 机器学习]] › 监督学习 › 树模型与集成学习 › [[XGBoost与GBDT树模型|GBDT 梯度提升]] › **XGBoost**  
> **核心作用**：工业中小到中等规模结构化表格数据（数百至数十万行、几十至数百维特征）的性能预测默认主力引擎。

## 1. 核心机理与差异化优势
XGBoost（eXtreme Gradient Boosting）在标准 GBDT 拟合负梯度的基础上做了三项关键工程与数学强化：

- **二阶泰勒展开**：目标函数同时利用一阶梯度 $g_i$ 与二阶海森矩阵 $h_i$ 精确逼近任意二阶可微损失，并推导出叶节点最优权重的解析解：
$$w_j^* = -\frac{\sum_{i \in I_j} g_i}{\sum_{i \in I_j} h_i + \lambda}$$
- **显式结构正则项**：在损失函数中直接惩罚叶节点数 $T$（$\gamma T$）与叶权重 $L_2$ 范数（$\frac{1}{2}\lambda \sum w_j^2$），天然抑制深树过拟合。
- **默认缺失值方向学习**：分裂时自动学习缺失值归入左/右哪个分支增益最大，无需强行均值插补破坏物理缺失语义。

## 2. 关键超参数调优优先级

| 优先级 | 参数 | 典型搜索区间 | 工程作用 |
| :--- | :--- | :--- | :--- |
| **P0** | `max_depth` / `min_child_weight` | `3–7` / `1–10` | 控制树复杂度与叶节点最小二阶权重和，小样本优先压低防过拟合 |
| **P0** | `learning_rate` + `n_estimators` | `0.02–0.1` + 早停 | 小步长配合 `early_stopping_rounds=50` 稳步收敛 |
| **P1** | `subsample` / `colsample_bytree` | `0.6–0.9` | 行列采样引入随机性，显著缓解强共线特征主导分裂 |
| **P1** | `reg_alpha` / `reg_lambda` | `0–10` / `1–20` | $L_1/L_2$ 正则项，高噪声工程数据建议加大 `reg_lambda` |
| **P2** | `monotone_constraints` | `(+1, -1, 0)` | 注入已知物理单调先验，大幅提升边界外推可信度 |

## 3. 最小工程代码骨架（防泄漏 + 物理约束）

```python
import xgboost as xgb
from sklearn.model_selection import GroupKFold

model = xgb.XGBRegressor(
    n_estimators=1500,
    learning_rate=0.03,
    max_depth=4,
    min_child_weight=5,
    subsample=0.8,
    colsample_bytree=0.8,
    reg_lambda=5.0,
    tree_method="hist",
    early_stopping_rounds=50,
    random_state=42,
)
# 按配方/批次 groups 切分，避免同批电芯同时出现在训练与验证集
gkf = GroupKFold(n_splits=5)
```

## 4. 工程避坑与上下游衔接
- **绝对禁区**：不要对包含同批次/同配方的样本做随机 `KFold`；也不要在无物理单调约束的情况下指望树模型对训练集范围之外的参数做可靠线性外推（树叶输出恒为常数）。
- **与兄弟框架选型**：超十万行追求极速切换 `LightGBM`；大量高基数离散文本/类别列切换 `CatBoost`（详见父节点综述 [[XGBoost与GBDT树模型|GBDT 梯度提升]]）。
- **下游必接**：训练后直接接 [[SHAP与贝叶斯优化|TreeSHAP]] 拆解主效应与特征交互值，或用 [[SHAP与贝叶斯优化|Optuna]] 自动寻参。
