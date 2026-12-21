---
title: SHAP 与贝叶斯优化
domain: 机器学习
branch: 优化与可解释性/XAI与超参寻优
role: 定量拆解模型单因子/多因子交互贡献，并在高昂实验成本下用极少轮次搜索最优参数组合
alternatives:
  - Optuna
  - BoTorch
  - Permutation Importance
  - PDP / ICE
tags:
  - 机器学习
  - 可解释性
  - 贝叶斯优化
---

> **坐标定位**：[[01-机器学习/index|01 机器学习]] → 优化与可解释性 → XAI & 寻优  
> **核心作用**：把“黑盒预测模型”变成可指导研发决策的**定量归因工具（SHAP）**与**自动寻参引擎（贝叶斯优化）**。

## 1. SHAP（可解释性分析）
基于博弈论 Shapley 值，将每次预测值精确分解为基准值与各特征贡献之和：
$$\hat{f}(x) = \phi_0 + \sum_{i=1}^{M} \phi_i$$

- **全局视角（Beeswarm / Summary Plot）**：一眼看清哪些参数影响最大，以及参数偏高/偏低时是正向还是负向拉动性能。
- **单因子依赖图（Dependence Plot）**：自动着色的双变量散点图，能直接揪出**两因子耦合拐点**（例如压实密度在不同面密度区间对倍率的截然不同影响）。
- **多因子交互值（TreeSHAP Interaction Values）**：直接输出 $M \times M$ 交互矩阵，配合 [[XGBoost与GBDT树模型|XGBoost]] 定量识别强耦合参数对。

## 2. 贝叶斯优化（Bayesian Optimization）
当目标函数评估很贵（例如电路仿真、[[PyBaMM与机理数据融合建模|电化学 P2D 仿真]]、或真实打样实验）时，网格搜索成本过高。贝叶斯优化通过两步循环高效寻优：
1. **代理模型（Surrogate）**：用高斯过程（GP）或 TPE 拟合“参数 → 性能均值 + 不确定性方差”；
2. **采集函数（Acquisition，如 EI / UCB / EHVI）**：在“当前已知最优附近深挖（Exploitation）”与“未知高方差区域探索（Exploration）”之间自动权衡，推荐下一组最值得测的参数。

## 3. 常用开源工具
- **Optuna**：Python 调参首选，支持 TPE、多目标帕累托优化（例如同时最大化能量密度与循环寿命）、早停剪枝（Pruning）。
- **BoTorch / Ax**：基于 PyTorch 的工业级高斯过程贝叶斯优化框架，擅长**小样本高维连续物理参数寻优**与**带约束多目标优化**。
