const STORAGE_THEME = "alusi_atlas_theme_v1"
const STORAGE_MASTERY = "alusi_atlas_mastery_v1"

const state = {
  data: null,
  nodesById: new Map(),
  parentById: new Map(),
  activeDomainId: "overview", // "overview" or domain.id
  activeView: "tree", // "tree" | "table"
  selectedNodeId: null,
  collapsed: new Set(),
  initializedDomains: new Set(),
  activeDepthLevel: 2,
  mastery: loadMastery(),
  tableFilterDomain: "all",
  tableFilterStatus: "all",
  tableFilterScope: "leaf",
  tableQuery: "",
  transform: { x: 40, y: 40, k: 1 },
  layoutPositions: new Map(),
  searchActiveIndex: 0,
  searchMatches: [],
}

function loadMastery() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_MASTERY) || "{}")
  } catch {
    return {}
  }
}

function saveMastery() {
  try {
    localStorage.setItem(STORAGE_MASTERY, JSON.stringify(state.mastery))
  } catch {}
}

function getMastery(nodeId) {
  return state.mastery[nodeId] || "none"
}

function setMastery(nodeId, status) {
  if (status === "none") delete state.mastery[nodeId]
  else state.mastery[nodeId] = status
  saveMastery()
  renderCurrentView()
  if (state.selectedNodeId === nodeId) renderDrawerContent(nodeId)
}

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME)
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
  const theme = saved || (prefersDark ? "ink" : "paper")
  applyTheme(theme)
}

function applyTheme(theme) {
  if (theme === "ink") document.documentElement.setAttribute("data-theme", "ink")
  else document.documentElement.removeAttribute("data-theme")
  localStorage.setItem(STORAGE_THEME, theme)
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function clipText(str, maxChars) {
  const s = String(str || "")
  if (s.length <= maxChars) return s
  return s.slice(0, maxChars - 1) + "…"
}

function indexData(data) {
  state.data = data
  state.nodesById.clear()
  state.parentById.clear()

  for (const domain of data.domains) {
    const rootNode = {
      id: `domain-${domain.id}`,
      name: domain.name,
      en: domain.en,
      code: domain.code,
      role: domain.summary,
      domainId: domain.id,
      domainName: domain.name,
      domainColor: domain.color,
      breadcrumb: [domain.name],
      isRoot: true,
      hasNote: false,
      children: domain.children || [],
      alternatives: [],
      tags: [domain.name],
      outgoingLinks: [],
      html: "",
    }
    state.nodesById.set(rootNode.id, rootNode)

    const walk = (node, parentId) => {
      state.nodesById.set(node.id, node)
      state.parentById.set(node.id, parentId)
      for (const c of node.children || []) {
        walk(c, node.id)
      }
    }
    for (const branch of domain.children || []) {
      walk(branch, rootNode.id)
    }
  }
}

function getSubtreeLeaves(node) {
  const out = []
  const walk = (n) => {
    if (!n.children || n.children.length === 0) out.push(n)
    else n.children.forEach(walk)
  }
  walk(node)
  return out
}

function getDomainLeaves(domain) {
  const out = []
  const walk = (n) => {
    if (!n.children || n.children.length === 0) out.push(n)
    else n.children.forEach(walk)
  }
  ;(domain.children || []).forEach(walk)
  return out
}

function getDomainAllNodes(domain) {
  const out = []
  const walk = (n) => {
    out.push(n)
    ;(n.children || []).forEach(walk)
  }
  ;(domain.children || []).forEach(walk)
  return out
}

function applyDepthFold(domain, maxVisibleDepth) {
  const walk = (n, depth) => {
    const hasKids = Boolean(n.children && n.children.length > 0)
    if (hasKids) {
      if (depth >= maxVisibleDepth) state.collapsed.add(n.id)
      else state.collapsed.delete(n.id)
      n.children.forEach((c) => walk(c, depth + 1))
    }
  }
  ;(domain.children || []).forEach((b) => walk(b, 1))
  state.activeDepthLevel = maxVisibleDepth
  syncDepthButtons()
}

function ensureDomainInitialized(domain) {
  if (!domain || state.initializedDomains.has(domain.id)) return
  state.initializedDomains.add(domain.id)
  applyDepthFold(domain, 2)
}

function syncDepthButtons() {
  document.querySelectorAll(".hud-depth").forEach((btn) => {
    const d = Number(btn.dataset.expandDepth)
    btn.classList.toggle("active", state.activeDepthLevel === d)
  })
}

function getAncestorSet(nodeId) {
  const set = new Set()
  let cur = nodeId
  while (cur) {
    set.add(cur)
    cur = state.parentById.get(cur)
  }
  return set
}

/* ==========================================================================
   Navigation Tabs
   ========================================================================== */
function renderTabs() {
  const nav = document.getElementById("domainTabs")
  const items = [
    { id: "overview", label: "全景总览", color: null },
    ...state.data.domains.map((d) => ({ id: d.id, label: `${d.code} ${d.name.replace("与统计建模", "").replace("与缺陷检测", "").replace("与锂电工程", "")}`, color: d.color })),
  ]
  nav.innerHTML = items
    .map(
      (it) => `
      <button type="button" class="domain-tab ${state.activeDomainId === it.id && state.activeView === "tree" ? "active" : ""}" data-domain="${esc(it.id)}">
        ${it.color ? `<span class="tab-dot" style="background:${it.color}"></span>` : ""}
        <span>${esc(it.label)}</span>
      </button>`
    )
    .join("")

  nav.querySelectorAll(".domain-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeView = "tree"
      state.activeDomainId = btn.dataset.domain
      state.selectedNodeId = null
      closeDrawer()
      syncViewButtons()
      renderTabs()
      renderCurrentView()
    })
  })
}

