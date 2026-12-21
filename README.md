# Alusi 知识图谱（Knowledge Atlas）

基于 **Quartz v5** 搭建的纯公开通用学科知识图谱（支持左侧目录树、面包屑、双链与关系图谱、KaTeX 公式、Mermaid 全景树、Obsidian `.canvas` 交互白板与 `.base` 结构化总表），目标部署地址：`https://galusi.github.io/atlas/`（独立仓库 `Galusi/atlas` 的 GitHub Project Pages，与 `Galusi.github.io` 主页完全隔离互不覆盖）。

## 首批四大学科
- `01-机器学习`：监督/无监督建模、SHAP 与贝叶斯优化、科学计算 ML
- `02-大数据分析`：现代 Python 分析栈、单因子统计检验、多因子耦合与 DOE、SPC
- `03-工业视觉与缺陷检测`：无监督异常检测（Anomalib）、有监督分割量化（YOLO/SAHI/Supervision）、过杀漏检与边缘部署
- `04-动力电池与锂电工程`：电芯设计参数与极片工艺、电化学表征（dQ/dV、EIS）、PyBaMM 机理与数据融合

## 本地预览与构建
```bash
npm ci
npx quartz plugin install
npx quartz build --serve
```

## 与 Obsidian 单向联动（避免维护两份，且零 iCloud `.git` 冲突）
1. 在你的 Obsidian 库（`myobsidian`）中新建单独的公开子目录 `知识图谱/`，将本仓库 `content/` 拷贝进去作为**唯一编辑主源**：
   ```bash
   mkdir -p "/Users/alusi/Library/Mobile Documents/iCloud~md~obsidian/Documents/myobsidian/知识图谱"
   rsync -av ./content/ "/Users/alusi/Library/Mobile Documents/iCloud~md~obsidian/Documents/myobsidian/知识图谱/"
   ```
2. 以后只在 Obsidian 的 `知识图谱/` 里写作/查看/让 AI 挂树；需要同步到网页时执行：
   ```bash
   bash scripts/sync_from_obsidian.sh
   git add content && git commit -m "chore(atlas): sync notes" && git push
   ```
3. `sync_from_obsidian.sh` 内置安全护栏：若误指到含 `关于我.md` 或 `.obsidian` 的库根目录会直接拒绝执行，防止私密或工作笔记外泄。
