import { DOMImplementation, DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { Resvg } from '@resvg/resvg-js'

const svgNamespace = 'http://www.w3.org/2000/svg'
const linkNamespace = 'http://www.w3.org/1999/xlink'
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace'
const names = (value) => new Set(value.split(/\s+/).filter(Boolean))

const attributesByTag = {
  svg: names('width height viewBox preserveAspectRatio version baseProfile'),
  g: names(''),
  rect: names('x y width height rx ry pathLength'),
  circle: names('cx cy r pathLength'),
  ellipse: names('cx cy rx ry pathLength'),
  line: names('x1 y1 x2 y2 pathLength'),
  path: names('d pathLength'),
  polygon: names('points pathLength'),
  polyline: names('points pathLength'),
  text: names('x y dx dy rotate textLength lengthAdjust'),
  tspan: names('x y dx dy rotate textLength lengthAdjust'),
  defs: names(''),
  linearGradient: names('x1 y1 x2 y2 gradientUnits gradientTransform spreadMethod href xlink:href'),
  radialGradient: names('cx cy r fx fy fr gradientUnits gradientTransform spreadMethod href xlink:href'),
  stop: names('offset stop-color stop-opacity'),
  clipPath: names('clipPathUnits'),
  mask: names('x y width height maskUnits maskContentUnits mask-type'),
  marker: names('viewBox preserveAspectRatio refX refY markerWidth markerHeight markerUnits orient'),
  title: names(''),
  desc: names(''),
}
const presentationAttributes = names(`
  fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin
  stroke-miterlimit stroke-opacity stroke-dasharray stroke-dashoffset color opacity
  transform clip-path clip-rule mask marker-start marker-mid marker-end paint-order
  vector-effect display visibility shape-rendering text-rendering overflow
  font-family font-size font-style font-stretch font-weight letter-spacing word-spacing
  text-anchor dominant-baseline alignment-baseline direction writing-mode
  xml:space role aria-label aria-hidden
`)
const textTags = names('text tspan title desc')
const referenceAttributes = names('clip-path mask marker-start marker-mid marker-end')
const paintAttributes = names('fill stroke color stop-color')
const allowedChildren = names('rect circle ellipse line path polygon polyline text g defs clipPath mask marker linearGradient radialGradient title desc')
const childrenByTag = {
  svg: allowedChildren,
  g: allowedChildren,
  defs: allowedChildren,
  clipPath: allowedChildren,
  mask: allowedChildren,
  marker: allowedChildren,
  linearGradient: names('stop title desc'),
  radialGradient: names('stop title desc'),
  text: names('tspan title desc'),
  tspan: names('tspan'),
}
const requiredDrawingAttributes = {
  rect: ['width', 'height'],
  circle: ['r'],
  ellipse: ['rx', 'ry'],
  path: ['d'],
  polyline: ['points'],
  polygon: ['points'],
  stop: ['offset'],
}

export const maxSvgBytes = 1024 * 1024
export const elementTags = Object.keys(attributesByTag).filter((tag) => tag !== 'svg')
export const idPattern = /^[\p{L}\p{N}_][\p{L}\p{N}_.:-]{0,127}$/u
const localReference = /^#[\p{L}\p{N}_][\p{L}\p{N}_.:-]{0,127}$/u
const paint = /^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|(?:rgba?|hsla?)\([\d.%+\-\s,/]+\))$/i
const localUrl = /^url\(\s*#[\p{L}\p{N}_][\p{L}\p{N}_.:-]{0,127}\s*\)$/u
const invalidXmlCharacter = /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u

function validateAttribute(tag, name, value) {
  if (!Object.hasOwn(attributesByTag, tag) ||
      (!attributesByTag[tag].has(name) && !presentationAttributes.has(name))) {
    throw new Error(`Attribute ${name} is unsupported on <${tag}>.`)
  }
  if (value === null) return

  if (value.length > 65_536 || invalidXmlCharacter.test(value)) {
    throw new Error(`Attribute ${name} is too long or contains invalid XML characters.`)
  }
  const trimmed = value.trim()
  if (paintAttributes.has(name) && !paint.test(trimmed) && !localUrl.test(trimmed)) {
    throw new Error(`${name} must be a color, none, or a local url(#id).`)
  }
  if (referenceAttributes.has(name) && trimmed !== 'none' && !localUrl.test(trimmed)) {
    throw new Error(`${name} must be none or a local url(#id).`)
  }
  if ((name === 'href' || name === 'xlink:href') && !localReference.test(trimmed)) {
    throw new Error(`${name} must reference a local #id.`)
  }
}

function assertChild(parent, child) {
  if (childrenByTag[parent]?.has(child)) return
  if ((child === 'title' || child === 'desc') && !textTags.has(parent)) return
  throw new Error(`<${child}> cannot be placed inside <${parent}>.`)
}

function inspect(document) {
  const root = document.documentElement
  const indexed = new Map()
  const missingIds = []
  let elementCount = 0

  function visit(element, depth) {
    if (depth > 32 || ++elementCount > 1000) {
      throw new Error('An SVG can contain up to 999 objects and 32 levels of nesting.')
    }

    const tag = element.localName
    if (element.namespaceURI !== svgNamespace || element.prefix || !Object.hasOwn(attributesByTag, tag)) {
      throw new Error(`Unsupported SVG element <${element.tagName}>.`)
    }

    for (const attribute of Array.from(element.attributes)) {
      const { name, value } = attribute
      if (name === 'xmlns' && value === svgNamespace) continue
      if (name === 'xmlns:xlink' && value === linkNamespace) continue
      if (name === 'id') {
        if (!idPattern.test(value)) throw new Error(`Invalid SVG ID: ${value}`)
        if (indexed.has(value)) throw new Error(`Duplicate SVG ID: ${value}`)
        indexed.set(value, element)
        continue
      }
      const expectedNamespace = name === 'xlink:href' ? linkNamespace : name === 'xml:space' ? xmlNamespace : null
      if ((attribute.namespaceURI || null) !== expectedNamespace) {
        throw new Error(`Unsupported SVG attribute namespace: ${name}`)
      }
      validateAttribute(tag, name, value)
    }

    if (element !== root && !element.hasAttribute('id')) missingIds.push(element)
    for (let child = element.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) {
        assertChild(tag, child.localName)
        visit(child, depth + 1)
        continue
      }
      if (child.nodeType === 8) continue
      if ([3, 4].includes(child.nodeType) && (textTags.has(tag) || !child.nodeValue.trim())) continue
      throw new Error(`Unsupported content inside <${tag}>.`)
    }
  }

  visit(root, 0)
  return { indexed, missingIds }
}