function syncViewButtons() {
  document.getElementById("btnViewTree").classList.toggle("active", state.activeView === "tree")
  document.getElementById("btnViewTable").classList.toggle("active", state.activeView === "table")
}

/* ==========================================================================
   Overview Bento View
   ========================================================================== */
function renderOverview() {
  const el = document.getElementById("overviewView")
  const allLeaves = state.data.domains.flatMap(getDomainLeaves)
  const doneCount = allLeaves.filter((n) => getMastery(n.id) === "done").length
  const reviewCount = allLeaves.filter((n) => getMastery(n.id) === "review").length
  const pct = allLeaves.length ? Math.round((doneCount / allLeaves.length) * 100) : 0

  const domainCards = state.data.domains
    .map((d) => {
      const leaves = getDomainLeaves(d)
      const allNodes = getDomainAllNodes(d)
      const done = leaves.filter((n) => getMastery(n.id) === "done").length
      const dPct = leaves.length ? Math.round((done / leaves.length) * 100) : 0
      const notesCount = allNodes.filter((n) => n.hasNote).length
      const branchesHtml = (d.children || [])
        .map(
          (b) => `<button type="button" class="branch-chip" data-jump-branch="${esc(b.id)}">${esc(b.name)}</button>`
        )
        .join("")

      return `
        <article class="domain-card">
          <div class="domain-card-top">
            <span class="domain-badge" style="color:${d.color};background:${d.color}16">
              <span class="tab-dot" style="background:${d.color}"></span>
              ${esc(d.code)} · ${esc(d.en)}
            </span>
            <button type="button" class="domain-open-btn" data-open-domain="${esc(d.id)}">进入交互树 →</button>
          </div>
          <h2>${esc(d.name)}</h2>
          <p>${esc(d.summary)}</p>
          <div class="branch-chips">${branchesHtml}</div>
          <div class="progress-row">
            <span>${leaves.length} 原子点 · ${notesCount} 知识卡</span>
            <div class="progress-track"><div class="progress-fill" style="width:${dPct}%;background:${d.color}"></div></div>
            <span>已掌握 ${done}/${leaves.length}</span>
          </div>
        </article>`
    })
    .join("")

  const bridgesHtml = (state.data.crossLinks || [])
    .map((link) => {
      const fromNode = state.nodesById.get(link.from)
      const toNode = state.nodesById.get(link.to)
      if (!fromNode || !toNode) return ""
      return `
        <div class="bridge-item">
          <div class="bridge-endpoints">
            <button type="button" class="bridge-node-btn" data-jump-node="${esc(fromNode.id)}">
              <span class="tab-dot" style="background:${fromNode.domainColor}"></span>
              ${esc(fromNode.name)}
            </button>
            <span class="bridge-arrow">→</span>
            <button type="button" class="bridge-node-btn" data-jump-node="${esc(toNode.id)}">
              <span class="tab-dot" style="background:${toNode.domainColor}"></span>
              ${esc(toNode.name)}
            </button>
          </div>
          <div class="bridge-label">${esc(link.label)}</div>
        </div>`
    })
    .join("")

  el.innerHTML = `
    <div class="overview-wrap">
      <section class="hero-card">
        <div>
          <div class="hero-eyebrow">INTERACTIVE KNOWLEDGE ATLAS</div>
          <h1>四大学科结构化知识图谱</h1>
          <p>按「学科 → 范式 → 方法大类 → 算法子族 → 原子算法/工具」4–5 层逐级拆解。默认展开至方法大类，点 +N 逐层钻取，点击任意节点查看综述/深度卡与同级对比。</p>
        </div>
        <div class="hero-stats">
          <div class="stat-chip"><strong>${state.data.stats.domains}</strong><span>核心学科</span></div>
          <div class="stat-chip"><strong>${allLeaves.length}</strong><span>原子知识点</span></div>
          <div class="stat-chip"><strong>${state.data.stats.noteCards}</strong><span>综述与深度卡</span></div>
          <div class="stat-chip"><strong>${pct}%</strong><span>已掌握 (${doneCount}/${allLeaves.length}${reviewCount ? ` · 复盘中 ${reviewCount}` : ""})</span></div>
        </div>
      </section>

      <section class="bento-grid">${domainCards}</section>

      <section class="bridge-card">
        <h3>跨学科主干联动（设计 → 制造视觉检测 → 大数据分析 → 机器学习建模）</h3>
        <p class="bridge-sub">点击任一端点直接跳转至对应学科树高亮定位，并展开深度卡片。</p>
        <div class="bridge-grid">${bridgesHtml}</div>
      </section>
    </div>`

  el.querySelectorAll("[data-open-domain]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeDomainId = btn.dataset.openDomain
      state.activeView = "tree"
      state.selectedNodeId = null
      renderTabs()
      renderCurrentView()
    })
  })

  el.querySelectorAll("[data-jump-branch]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToNode(btn.dataset.jumpBranch))
  })

  el.querySelectorAll("[data-jump-node]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToNode(btn.dataset.jumpNode))
  })
}

