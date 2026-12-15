# Graph Report - image-to-svg  (2026-12-15)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 94 nodes · 163 edges · 7 communities (6 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Package Configuration
- SVG Editing and Rendering
- MCP Canvas Server
- Pixel Comparison and Correction
- End-to-End Demo
- File Handling
- Pixel Verification CLI

## God Nodes (most connected - your core abstractions)
1. `inspectDraft()` - 8 edges
2. `savePixelMatch()` - 8 edges
3. `serializeSvg()` - 7 edges
4. `applyChanges()` - 6 edges
5. `inspect()` - 5 edges
6. `visit()` - 5 edges
7. `parseSvg()` - 5 edges
8. `renderPreview()` - 4 edges
9. `renderAtReferenceSize()` - 4 edges
10. `createRenderer()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `inspectDraft()` --calls--> `serializeSvg()`  [EXTRACTED]
  src/pixel-match.mjs → src/svg.mjs
- `savePixelMatch()` --calls--> `writeNewDirectory()`  [EXTRACTED]
  src/pixel-match.mjs → src/files.mjs
- `renderAtReferenceSize()` --calls--> `createRenderer()`  [EXTRACTED]
  src/pixel-match.mjs → src/svg.mjs
- `readWorkspaceFile()` --calls--> `readBoundedFile()`  [EXTRACTED]
  src/server.mjs → src/files.mjs

## Import Cycles
- None detected.

## Communities (7 total, 1 thin omitted)

### Community 0 - "Package Configuration"
Cohesion: 0.11
Nodes (22): dependencies, @modelcontextprotocol/sdk@1.32.2, pngjs@7.0.0, @resvg/resvg-js@2.6.2, @xmldom/xmldom@0.9.12, zod@4.6.7, description, engines (+14 more)

### Community 1 - "SVG Editing and Rendering"
Cohesion: 0.13
Nodes (21): allowedChildren, applyChanges(), assertChild(), attributesByTag, changeElement(), childrenByTag, createSvg(), elementTags (+13 more)

### Community 2 - "MCP Canvas Server"
Cohesion: 0.12
Nodes (11): attribute, attrs, defaultWorkspace, filename, folder, id, pending, pngFilename (+3 more)

### Community 3 - "Pixel Comparison and Correction"
Cohesion: 0.33
Nodes (11): writeNewDirectory(), comparePixels(), compareReference(), errorMap(), inspectDraft(), pixelLayer(), pngSignature, readReference() (+3 more)

### Community 4 - "End-to-End Demo"
Cohesion: 0.25
Nodes (6): call(), client, defaultDirectory, preview(), project, transport

### Community 6 - "Pixel Verification CLI"
Cohesion: 0.40
Nodes (4): args, maxReferenceBytes, referenceDescription, maxSvgBytes

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@modelcontextprotocol/sdk` connect `Package Configuration` to `MCP Canvas Server`, `End-to-End Demo`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **Should `Package Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.1067193675889328 - nodes in this community are weakly interconnected._
- **Why does `pngjs` connect `Package Configuration` to `Pixel Comparison and Correction`, `End-to-End Demo`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **Should `SVG Editing and Rendering` be split into smaller, more focused modules?**
  _Cohesion score 0.13043478260869565 - nodes in this community are weakly interconnected._
- **Should `MCP Canvas Server` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._