# ALUSI ATLAS · 交互式学科知识图谱

专为「新知识 30 秒定位坐标 + 系统性学科复盘」打造的纯静态交互知识图谱 Web App（**Porcelain Studio 浅色 / Midnight Obsidian 暗色**双主题），100% 由 `content/` 下的标准 Obsidian Markdown 与 `atlas-tree.yaml` 编译驱动，零后端、零外部 CDN 阻塞，公司电脑秒开。

## 核心特性
- **全景总览 Bento 矩阵**：4 大学科卡片 + 掌握进度条 + 6 条跨学科工程主干联动跳转
- **交互式 SVG 学科树**：平滑贝塞尔连线、拖拽平移/滚轮缩放、点击分支自由展开/折叠、选中节点高亮从根节点到当前节点的完整路径
- **右侧滑出知识抽屉**：坐标面包屑、核心作用、同类对比、关联跳转、本地复盘打卡（`未复盘 / 复盘中 / 已掌握`）、完整渲染 Obsidian 笔记正文与双链跳转
- **全局 `⌘K` / `/` 极速定位** + **可筛选知识总表**

## 本地构建与预览
```bash
cd /Users/alusi/.gemini/antigravity/scratch/knowledge-atlas
node scripts/build-atlas.mjs
python3 -m http.server 8080 -d dist
```
浏览器打开 `http://localhost:8080` 即可预览。

## 与 Obsidian 单向联动（只维护一份笔记）
将 `content/` 拷贝进你的 Obsidian `myobsidian/知识图谱/` 作为唯一编辑主源；以后在 Obsidian 里新增或修改任意 `.md` 卡片（带 `domain / branch / role / alternatives` Frontmatter），运行：
```bash
bash scripts/sync_from_obsidian.sh
node scripts/build-atlas.mjs
git add content && git commit -m "chore(atlas): sync notes" && git push
```
GitHub Actions 会自动编译 `dist/` 并更新 `https://galusi.github.io/atlas/`。