/* ==========================================================================
   Interactive SVG Tidy Tree Layout & Renderer
   ========================================================================== */
const NODE_SIZES = {
  root: { w: 224, h: 76 },
  branch: { w: 248, h: 70 },
  leaf: { w: 288, h: 72 },
}
const COL_GAP = 76
const LEAF_GAP = 14
const BRANCH_EXTRA_GAP = 22

function computeTreeLayout(root) {
  const nodes = []
  const edges = []
  let cursorY = 0

  function place(node, depth, x) {
    const rawChildren = node.children || []
    const hasChildren = rawChildren.length > 0
    const size = depth === 0 ? NODE_SIZES.root : hasChildren ? NODE_SIZES.branch : NODE_SIZES.leaf
    const isCollapsed = state.collapsed.has(node.id)
    const visibleChildren = isCollapsed ? [] : rawChildren

    let y
    if (visibleChildren.length === 0) {
      y = cursorY
      cursorY += size.h + LEAF_GAP
    } else {
      const childCoords = []
      visibleChildren.forEach((child, idx) => {
        const c = place(child, depth + 1, x + size.w + COL_GAP)
        childCoords.push(c)
        if (depth === 0 && idx < visibleChildren.length - 1) {
          cursorY += BRANCH_EXTRA_GAP
        }
      })
      const first = childCoords[0]
      const last = childCoords[childCoords.length - 1]
      const midCenter = (first.y + first.h / 2 + last.y + last.h / 2) / 2
      y = midCenter - size.h / 2
    }

    const item = {
      node,
      depth,
      x,
      y,
      w: size.w,
      h: size.h,
      hasChildren: rawChildren.length > 0,
      hiddenCount: isCollapsed ? rawChildren.length : 0,
      isCollapsed,
    }
    nodes.push(item)

    if (!isCollapsed) {
      for (const child of visibleChildren) {
        const childItem = nodes.find((n) => n.node.id === child.id)
        if (childItem) {
          edges.push({ from: item, to: childItem })
        }
      }
    }
    return item
  }

  place(root, 0, 0)
  return { nodes, edges }
}