export function createSvg(width, height) {
  const document = new DOMImplementation().createDocument(svgNamespace, 'svg', null)
  const root = document.documentElement
  root.setAttribute('width', width)
  root.setAttribute('height', height)
  root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  return document
}

export function parseSvg(source) {
  if (/<!DOCTYPE\b|<!ENTITY\b/i.test(source)) {
    throw new Error('SVG files with a DTD or entity declarations are unsupported.')
  }
  const parser = new DOMParser({ onError: (_level, message) => { throw new Error(message) } })
  const document = parser.parseFromString(source, 'image/svg+xml')
  if (document.documentElement?.tagName !== 'svg') throw new Error('Expected a single <svg> root.')
  for (const node of Array.from(document.childNodes)) {
    if (node.nodeType === 7 && node.target !== 'xml') {
      throw new Error('SVG processing instructions are unsupported.')
    }
  }

  const { indexed, missingIds } = inspect(document)
  let nextId = 1
  for (const element of missingIds) {
    while (indexed.has(`object-${nextId}`)) nextId += 1
    const id = `object-${nextId++}`
    element.setAttribute('id', id)
    indexed.set(id, element)
  }
  serializeSvg(document)
  return document
}

function changeElement(element, { attrs = {}, text }) {
  const tag = element.localName
  for (const [name, rawValue] of Object.entries(attrs)) {
    const value = rawValue === null ? null : String(rawValue)
    validateAttribute(tag, name, value)
    const namespace = name === 'xlink:href' ? linkNamespace : name === 'xml:space' ? xmlNamespace : null
    if (value === null) {
      element.removeAttributeNS(namespace, name.split(':').at(-1))
    } else {
      element.setAttributeNS(namespace, name, value)
    }
  }
  if (text === undefined) return
  if (!textTags.has(tag)) throw new Error(`Text content is unsupported on <${tag}>.`)
  if (invalidXmlCharacter.test(text)) throw new Error('Text contains invalid XML characters.')
  element.textContent = text
}

