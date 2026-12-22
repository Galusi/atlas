#!/usr/bin/env node
/**
 * Compiles Obsidian Markdown notes in content/ + content/atlas-tree.yaml
 * into a zero-backend static interactive Knowledge Atlas bundle in dist/.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import matter from "gray-matter"
import yaml from "yaml"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, "..")
const CONTENT_DIR = path.join(ROOT, "content")
const APP_DIR = path.join(ROOT, "app")
const DIST_DIR = path.join(ROOT, "dist")

function walkMarkdown(dir, base = dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "private" || entry.name === "templates") continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkMarkdown(full, base))
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(path.relative(base, full).replace(/\\/g, "/"))
    }
  }
  return out.sort()
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function formatMathPretty(tex) {
  return escapeHtml(
    tex
      .trim()
      .replace(/\\text\{([^}]+)\}/g, "$1")
      .replace(/\\hat\{([^}]+)\}/g, "$1̂")
      .replace(/\\bar\{([^}]+)\}/g, "$1̄")
      .replace(/\\sum_\{([^}]+)\}\^\{([^}]+)\}/g, "∑($1→$2)")
      .replace(/\\sum_\{([^}]+)\}/g, "∑($1)")
      .replace(/\\sum_([a-zA-Z0-9])/g, "∑_$1")
      .replace(/\\min\\left\(/g, "min(")
      .replace(/\\right\)/g, ")")
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1) / ($2)")
      .replace(/\\times/g, "×")
      .replace(/\\ge/g, "≥")
      .replace(/\\le/g, "≤")
      .replace(/\\varepsilon/g, "ε")
      .replace(/\\mu/g, "μ")
      .replace(/\\sigma/g, "σ")
      .replace(/\\rho/g, "ρ")
      .replace(/\\tau/g, "τ")
      .replace(/\\phi/g, "φ")
      .replace(/\\beta/g, "β")
      .replace(/\\Delta/g, "Δ")
      .replace(/\\ /g, " ")
      .replace(/\{([^{}]+)\}/g, "$1")
  )
}

function renderInline(text, noteLookup) {
  const codeSpans = []
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.length
    codeSpans.push(`<code>${escapeHtml(code)}</code>`)
    return `\u0000CODE${idx}\u0000`
  })

  const mathSpans = []
  s = s.replace(/\$([^$\n]+)\$/g, (_, tex) => {
    const idx = mathSpans.length
    mathSpans.push(`<span class="math-inline">${formatMathPretty(tex)}</span>`)
    return `\u0000MATH${idx}\u0000`
  })

  s = escapeHtml(s)

  // Wikilinks: [[target|alias]] or [[target]]
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, rawTarget, alias) => {
    const target = rawTarget.trim().replace(/\\/g, "")
    const label = (alias || target.split("/").pop()).trim()
    const nodeId = noteLookup.get(target) || noteLookup.get(target.replace(/\.md$/, "")) || noteLookup.get(target.split("/").pop())
    if (nodeId) {
      return `<button type="button" class="wiki-link" data-jump-node="${escapeHtml(nodeId)}">${escapeHtml(label)}</button>`
    }
    return `<span class="wiki-link-plain">${escapeHtml(label)}</span>`
  })

  // Markdown links [text](url)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
  })

  // Bold & italic
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>")

  s = s.replace(/\u0000MATH(\d+)\u0000/g, (_, i) => mathSpans[Number(i)])
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeSpans[Number(i)])
  return s
}

function renderMarkdown(md, noteLookup) {
  const lines = md.replace(/\r\n/g, "\n").split("\n")
  const html = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // Fenced code blocks (skip mermaid blocks inside drawer since canvas already renders tree)
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim().toLowerCase()
      const buf = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i])
        i++
      }
      i++
      if (lang !== "mermaid") {
        html.push(`<pre class="code-block"><code data-lang="${escapeHtml(lang)}">${escapeHtml(buf.join("\n"))}</code></pre>`)
      }
      continue
    }

    // Display math $$ ... $$
    if (trimmed.startsWith("$$")) {
      let expr = trimmed.slice(2)
      if (expr.endsWith("$$") && expr.length >= 2) {
        expr = expr.slice(0, -2)
        i++
      } else {
        const buf = [expr]
        i++
        while (i < lines.length && !lines[i].trim().endsWith("$$")) {
          buf.push(lines[i])
          i++
        }
        if (i < lines.length) {
          buf.push(lines[i].trim().slice(0, -2))
          i++
        }
        expr = buf.join(" ")
      }
      html.push(`<div class="math-block">${formatMathPretty(expr)}</div>`)
      continue
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (hMatch) {
      const level = Math.min(4, hMatch[1].length + 1)
      html.push(`<h${level}>${renderInline(hMatch[2], noteLookup)}</h${level}>`)
      i++
      continue
    }

    // Blockquotes / Obsidian Callouts
    if (trimmed.startsWith(">")) {
      const qLines = []
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""))
        i++
      }
      const first = qLines[0] || ""
      const callout = first.match(/^\[!(\w+)\]\s*(.*)$/)
      if (callout) {
        const kind = callout[1].toLowerCase()
        const title = callout[2] || kind.toUpperCase()
        const body = qLines.slice(1).map((l) => `<p>${renderInline(l, noteLookup)}</p>`).join("")
        html.push(`<div class="callout callout-${escapeHtml(kind)}"><div class="callout-title">${escapeHtml(title)}</div>${body}</div>`)
      } else {
        html.push(`<blockquote>${qLines.map((l) => `<p>${renderInline(l, noteLookup)}</p>`).join("")}</blockquote>`)
      }
      continue
    }

    // GFM Tables
    if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const parseRow = (row) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split(/(?<!\\)\|/)
          .map((c) => c.trim())
      const headers = parseRow(lines[i])
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(parseRow(lines[i]))
        i++
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h, noteLookup)}</th>`).join("")}</tr></thead>`
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, noteLookup)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`)
      continue
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ""), noteLookup)}</li>`)
        i++
      }
      html.push(`<ul>${items.join("")}</ul>`)
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ""), noteLookup)}</li>`)
        i++
      }
      html.push(`<ol>${items.join("")}</ol>`)
      continue
    }

    // Paragraph
    const pLines = [trimmed]
    i++
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith(">") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith("$$") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim())
      i++
    }
    html.push(`<p>${renderInline(pLines.join(" "), noteLookup)}</p>`)
  }

  return html.join("\n")
}

function build() {
  const treeSpec = yaml.parse(fs.readFileSync(path.join(CONTENT_DIR, "atlas-tree.yaml"), "utf-8"))
  const mdFiles = walkMarkdown(CONTENT_DIR)
  const parsedNotes = new Map()

  for (const relPath of mdFiles) {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, relPath), "utf-8")
    const parsed = matter(raw)
    parsedNotes.set(relPath, {
      relPath,
      stem: path.basename(relPath, ".md"),
      frontmatter: parsed.data || {},
      body: parsed.content.trim(),
    })
  }

  // First pass: register all tree nodes + build lookup maps for wikilinks & alternatives
  const noteLookup = new Map()
  const nameLookup = new Map()
  const attachedNotes = new Set()
  const flatNodes = []

  function registerNameKeys(label, nodeId) {
    if (!label) return
    const clean = String(label).trim()
    if (!clean) return
    const low = clean.toLowerCase()
    if (!nameLookup.has(low)) nameLookup.set(low, nodeId)
    // Also index prefix before Chinese/English parentheses, e.g. "Ridge 岭回归（L2）" -> "ridge 岭回归"
    const beforeParen = clean.replace(/[（(][^）)]*[）)]/g, "").trim().toLowerCase()
    if (beforeParen && !nameLookup.has(beforeParen)) nameLookup.set(beforeParen, nodeId)
    // Index leading ASCII/English token if followed by Chinese, e.g. "XGBoost" or "Random Forest"
    const enPrefix = clean.match(/^([A-Za-z0-9][A-Za-z0-9\s.+\/-]{1,28}?)(?:\s*[\u4e00-\u9fa5（(]|$)/)
    if (enPrefix) {
      const token = enPrefix[1].trim().toLowerCase()
      if (token.length >= 2 && !nameLookup.has(token)) nameLookup.set(token, nodeId)
    }
  }

  function registerNode(node, domain, parentPath, depth) {
    const breadcrumb = [...parentPath, node.name]
    node.domainId = domain.id
    node.domainName = domain.name
    node.domainColor = domain.color
    node.breadcrumb = breadcrumb
    node.depth = depth

    registerNameKeys(node.name, node.id)

    if (node.note && parsedNotes.has(node.note)) {
      attachedNotes.add(node.note)
      const n = parsedNotes.get(node.note)
      noteLookup.set(node.note, node.id)
      noteLookup.set(node.note.replace(/\.md$/, ""), node.id)
      noteLookup.set(n.stem, node.id)
      if (n.frontmatter.title) {
        noteLookup.set(n.frontmatter.title, node.id)
        registerNameKeys(n.frontmatter.title, node.id)
      }
    }

    flatNodes.push(node)
    for (const child of node.children || []) {
      registerNode(child, domain, breadcrumb, depth + 1)
    }
  }

  for (const domain of treeSpec.domains) {
    const rootId = `domain-${domain.id}`
    noteLookup.set(`${domain.folder}/index`, rootId)
    noteLookup.set(`${domain.folder}/index.md`, rootId)
    for (const child of domain.children || []) {
      registerNode(child, domain, [domain.name], 1)
    }
  }

  // Auto-attach any extra Obsidian .md notes not explicitly listed in atlas-tree.yaml
  // Supports multi-level branch paths like "监督学习/树模型与集成学习/GBDT 梯度提升"
  for (const [relPath, note] of parsedNotes.entries()) {
    if (attachedNotes.has(relPath)) continue
    if (relPath === "index.md" || relPath.endsWith("/index.md")) continue
    const fm = note.frontmatter
    const domain = treeSpec.domains.find(
      (d) => relPath.startsWith(`${d.folder}/`) || (fm.domain && d.name.includes(fm.domain))
    )
    if (!domain) continue

    const segments = String(fm.branch || "扩展笔记")
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean)

    let parentContainer = domain
    let curPath = [domain.name]
    let curDepth = 0

    for (const seg of segments) {
      parentContainer.children = parentContainer.children || []
      let found = parentContainer.children.find(
        (b) => b.name === seg || b.name.includes(seg) || seg.includes(b.name)
      )
      if (!found) {
        found = {
          id: `branch-${domain.id}-${Buffer.from(`${curPath.join("/")}/${seg}`).toString("hex").slice(0, 8)}`,
          name: seg,
          role: `${domain.name}扩展主题`,
          children: [],
        }
        parentContainer.children.push(found)
        registerNode(found, domain, curPath, curDepth + 1)
      }
      curPath = [...curPath, found.name]
      curDepth += 1
      parentContainer = found
    }

    const autoId = `auto-${Buffer.from(relPath).toString("hex").slice(0, 10)}`
    const leaf = {
      id: autoId,
      name: fm.title || note.stem,
      role: fm.role || fm.description || "Obsidian 同步笔记卡片",
      note: relPath,
      alternatives: Array.isArray(fm.alternatives) ? fm.alternatives : [],
      tags: Array.isArray(fm.tags) ? fm.tags : [],
    }
    parentContainer.children = parentContainer.children || []
    parentContainer.children.push(leaf)
    registerNode(leaf, domain, curPath, curDepth + 1)
  }

  // Compute isLeaf & descendant leafCount bottom-up
  function computeMetrics(node) {
    const children = node.children || []
    if (children.length === 0) {
      node.isLeaf = true
      node.leafCount = 1
      return 1
    }
    node.isLeaf = false
    let sum = 0
    for (const c of children) sum += computeMetrics(c)
    node.leafCount = sum
    return sum
  }
  for (const domain of treeSpec.domains) {
    for (const child of domain.children || []) computeMetrics(child)
  }

  function resolveAltTarget(label, selfId) {
    const clean = String(label || "").trim()
    if (!clean) return null
    const low = clean.toLowerCase()
    const beforeParen = clean.replace(/[（(][^）)]*[）)]/g, "").trim().toLowerCase()
    const candidates = [
      nameLookup.get(low),
      nameLookup.get(beforeParen),
      noteLookup.get(clean),
    ].filter(Boolean)
    const hit = candidates.find((id) => id !== selfId && !id.startsWith("domain-"))
    return hit || null
  }

  // Second pass: render Markdown HTML, resolve alternatives & extract wikilink cross-references
  const nodesById = {}
  for (const node of flatNodes) {
    let html = ""
    let tags = node.tags || []
    let alternatives = node.alternatives || []
    let branch = node.breadcrumb.slice(1, -1).join(" / ") || node.name
    let sourcePath = node.note || null
    let hasNote = false
    let outgoingLinks = []

    if (node.note && parsedNotes.has(node.note)) {
      const n = parsedNotes.get(node.note)
      hasNote = true
      html = renderMarkdown(n.body, noteLookup)
      tags = Array.isArray(n.frontmatter.tags) ? n.frontmatter.tags : tags
      if (Array.isArray(n.frontmatter.alternatives) && n.frontmatter.alternatives.length) {
        alternatives = n.frontmatter.alternatives
      }
      if (n.frontmatter.branch) branch = n.frontmatter.branch
      if (n.frontmatter.role) node.role = n.frontmatter.role

      const matches = [...n.body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)]
      const seen = new Set()
      for (const m of matches) {
        const raw = m[1].trim().replace(/\\/g, "")
        const targetId = noteLookup.get(raw) || noteLookup.get(raw.split("/").pop())
        if (targetId && targetId !== node.id && !targetId.startsWith("domain-") && !seen.has(targetId)) {
          seen.add(targetId)
          outgoingLinks.push(targetId)
        }
      }
    }

    node.hasNote = hasNote
    node.tags = tags
    node.alternatives = alternatives
    node.resolvedAlternatives = alternatives.map((label) => ({
      label,
      nodeId: resolveAltTarget(label, node.id),
    }))
    node.branch = branch
    node.sourcePath = sourcePath
    node.html = html
    node.outgoingLinks = outgoingLinks
    nodesById[node.id] = node
  }

  // Validate crossLinks
  const validCrossLinks = []
  for (const cl of treeSpec.crossLinks || []) {
    if (!nodesById[cl.from] || !nodesById[cl.to]) {
      console.warn(`WARN: Broken crossLink skipped (${cl.from} -> ${cl.to})`)
      continue
    }
    validCrossLinks.push(cl)
  }

  const leafNodes = flatNodes.filter((n) => n.isLeaf)
  const noteCards = flatNodes.filter((n) => n.hasNote)
  const overviewCards = noteCards.filter((n) => !n.isLeaf)
  const atomicCards = noteCards.filter((n) => n.isLeaf)

  const payload = {
    title: treeSpec.title,
    subtitle: treeSpec.subtitle,
    builtAt: new Date().toISOString(),
    stats: {
      domains: treeSpec.domains.length,
      totalNodes: flatNodes.length,
      leafNodes: leafNodes.length,
      noteCards: noteCards.length,
      overviewCards: overviewCards.length,
      atomicCards: atomicCards.length,
      crossLinks: validCrossLinks.length,
    },
    domains: treeSpec.domains,
    crossLinks: validCrossLinks,
  }

  fs.rmSync(DIST_DIR, { recursive: true, force: true })
  fs.mkdirSync(DIST_DIR, { recursive: true })
  fs.writeFileSync(path.join(DIST_DIR, "atlas-data.json"), JSON.stringify(payload, null, 2), "utf-8")
  fs.writeFileSync(path.join(DIST_DIR, ".nojekyll"), "", "utf-8")

  for (const file of ["index.html", "styles.css", "app.js"]) {
    const src = path.join(APP_DIR, file)
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST_DIR, file))
    }
  }

  console.log(
    `Built ALUSI ATLAS -> dist/ (${payload.stats.domains} domains, ${payload.stats.totalNodes} nodes / ${payload.stats.leafNodes} leaves, ${payload.stats.noteCards} cards [${payload.stats.overviewCards} overview + ${payload.stats.atomicCards} atomic], ${payload.stats.crossLinks} crossLinks)`
  )
}

build()