function renderTree(autoFit = true) {
  const domain = state.data.domains.find((d) => d.id === state.activeDomainId)
  if (!domain) return
  ensureDomainInitialized(domain)
  syncDepthButtons()
  const root = state.nodesById.get(`domain-${domain.id}`)

  // Top-left compact banner
  const leaves = getDomainLeaves(domain)
  const done = leaves.filter((n) => getMastery(n.id) === "done").length
  document.getElementById("treeBanner").innerHTML = `
    <span class="tab-dot" style="background:${domain.color}"></span>
    <strong>${esc(domain.code)} ${esc(domain.name)}</strong>
    <span>${leaves.length} 原子点 · 已掌握 ${done}/${leaves.length}</span>
  `

  const { nodes, edges } = computeTreeLayout(root)
  state.layoutPositions.clear()
  nodes.forEach((it) => state.layoutPositions.set(it.node.id, it))

  const ancestors = state.selectedNodeId ? getAncestorSet(state.selectedNodeId) : null
  const viewport = document.getElementById("treeViewport")

  const edgeSvg = edges
    .map(({ from, to }) => {
      const x1 = from.x + from.w
      const y1 = from.y + from.h / 2
      const x2 = to.x
      const y2 = to.y + to.h / 2
      const mx = (x1 + x2) / 2
      const isHighlighted = ancestors && ancestors.has(from.node.id) && ancestors.has(to.node.id)
      const isDimmed = ancestors && !isHighlighted
      return `<path class="tree-edge ${isHighlighted ? "highlighted" : ""} ${isDimmed ? "dimmed" : ""}" d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" style="${isHighlighted ? `stroke:${domain.color}` : ""}" />`
    })
    .join("")

  const nodeSvg = nodes
    .map((it) => {
      const { node, depth, x, y, w, h, hasChildren, isCollapsed, hiddenCount } = it
      const isSelected = state.selectedNodeId === node.id
      const isInPath = ancestors && ancestors.has(node.id)
      const isDimmed = ancestors && !isInPath
      const status = getMastery(node.id)
      const statusColor = status === "done" ? "#10b981" : status === "review" ? "#f59e0b" : "#94a3b8"

      if (depth === 0) {
        return `
          <g class="tree-node ${isSelected ? "selected" : ""}" data-node-id="${esc(node.id)}" transform="translate(${x},${y})">
            <rect class="node-rect" width="${w}" height="${h}" rx="16" style="fill:${domain.color};stroke:${domain.color}" />
            <text class="node-sub-root" x="18" y="27">${esc(domain.code)} · ${esc(domain.en)}</text>
            <text class="node-title-root" x="18" y="52">${esc(clipText(node.name, 14))}</text>
          </g>`
      }

      const maxTitle = hasChildren ? 14 : 18
      const maxRole = hasChildren ? 18 : 22
      const borderStyle = isSelected || isInPath ? `stroke:${domain.color}` : ""
      const barColor = hasChildren ? domain.color : statusColor
      const barOpacity = hasChildren ? (depth === 1 ? 0.92 : 0.6) : 0.9

      let branchProgressSvg = ""
      if (hasChildren) {
        const subLeaves = getSubtreeLeaves(node)
        const subDone = subLeaves.filter((l) => getMastery(l.id) === "done").length
        const label = subDone > 0 ? `${subDone}/${subLeaves.length}` : `${subLeaves.length} 项`
        branchProgressSvg = `<text class="node-count-text" x="${w - 16}" y="${h - 13}" text-anchor="end">${esc(label)}</text>`
      }

      const noteBadgeSvg = node.hasNote
        ? hasChildren
          ? `<g transform="translate(${w - 58}, 11)">
               <rect class="node-badge-overview-bg" width="46" height="19" rx="9.5" />
               <text class="node-badge-overview-text" x="23" y="13" text-anchor="middle">综述卡</text>
             </g>`
          : `<g transform="translate(${w - 58}, 11)">
               <rect class="node-badge-bg" width="46" height="19" rx="9.5" />
               <text class="node-badge-text" x="23" y="13" text-anchor="middle">深度卡</text>
             </g>`
        : ""

      return `
        <g class="tree-node ${isSelected ? "selected" : ""} ${isDimmed ? "dimmed" : ""}" data-node-id="${esc(node.id)}" transform="translate(${x},${y})">
          <rect class="node-rect ${hasChildren ? "node-rect-branch" : ""}" width="${w}" height="${h}" rx="13" style="${borderStyle}" />
          <rect x="0" y="12" width="4" height="${h - 24}" rx="2" fill="${barColor}" opacity="${barOpacity}" />
          <text class="node-title" x="15" y="28">${esc(clipText(node.name, maxTitle))}</text>
          <text class="node-sub" x="15" y="50">${esc(clipText(node.role || "", maxRole))}</text>
          ${noteBadgeSvg}
          ${
            !hasChildren
              ? `<circle cx="${w - 16}" cy="${h - 16}" r="4.5" fill="${statusColor}" />`
              : branchProgressSvg
          }
          ${
            hasChildren
              ? `<g class="collapse-btn" data-collapse-id="${esc(node.id)}" transform="translate(${w}, ${h / 2})">
                   <circle class="collapse-circle" r="11" />
                   <text class="collapse-text">${isCollapsed ? `+${hiddenCount}` : "−"}</text>
                 </g>`
              : ""
          }
        </g>`
    })
    .join("")

  viewport.innerHTML = `<g class="edges-layer">${edgeSvg}</g><g class="nodes-layer">${nodeSvg}</g>`

  viewport.querySelectorAll(".collapse-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation()
      const id = btn.dataset.collapseId
      if (state.collapsed.has(id)) state.collapsed.delete(id)
      else state.collapsed.add(id)
      state.activeDepthLevel = null
      syncDepthButtons()
      renderTree(false)
    })
  })

  viewport.querySelectorAll(".tree-node").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation()
      const id = el.dataset.nodeId
      state.selectedNodeId = id
      renderTree(false)
      openDrawer(id)
    })
  })

  if (autoFit) fitToView()
  else applyTransform()
}