export function applyChanges(currentDocument, operations) {
  const document = currentDocument.cloneNode(true)
  const root = document.documentElement
  let { indexed } = inspect(document)

  for (const operation of operations) {
    const { id } = operation
    if (operation.op === 'add') {
      if (indexed.has(id)) throw new Error(`ID already exists: ${id}`)
      const parent = operation.parentId ? indexed.get(operation.parentId) : root
      if (!parent) throw new Error(`Parent ID does not exist: ${operation.parentId}`)
      assertChild(parent.localName, operation.tag)

      const element = document.createElementNS(svgNamespace, operation.tag)
      element.setAttribute('id', id)
      changeElement(element, operation)
      for (const name of requiredDrawingAttributes[operation.tag] ?? []) {
        if (!element.getAttribute(name)) throw new Error(`<${operation.tag}> requires ${name}.`)
      }
      parent.appendChild(element)
      indexed.set(id, element)
      continue
    }

    const element = indexed.get(id)
    if (!element || element === root) throw new Error(`Object ID does not exist: ${id}`)
    if (operation.op === 'remove') {
      element.parentNode.removeChild(element)
    } else {
      changeElement(element, operation)
    }

    if (operation.op === 'remove' || operation.text !== undefined) {
      indexed = inspect(document).indexed
    }
  }
  inspect(document)
  serializeSvg(document)
  return document
}

export function serializeSvg(document) {
  const svg = new XMLSerializer().serializeToString(document.documentElement)
  if (Buffer.byteLength(svg) > maxSvgBytes) throw new Error('SVG exceeds the 1 MiB limit.')
  return svg
}

export function listElements(document, id, offset, limit) {
  const root = document.documentElement
  const objects = Array.from(inspect(document).indexed.values()).filter((element) => element !== root)
  const matches = id ? objects.filter((element) => element.getAttribute('id') === id) : objects
  if (id && matches.length === 0) throw new Error(`Object ID does not exist: ${id}`)
  return {
    width: root.getAttribute('width'),
    height: root.getAttribute('height'),
    viewBox: root.getAttribute('viewBox'),
    objectCount: objects.length,
    nextOffset: offset + limit < matches.length ? offset + limit : null,
    elements: matches.slice(offset, offset + limit).map((element) => ({
      id: element.getAttribute('id'),
      tag: element.localName,
      parentId: element.parentNode === root ? null : element.parentNode.getAttribute('id'),
      attrs: Object.fromEntries(Array.from(element.attributes)
        .filter((attribute) => attribute.name !== 'id')
        .map(({ name, value }) => [name, value])),
      ...(textTags.has(element.localName) ? { text: element.textContent } : {}),
    })),
  }
}

export function createRenderer(svg, fitTo) {
  const font = { defaultFontFamily: 'Arial', sansSerifFamily: 'Arial' }
  return new Resvg(svg, { font, fitTo })
}

export function renderPreview(document, maxDimension) {
  const svg = serializeSvg(document)
  let renderer = createRenderer(svg)
  const largest = Math.max(renderer.width, renderer.height)
  if (largest > maxDimension) {
    const zoom = maxDimension / largest
    if (Math.min(renderer.width, renderer.height) * zoom < 1) {
      throw new Error('The aspect ratio is too extreme for this preview size.')
    }
    renderer = createRenderer(svg, { mode: 'zoom', value: zoom })
  }
  return renderer.render()
}