function applyTransform() {
  const vp = document.getElementById("treeViewport")
  const { x, y, k } = state.transform
  vp.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${k.toFixed(3)})`)
  document.getElementById("zoomLabel").textContent = `${Math.round(k * 100)}%`
}

function fitToView() {
  const stage = document.getElementById("canvasStage")
  const rect = stage.getBoundingClientRect()
  if (!rect.width || !rect.height || state.layoutPositions.size === 0) return

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const it of state.layoutPositions.values()) {
    minX = Math.min(minX, it.x)
    minY = Math.min(minY, it.y)
    maxX = Math.max(maxX, it.x + it.w)
    maxY = Math.max(maxY, it.y + it.h)
  }
  const padX = 72
  const padY = 82
  const contentW = maxX - minX
  const contentH = maxY - minY
  const scale = Math.min(1.06, Math.max(0.45, Math.min((rect.width - padX * 2) / contentW, (rect.height - padY * 2) / contentH)))
  const x = (rect.width - contentW * scale) / 2 - minX * scale
  const y = (rect.height - contentH * scale) / 2 - minY * scale
  state.transform = { x, y, k: scale }
  applyTransform()
}

function focusNodeOnCanvas(nodeId) {
  const it = state.layoutPositions.get(nodeId)
  const stage = document.getElementById("canvasStage")
  const rect = stage.getBoundingClientRect()
  if (!it || !rect.width) return
  const k = Math.max(state.transform.k, 0.92)
  const drawerOffset = rect.width > 960 ? 220 : 0
  const targetCenterX = (rect.width - drawerOffset) / 2
  const targetCenterY = rect.height / 2
  state.transform = {
    k,
    x: targetCenterX - (it.x + it.w / 2) * k,
    y: targetCenterY - (it.y + it.h / 2) * k,
  }
  applyTransform()
}

function bindCanvasPanZoom() {
  const stage = document.getElementById("canvasStage")
  let dragging = false
  let startX = 0
  let startY = 0
  let origX = 0
  let origY = 0

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".tree-node")) return
    dragging = true
    stage.classList.add("dragging")
    startX = e.clientX
    startY = e.clientY
    origX = state.transform.x
    origY = state.transform.y
    stage.setPointerCapture(e.pointerId)
  })

  stage.addEventListener("pointermove", (e) => {
    if (!dragging) return
    state.transform.x = origX + (e.clientX - startX)
    state.transform.y = origY + (e.clientY - startY)
    applyTransform()
  })

  const endDrag = () => {
    dragging = false
    stage.classList.remove("dragging")
  }
  stage.addEventListener("pointerup", endDrag)
  stage.addEventListener("pointercancel", endDrag)

  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault()
      const rect = stage.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.1 : 0.91
      const nextK = Math.min(2.0, Math.max(0.35, state.transform.k * factor))
      const ratio = nextK / state.transform.k
      state.transform.x = mx - (mx - state.transform.x) * ratio
      state.transform.y = my - (my - state.transform.y) * ratio
      state.transform.k = nextK
      applyTransform()
    },
    { passive: false }
  )

  document.getElementById("btnZoomIn").addEventListener("click", () => zoomBy(1.18))
  document.getElementById("btnZoomOut").addEventListener("click", () => zoomBy(0.84))
  document.getElementById("btnFit").addEventListener("click", fitToView)
  document.querySelectorAll(".hud-depth").forEach((btn) => {
    btn.addEventListener("click", () => {
      const domain = state.data.domains.find((d) => d.id === state.activeDomainId)
      if (!domain) return
      const depth = Number(btn.dataset.expandDepth)
      applyDepthFold(domain, depth)
      renderTree(true)
    })
  })
}

function zoomBy(factor) {
  const stage = document.getElementById("canvasStage")
  const rect = stage.getBoundingClientRect()
  const cx = rect.width / 2
  const cy = rect.height / 2
  const nextK = Math.min(2.0, Math.max(0.35, state.transform.k * factor))
  const ratio = nextK / state.transform.k
  state.transform.x = cx - (cx - state.transform.x) * ratio
  state.transform.y = cy - (cy - state.transform.y) * ratio
  state.transform.k = nextK
  applyTransform()
}

/* ==========================================================================
   Structured Table View
   ========================================================================== */
function renderTableView() {
  const el = document.getElementById("tableView")
  const pool =
    state.tableFilterScope === "all"
      ? state.data.domains.flatMap(getDomainAllNodes)
      : state.data.domains.flatMap(getDomainLeaves)
  const q = state.tableQuery.trim().toLowerCase()

  const filtered = pool.filter((n) => {
    if (state.tableFilterDomain !== "all" && n.domainId !== state.tableFilterDomain) return false
    const st = getMastery(n.id)
    if (state.tableFilterStatus === "note" && !n.hasNote) return false
    if (["none", "review", "done"].includes(state.tableFilterStatus) && st !== state.tableFilterStatus) return false
    if (q) {
      const hay = `${n.name} ${n.domainName} ${n.breadcrumb.join(" ")} ${n.role} ${(n.alternatives || []).join(" ")} ${(n.tags || []).join(" ")}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const statusText = { none: "未复盘", review: "复盘中", done: "已掌握" }
  const domainPills = [
    { id: "all", label: "全部学科" },
    ...state.data.domains.map((d) => ({ id: d.id, label: `${d.code} ${d.name.slice(0, 4)}` })),
  ]
  const scopePills = [
    { id: "leaf", label: "仅原子点" },
    { id: "all", label: "全部层级" },
  ]
  const statusPills = [
    { id: "all", label: "全部状态" },
    { id: "note", label: "有知识卡" },
    { id: "review", label: "复盘中" },
    { id: "done", label: "已掌握" },
  ]

  const rowsHtml = filtered
    .map((n) => {
      const hasKids = Boolean(n.children && n.children.length > 0)
      const st = getMastery(n.id)
      const alts = (n.alternatives || []).slice(0, 4).join(" · ") || "—"
      const cardTag = n.hasNote
        ? hasKids
          ? `<span class="mini-tag mini-tag-overview">综述卡</span>`
          : `<span class="mini-tag">深度卡</span>`
        : ""
      let statusCell = `<span class="status-badge status-${st}">${statusText[st]}</span>`
      if (hasKids) {
        const subLeaves = getSubtreeLeaves(n)
        const subDone = subLeaves.filter((l) => getMastery(l.id) === "done").length
        statusCell = `<span class="status-badge status-none">${subDone}/${subLeaves.length} 项</span>`
      }
      return `
        <tr data-row-node="${esc(n.id)}">
          <td>
            <div class="cell-title">
              <span class="tab-dot" style="background:${n.domainColor}"></span>
              <span>${esc(n.name)}</span>
              ${cardTag}
            </div>
          </td>
          <td style="color:var(--ink-muted);min-width:170px;line-height:1.45;font-size:12.5px">${esc(n.breadcrumb.slice(0, -1).join(" › "))}</td>
          <td>${esc(n.role || "")}</td>
          <td style="color:var(--ink-muted);font-size:12.5px">${esc(alts)}</td>
          <td>${statusCell}</td>
        </tr>`
    })
    .join("")

  el.innerHTML = `
    <div class="table-container">
      <div class="table-toolbar">
        <div class="filter-pills">
          ${domainPills
            .map((p) => `<button type="button" class="filter-pill ${state.tableFilterDomain === p.id ? "active" : ""}" data-fd="${p.id}">${esc(p.label)}</button>`)
            .join("")}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <div class="filter-pills">
            ${scopePills
              .map((p) => `<button type="button" class="filter-pill ${state.tableFilterScope === p.id ? "active" : ""}" data-fscope="${p.id}">${esc(p.label)}</button>`)
              .join("")}
          </div>
          <div class="filter-pills">
            ${statusPills
              .map((p) => `<button type="button" class="filter-pill ${state.tableFilterStatus === p.id ? "active" : ""}" data-fs="${p.id}">${esc(p.label)}</button>`)
              .join("")}
          </div>
          <input type="text" class="table-search" id="tableSearchInput" value="${esc(state.tableQuery)}" placeholder="过滤名称 / 作用 / 工具…" />
        </div>
      </div>

      <div class="atlas-table-card">
        <table class="atlas-table">
          <thead>
            <tr>
              <th>知识节点</th>
              <th>学科坐标</th>
              <th>核心作用（定位）</th>
              <th>同类 / 互补</th>
              <th>复盘状态</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="5" style="text-align:center;color:var(--ink-subtle);padding:32px">没有匹配的节点</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`

  el.querySelectorAll("[data-fd]").forEach((b) =>
    b.addEventListener("click", () => {
      state.tableFilterDomain = b.dataset.fd
      renderTableView()
    })
  )
  el.querySelectorAll("[data-fscope]").forEach((b) =>
    b.addEventListener("click", () => {
      state.tableFilterScope = b.dataset.fscope
      renderTableView()
    })
  )
  el.querySelectorAll("[data-fs]").forEach((b) =>
    b.addEventListener("click", () => {
      state.tableFilterStatus = b.dataset.fs
      renderTableView()
    })
  )
  const inp = document.getElementById("tableSearchInput")
  inp.addEventListener("input", () => {
    state.tableQuery = inp.value
    renderTableView()
    const next = document.getElementById("tableSearchInput")
    next.focus()
    next.setSelectionRange(next.value.length, next.value.length)
  })
  el.querySelectorAll("[data-row-node]").forEach((tr) =>
    tr.addEventListener("click", () => openDrawer(tr.dataset.rowNode))
  )
}

/* ==========================================================================
   Right Knowledge Drawer
   ========================================================================== */
function openDrawer(nodeId) {
  state.selectedNodeId = nodeId
  renderDrawerContent(nodeId)
  document.getElementById("drawer").classList.add("open")
  document.getElementById("drawer").setAttribute("aria-hidden", "false")
  const bd = document.getElementById("drawerBackdrop")
  bd.hidden = false
  requestAnimationFrame(() => bd.classList.add("open"))
}

function closeDrawer() {
  document.getElementById("drawer").classList.remove("open")
  document.getElementById("drawer").setAttribute("aria-hidden", "true")
  const bd = document.getElementById("drawerBackdrop")
  bd.classList.remove("open")
  setTimeout(() => {
    if (!bd.classList.contains("open")) bd.hidden = true
  }, 220)
}

function renderDrawerContent(nodeId) {
  const node = state.nodesById.get(nodeId)
  if (!node) return

  const crumbEl = document.getElementById("drawerCrumb")
  crumbEl.innerHTML = node.breadcrumb
    .map((part, idx) => (idx === node.breadcrumb.length - 1 ? `<strong>${esc(part)}</strong>` : `<span>${esc(part)}</span><span>›</span>`))
    .join("")

  const status = getMastery(nodeId)
  const relatedIds = new Set(node.outgoingLinks || [])
  for (const cl of state.data.crossLinks || []) {
    if (cl.from === nodeId) relatedIds.add(cl.to)
    if (cl.to === nodeId) relatedIds.add(cl.from)
  }
  const relatedChips = [...relatedIds]
    .map((rid) => state.nodesById.get(rid))
    .filter(Boolean)
    .map(
      (r) => `
      <button type="button" class="link-chip" data-jump-node="${esc(r.id)}">
        <span class="tab-dot" style="background:${r.domainColor}"></span>
        ${esc(r.name)}
      </button>`
    )
    .join("")

  const hasKids = Boolean(node.children && node.children.length > 0)
  const resolvedAlts = Array.isArray(node.resolvedAlternatives) && node.resolvedAlternatives.length
    ? node.resolvedAlternatives
    : (node.alternatives || []).map((label) => ({ label, nodeId: null }))

  const altsHtml = resolvedAlts.length
    ? `<div class="chip-row"><span class="chip-label">同类/互补：</span>${resolvedAlts
        .map((a) => {
          const target = a.nodeId ? state.nodesById.get(a.nodeId) : null
          if (target) {
            return `<button type="button" class="link-chip" data-jump-node="${esc(target.id)}"><span class="tab-dot" style="background:${target.domainColor}"></span>${esc(a.label)}</button>`
          }
          return `<span class="alt-chip">${esc(a.label)}</span>`
        })
        .join("")}</div>`
    : ""

  const parentId = state.parentById.get(nodeId)
  const parentNode = parentId ? state.nodesById.get(parentId) : null
  const siblings =
    parentNode && !parentNode.isRoot && Array.isArray(parentNode.children)
      ? parentNode.children.filter((c) => c.id !== nodeId)
      : []
  const siblingsHtml = siblings.length
    ? `<div class="chip-row"><span class="chip-label">同级对比：</span>${siblings
        .map(
          (s) =>
            `<button type="button" class="link-chip" data-jump-node="${esc(s.id)}"><span class="tab-dot" style="background:${s.domainColor}"></span>${esc(s.name)}</button>`
        )
        .join("")}</div>`
    : ""

  const relatedHtml = relatedChips
    ? `<div class="chip-row"><span class="chip-label">跨学科/关联：</span>${relatedChips}</div>`
    : ""

  const childrenHtml = hasKids
    ? `<div class="chip-row"><span class="chip-label">下级子节点：</span>${node.children
        .map((c) => `<button type="button" class="link-chip" data-jump-node="${esc(c.id)}">${esc(c.name)}</button>`)
        .join("")}</div>`
    : ""

  const bodyHtml = node.hasNote
    ? `<article class="note-content">${node.html}</article>`
    : `<div class="empty-note-box">
         <strong>该节点当前为「${hasKids ? "分类骨架节点" : "原子骨架节点"}」</strong><br/>
         它已经标好了在 <strong>${esc(node.breadcrumb.join(" › "))}</strong> 中的层级坐标与一句话作用。需要展开深度笔记时，只需在 Obsidian 的 <code>知识图谱/${esc(state.data.domains.find((d) => d.id === node.domainId)?.folder || "")}/</code> 里新建 Markdown 卡片（Frontmatter 填好 <code>branch: ${esc(node.breadcrumb.slice(1, hasKids ? undefined : -1).join("/"))}</code>），同步后会自动挂载到这里。
       </div>`

  let progressOrMasteryHtml = ""
  if (!node.isRoot) {
    if (hasKids) {
      const subLeaves = getSubtreeLeaves(node)
      const subDone = subLeaves.filter((l) => getMastery(l.id) === "done").length
      const subPct = subLeaves.length ? Math.round((subDone / subLeaves.length) * 100) : 0
      progressOrMasteryHtml = `
        <div class="branch-progress-bar">
          <span>分支掌握进度</span>
          <div class="branch-progress-track"><div class="branch-progress-fill" style="width:${subPct}%;background:${node.domainColor}"></div></div>
          <strong>${subDone}/${subLeaves.length} (${subPct}%)</strong>
        </div>`
    } else {
      progressOrMasteryHtml = `
        <div class="mastery-bar" role="group" aria-label="复盘状态">
          <button type="button" class="mastery-btn ${status === "none" ? "active" : ""}" data-status="none">未复盘</button>
          <button type="button" class="mastery-btn ${status === "review" ? "active" : ""}" data-status="review">复盘中</button>
          <button type="button" class="mastery-btn ${status === "done" ? "active" : ""}" data-status="done">已掌握 ✓</button>
        </div>`
    }
  }

  const bodyEl = document.getElementById("drawerBody")
  bodyEl.innerHTML = `
    <div class="drawer-title-row">
      <h2>${esc(node.name)}</h2>
    </div>

    ${progressOrMasteryHtml}

    <div class="meta-box">
      <div class="meta-role-label">核心作用 · ROLE</div>
      <div class="meta-role-text">${esc(node.role || "—")}</div>
      ${siblingsHtml}
      ${altsHtml}
      ${relatedHtml}
      ${childrenHtml}
    </div>

    ${bodyHtml}
  `

  bodyEl.querySelectorAll(".mastery-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMastery(nodeId, btn.dataset.status))
  })

  bodyEl.querySelectorAll("[data-jump-node]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToNode(btn.dataset.jumpNode))
  })
}

function jumpToNode(nodeId) {
  const node = state.nodesById.get(nodeId)
  if (!node) return

  const domain = state.data.domains.find((d) => d.id === node.domainId)
  ensureDomainInitialized(domain)

  // Uncollapse any collapsed ancestors so the target is visible
  let cur = state.parentById.get(nodeId)
  while (cur) {
    state.collapsed.delete(cur)
    cur = state.parentById.get(cur)
  }
  state.activeDepthLevel = null
  syncDepthButtons()

  state.activeView = "tree"
  state.activeDomainId = node.domainId
  state.selectedNodeId = nodeId
  syncViewButtons()
  renderTabs()
  renderCurrentView(false)
  focusNodeOnCanvas(nodeId)
  openDrawer(nodeId)
}

/* ==========================================================================
   Command Palette Global Search (⌘K / /)
   ========================================================================== */
function openSearch() {
  const modal = document.getElementById("searchModal")
  modal.hidden = false
  const input = document.getElementById("searchInput")
  input.value = ""
  input.focus()
  updateSearchResults("")
}

function closeSearch() {
  document.getElementById("searchModal").hidden = true
}

function updateSearchResults(query) {
  const q = query.trim().toLowerCase()
  const candidates = [...state.nodesById.values()].filter((n) => !n.isRoot)
  const scored = candidates
    .map((n) => {
      if (!q) return { node: n, score: n.hasNote ? 2 : 1 }
      let score = 0
      if (n.name.toLowerCase().includes(q)) score += 10
      if ((n.alternatives || []).some((a) => a.toLowerCase().includes(q))) score += 7
      if ((n.role || "").toLowerCase().includes(q)) score += 5
      if (n.breadcrumb.join(" ").toLowerCase().includes(q)) score += 4
      if ((n.tags || []).some((t) => t.toLowerCase().includes(q))) score += 3
      return { node: n, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)

  state.searchMatches = scored.map((s) => s.node)
  state.searchActiveIndex = 0
  renderSearchResults()
}

function renderSearchResults() {
  const container = document.getElementById("searchResults")
  if (state.searchMatches.length === 0) {
    container.innerHTML = `<div class="search-empty">没有找到匹配的知识点，换个关键词试试</div>`
    return
  }
  container.innerHTML = state.searchMatches
    .map(
      (n, idx) => `
      <button type="button" class="search-item ${idx === state.searchActiveIndex ? "active" : ""}" data-search-id="${esc(n.id)}">
        <div class="search-item-top">
          <span class="search-item-title">
            <span class="tab-dot" style="background:${n.domainColor}"></span>
            ${esc(n.name)}
            ${n.hasNote ? `<span class="mini-tag">深度卡</span>` : ""}
          </span>
          <span class="search-item-path">${esc(n.breadcrumb.slice(0, -1).join(" › "))}</span>
        </div>
        <div class="search-item-role">${esc(clipText(n.role || "", 68))}</div>
      </button>`
    )
    .join("")

  container.querySelectorAll(".search-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeSearch()
      jumpToNode(btn.dataset.searchId)
    })
  })
}

/* ==========================================================================
   View Coordinator & Bootstrap
   ========================================================================== */
function renderCurrentView(autoFit = true) {
  const overviewEl = document.getElementById("overviewView")
  const treeEl = document.getElementById("treeView")
  const tableEl = document.getElementById("tableView")

  if (state.activeView === "table") {
    overviewEl.hidden = true
    treeEl.hidden = true
    tableEl.hidden = false
    renderTableView()
  } else if (state.activeDomainId === "overview") {
    overviewEl.hidden = false
    treeEl.hidden = true
    tableEl.hidden = true
    renderOverview()
  } else {
    overviewEl.hidden = true
    treeEl.hidden = false
    tableEl.hidden = true
    renderTree(autoFit)
  }
}

async function boot() {
  initTheme()
  const resp = await fetch("./atlas-data.json")
  const data = await resp.json()
  indexData(data)

  renderTabs()
  syncViewButtons()
  bindCanvasPanZoom()
  renderCurrentView()

  document.getElementById("btnHome").addEventListener("click", () => {
    state.activeView = "tree"
    state.activeDomainId = "overview"
    state.selectedNodeId = null
    closeDrawer()
    syncViewButtons()
    renderTabs()
    renderCurrentView()
  })

  document.getElementById("btnViewTree").addEventListener("click", () => {
    state.activeView = "tree"
    syncViewButtons()
    renderTabs()
    renderCurrentView()
  })

  document.getElementById("btnViewTable").addEventListener("click", () => {
    state.activeView = "table"
    syncViewButtons()
    renderTabs()
    renderCurrentView()
  })

  document.getElementById("btnTheme").addEventListener("click", () => {
    const isInk = document.documentElement.getAttribute("data-theme") === "ink"
    applyTheme(isInk ? "paper" : "ink")
  })

  document.getElementById("btnDrawerClose").addEventListener("click", closeDrawer)
  document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer)

  document.getElementById("btnSearchOpen").addEventListener("click", openSearch)
  document.getElementById("searchModal").addEventListener("click", (e) => {
    if (e.target.id === "searchModal") closeSearch()
  })
  document.getElementById("searchInput").addEventListener("input", (e) => updateSearchResults(e.target.value))

  window.addEventListener("keydown", (e) => {
    const modalOpen = !document.getElementById("searchModal").hidden
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault()
      if (modalOpen) closeSearch()
      else openSearch()
      return
    }
    if (e.key === "/" && !modalOpen && document.activeElement.tagName !== "INPUT") {
      e.preventDefault()
      openSearch()
      return
    }
    if (e.key === "Escape") {
      if (modalOpen) closeSearch()
      else closeDrawer()
      return
    }
    if (modalOpen && state.searchMatches.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        state.searchActiveIndex = (state.searchActiveIndex + 1) % state.searchMatches.length
        renderSearchResults()
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        state.searchActiveIndex = (state.searchActiveIndex - 1 + state.searchMatches.length) % state.searchMatches.length
        renderSearchResults()
      } else if (e.key === "Enter") {
        e.preventDefault()
        const target = state.searchMatches[state.searchActiveIndex]
        if (target) {
          closeSearch()
          jumpToNode(target.id)
        }
      }
    }
  })

  window.addEventListener("resize", () => {
    if (state.activeView === "tree" && state.activeDomainId !== "overview") fitToView()
  })
}

boot().catch((err) => {
  console.error("Failed to boot ALUSI ATLAS:", err)
  document.getElementById("overviewView").hidden = false
  document.getElementById("overviewView").innerHTML = `<div style="padding:40px;text-align:center">加载 atlas-data.json 失败：${esc(err.message)}</div>`
})
