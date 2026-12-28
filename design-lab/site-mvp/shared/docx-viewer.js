/* MOOWORK · 原生 OOXML (.docx) 实景 A4 页面渲染引擎
 * 直接解压并解析服务端导出的真实 .docx 字节（word/document.xml、styles.xml、numbering.xml、rels 与内嵌图片），
 * 按 Word dxa 物理尺寸（A4 794×1123px @96DPI）、段落边框、制表位（左/中/右对齐 Tab Stops）、表格与自动分页进行 1:1 渲染。
 */
(() => {
  'use strict';

  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';

  const dxaToPx = dxa => (Number(dxa) || 0) / 15; // 1 dxa = 1/20 pt, 1 pt = 96/72 px => 1/15 px
  const halfPtToPx = sz => ((Number(sz) || 0) / 2) * (96 / 72);
  const eighthPtToPx = sz => ((Number(sz) || 0) / 8) * (96 / 72);
  const emuToPx = emu => (Number(emu) || 0) / 9525;

  /* ---------- 轻量级 ZIP 中央目录解压（原生 DecompressionStream('deflate-raw')） ---------- */
  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzipDocx(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // 从尾部反向定位 End of Central Directory (0x06054b50)
    let eocd = -1;
    const minPos = Math.max(0, bytes.length - 65558);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error('无效的 .docx 文件（未找到 ZIP 目录）');

    const totalEntries = view.getUint16(eocd + 10, true);
    const cdOffset = view.getUint32(eocd + 16, true);
    const decoder = new TextDecoder('utf-8');
    const files = new Map();
    let ptr = cdOffset;

    for (let n = 0; n < totalEntries && ptr + 46 <= bytes.length; n++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOffset = view.getUint32(ptr + 42, true);
      const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/') || localOffset + 30 > bytes.length) continue;
      if (view.getUint32(localOffset, true) !== 0x04034b50) continue;
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) {
        files.set(name, slice);
      } else if (method === 8) {
        files.set(name, await inflateRaw(slice));
      }
    }
    return files;
  }

  const readXml = (files, path) => {
    const raw = files.get(path);
    if (!raw) return null;
    const text = new TextDecoder('utf-8').decode(raw);
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    return doc.querySelector('parsererror') ? null : doc;
  };

  const attr = (el, localName, ns = W_NS) => {
    if (!el) return '';
    return el.getAttributeNS(ns, localName) || el.getAttribute('w:' + localName) || el.getAttribute(localName) || '';
  };

  const directChild = (parent, localName) => {
    if (!parent) return null;
    for (const node of parent.childNodes) {
      if (node.nodeType === 1 && node.localName === localName) return node;
    }
    return null;
  };

  const directChildren = (parent, localName) => {
    const out = [];
    if (!parent) return out;
    for (const node of parent.childNodes) {
      if (node.nodeType === 1 && (!localName || node.localName === localName)) out.push(node);
    }
    return out;
  };

  function mapFontStack(ascii, eastAsia) {
    const list = [];
    const pushFont = f => {
      const clean = String(f || '').trim();
      if (!clean || clean.startsWith('+')) return;
      if (/simsun|宋体/i.test(clean)) list.push('"SimSun"', '"Songti SC"', '"STSong"');
      else if (/yahei|雅黑/i.test(clean)) list.push('"Microsoft YaHei"', '"PingFang SC"');
      else if (/dengxian|等线/i.test(clean)) list.push('"DengXian"', '"Microsoft YaHei"', '"PingFang SC"');
      else if (/kaiti|楷体/i.test(clean)) list.push('"KaiTi"', '"STKaiti"');
      else if (/heiti|黑体/i.test(clean)) list.push('"SimHei"', '"Heiti SC"');
      else list.push(`"${clean.replace(/"/g, '')}"`);
    };
    pushFont(ascii);
    pushFont(eastAsia);
    const joined = list.join(',');
    if (/Times|Georgia|SimSun|Songti/i.test(joined) && !/YaHei|Calibri|Aptos/i.test(joined)) {
      list.push('"Songti SC"', '"SimSun"', 'serif');
    } else {
      list.push('"Microsoft YaHei"', '"PingFang SC"', 'sans-serif');
    }
    return [...new Set(list)].join(', ');
  }

  function normalizeColor(val, fallback = '') {
    const clean = String(val || '').trim();
    if (!clean || clean === 'auto') return fallback;
    if (/^[0-9a-fA-F]{6}$/.test(clean)) return '#' + clean;
    return fallback;
  }

  /* ---------- 解析 styles.xml / numbering.xml / rels ---------- */
  function extractRPr(rPrEl) {
    if (!rPrEl) return {};
    const out = {};
    const rFonts = directChild(rPrEl, 'rFonts');
    if (rFonts) {
      const ascii = attr(rFonts, 'ascii') || attr(rFonts, 'hAnsi');
      const eastAsia = attr(rFonts, 'eastAsia');
      if (ascii) out.ascii = ascii;
      if (eastAsia) out.eastAsia = eastAsia;
    }
    const sz = directChild(rPrEl, 'sz') || directChild(rPrEl, 'szCs');
    if (sz && attr(sz, 'val')) out.sz = Number(attr(sz, 'val'));
    const b = directChild(rPrEl, 'b');
    if (b) out.bold = attr(b, 'val') !== '0' && attr(b, 'val') !== 'false';
    const i = directChild(rPrEl, 'i');
    if (i) out.italic = attr(i, 'val') !== '0' && attr(i, 'val') !== 'false';
    const u = directChild(rPrEl, 'u');
    if (u) {
      const uVal = attr(u, 'val');
      out.underline = uVal !== 'none';
      out.underlineVal = out.underline ? (uVal || 'single') : 'none';
      // 若子 run 显式声明 <w:u w:val="single"/> 但未写 w:color，则重置为跟随正文色（覆盖 pPr 中残留的彩色下划线）
      out.underlineColor = out.underline ? normalizeColor(attr(u, 'color')) : '';
    }
    const color = directChild(rPrEl, 'color');
    if (color && attr(color, 'val')) out.color = normalizeColor(attr(color, 'val'), '#111827');
    const shd = directChild(rPrEl, 'shd');
    if (shd && attr(shd, 'fill') && attr(shd, 'fill').toUpperCase() !== 'FFFFFF') {
      out.bg = normalizeColor(attr(shd, 'fill'));
    }
    return out;
  }

  function extractBorderSide(sideEl) {
    if (!sideEl) return null;
    const val = attr(sideEl, 'val');
    if (!val || val === 'none' || val === 'nil') return { none: true };
    const px = Math.max(1, Math.round(eighthPtToPx(attr(sideEl, 'sz') || 4) * 2) / 2);
    const style = val === 'double' ? 'double' : /dash/i.test(val) ? 'dashed' : /dot/i.test(val) ? 'dotted' : 'solid';
    const color = normalizeColor(attr(sideEl, 'color'), '#1F2937');
    const spacePx = (Number(attr(sideEl, 'space')) || 0) * (96 / 72);
    return { css: `${px}px ${style} ${color}`, spacePx };
  }

  function extractPPr(pPrEl) {
    if (!pPrEl) return {};
    const out = {};
    const pStyle = directChild(pPrEl, 'pStyle');
    if (pStyle && attr(pStyle, 'val')) out.styleId = attr(pStyle, 'val');
    const jc = directChild(pPrEl, 'jc');
    if (jc && attr(jc, 'val')) out.jc = attr(jc, 'val');
    const spacing = directChild(pPrEl, 'spacing');
    if (spacing) {
      if (attr(spacing, 'before')) out.before = Number(attr(spacing, 'before'));
      if (attr(spacing, 'after')) out.after = Number(attr(spacing, 'after'));
      if (attr(spacing, 'line')) out.line = Number(attr(spacing, 'line'));
      if (attr(spacing, 'lineRule')) out.lineRule = attr(spacing, 'lineRule');
    }
    const ind = directChild(pPrEl, 'ind');
    if (ind) {
      const left = attr(ind, 'left') || attr(ind, 'start');
      const right = attr(ind, 'right') || attr(ind, 'end');
      if (left) out.indLeft = Number(left);
      if (right) out.indRight = Number(right);
      if (attr(ind, 'hanging')) out.hanging = Number(attr(ind, 'hanging'));
      if (attr(ind, 'firstLine')) out.firstLine = Number(attr(ind, 'firstLine'));
    }
    const pBdr = directChild(pPrEl, 'pBdr');
    if (pBdr) {
      out.borders = {};
      for (const side of ['top', 'bottom', 'left', 'right']) {
        const parsed = extractBorderSide(directChild(pBdr, side));
        if (parsed) out.borders[side] = parsed;
      }
    }
    const shd = directChild(pPrEl, 'shd');
    if (shd && attr(shd, 'fill') && attr(shd, 'fill').toUpperCase() !== 'FFFFFF') {
      out.bg = normalizeColor(attr(shd, 'fill'));
    }
    const tabsEl = directChild(pPrEl, 'tabs');
    if (tabsEl) {
      out.tabs = directChildren(tabsEl, 'tab').map(t => ({
        val: attr(t, 'val') || 'left',
        pos: Number(attr(t, 'pos')) || 0,
      })).filter(t => t.val !== 'clear');
    }
    const numPr = directChild(pPrEl, 'numPr');
    if (numPr) {
      const ilvl = directChild(numPr, 'ilvl');
      const numId = directChild(numPr, 'numId');
      if (numId && attr(numId, 'val') && attr(numId, 'val') !== '0') {
        out.num = { numId: attr(numId, 'val'), ilvl: attr(ilvl, 'val') || '0' };
      }
    }
    if (directChild(pPrEl, 'pageBreakBefore')) out.pageBreakBefore = true;
    const rPr = directChild(pPrEl, 'rPr');
    if (rPr) out.rPr = extractRPr(rPr);
    return out;
  }

  function parseStyles(stylesDoc) {
    const defaults = { rPr: { sz: 20, color: '#111827' }, pPr: {} };
    const map = new Map();
    if (!stylesDoc) return { defaults, resolveStyle: () => ({ pPr: {}, rPr: {} }) };

    const docDefaults = stylesDoc.getElementsByTagNameNS(W_NS, 'docDefaults')[0];
    if (docDefaults) {
      const rDef = docDefaults.getElementsByTagNameNS(W_NS, 'rPrDefault')[0];
      const pDef = docDefaults.getElementsByTagNameNS(W_NS, 'pPrDefault')[0];
      if (rDef) Object.assign(defaults.rPr, extractRPr(directChild(rDef, 'rPr')));
      if (pDef) Object.assign(defaults.pPr, extractPPr(directChild(pDef, 'pPr')));
    }

    for (const st of stylesDoc.getElementsByTagNameNS(W_NS, 'style')) {
      const id = attr(st, 'styleId');
      if (!id) continue;
      const basedOn = directChild(st, 'basedOn');
      map.set(id, {
        basedOn: basedOn ? attr(basedOn, 'val') : '',
        pPr: extractPPr(directChild(st, 'pPr')),
        rPr: extractRPr(directChild(st, 'rPr')),
      });
    }

    const cache = new Map();
    function resolveStyle(styleId, visited = new Set()) {
      if (!styleId || !map.has(styleId) || visited.has(styleId)) return { pPr: {}, rPr: {} };
      if (cache.has(styleId)) return cache.get(styleId);
      visited.add(styleId);
      const cur = map.get(styleId);
      const base = cur.basedOn ? resolveStyle(cur.basedOn, visited) : { pPr: {}, rPr: {} };
      const merged = {
        pPr: {
          ...base.pPr,
          ...cur.pPr,
          borders: { ...(base.pPr.borders || {}), ...(cur.pPr.borders || {}) },
          tabs: cur.pPr.tabs || base.pPr.tabs,
        },
        rPr: { ...base.rPr, ...(cur.pPr.rPr || {}), ...cur.rPr },
      };
      cache.set(styleId, merged);
      return merged;
    }
    return { defaults, resolveStyle };
  }

  function parseNumbering(numDoc) {
    const abstracts = new Map();
    const nums = new Map();
    if (!numDoc) return { getBullet: () => null };

    for (const abs of numDoc.getElementsByTagNameNS(W_NS, 'abstractNum')) {
      const id = attr(abs, 'abstractNumId');
      const lvls = new Map();
      for (const lvl of directChildren(abs, 'lvl')) {
        const ilvl = attr(lvl, 'ilvl') || '0';
        const fmt = attr(directChild(lvl, 'numFmt'), 'val') || 'bullet';
        const txt = attr(directChild(lvl, 'lvlText'), 'val') || '•';
        const pPr = extractPPr(directChild(lvl, 'pPr'));
        lvls.set(ilvl, { fmt, txt, pPr });
      }
      abstracts.set(id, lvls);
    }
    for (const num of numDoc.getElementsByTagNameNS(W_NS, 'num')) {
      const numId = attr(num, 'numId');
      const absId = attr(directChild(num, 'abstractNumId'), 'val');
      if (numId && absId) nums.set(numId, absId);
    }
    const counters = new Map();
    return {
      getBullet(numId, ilvl) {
        const absId = nums.get(numId);
        const lvl = abstracts.get(absId)?.get(ilvl);
        if (!lvl) return { marker: '• ', pPr: { indLeft: 240, hanging: 180 } };
        if (lvl.fmt === 'bullet') {
          const ch = /[\uE000-\uF8FF]/u.test(lvl.txt) ? '•' : (lvl.txt || '•');
          return { marker: ch + ' ', pPr: lvl.pPr };
        }
        const key = `${numId}:${ilvl}`;
        const next = (counters.get(key) || 0) + 1;
        counters.set(key, next);
        const marker = (lvl.txt || '%1.').replace(/%\d/g, String(next)) + ' ';
        return { marker, pPr: lvl.pPr };
      },
    };
  }

  function parseRels(relsDoc, files, blobUrls) {
    const media = new Map();
    const parts = new Map();
    if (!relsDoc) return { media, parts };
    for (const rel of relsDoc.getElementsByTagName('Relationship')) {
      const id = rel.getAttribute('Id');
      let target = rel.getAttribute('Target') || '';
      if (!id || !target || rel.getAttribute('TargetMode') === 'External') continue;
      target = target.replace(/^\/+/, '');
      if (!target.startsWith('word/')) target = 'word/' + target.replace(/^\.\//, '');
      parts.set(id, target);
      if (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(target) && files.has(target)) {
        const ext = target.split('.').pop().toLowerCase();
        const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : 'image/' + ext;
        const url = URL.createObjectURL(new Blob([files.get(target)], { type: mime }));
        blobUrls.push(url);
        media.set(id, url);
      }
    }
    return { media, parts };
  }

  /* ---------- DOM 节点构建 ---------- */
  function applyRunStyle(span, rPr) {
    if (rPr.ascii || rPr.eastAsia) span.style.fontFamily = mapFontStack(rPr.ascii, rPr.eastAsia);
    if (rPr.sz) span.style.fontSize = halfPtToPx(rPr.sz).toFixed(2) + 'px';
    if (rPr.bold) span.style.fontWeight = '700';
    if (rPr.italic) span.style.fontStyle = 'italic';
    if (rPr.underline) span.style.textDecoration = 'underline';
    if (rPr.color) span.style.color = rPr.color;
    if (rPr.bg) span.style.backgroundColor = rPr.bg;
  }

  function buildDrawingNode(el, media) {
    const blip = el.getElementsByTagNameNS(A_NS, 'blip')[0] || el.getElementsByTagName('a:blip')[0];
    const embedId = blip ? (blip.getAttributeNS(R_NS, 'embed') || blip.getAttribute('r:embed')) : '';
    const vImg = !embedId ? (el.getElementsByTagName('v:imagedata')[0] || el.getElementsByTagName('imagedata')[0]) : null;
    const relId = embedId || (vImg && (vImg.getAttributeNS(R_NS, 'id') || vImg.getAttribute('r:id') || vImg.getAttribute('o:relid')));
    const src = relId ? media.get(relId) : '';
    if (!src) return null;

    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.className = 'docx-img';
    const extent = el.getElementsByTagNameNS(WP_NS, 'extent')[0] || el.getElementsByTagName('wp:extent')[0];
    if (extent) {
      const w = emuToPx(extent.getAttribute('cx'));
      const h = emuToPx(extent.getAttribute('cy'));
      if (w > 0) img.style.width = Math.min(w, 680).toFixed(1) + 'px';
      if (h > 0) img.style.height = h.toFixed(1) + 'px';
    } else {
      img.style.maxHeight = '110px';
    }
    return img;
  }

  function renderParagraph(pEl, ctx, contentWidthPx) {
    const directP = extractPPr(directChild(pEl, 'pPr'));
    const styleResolved = directP.styleId ? ctx.styles.resolveStyle(directP.styleId) : { pPr: {}, rPr: {} };
    let numInfo = null;
    const numSpec = directP.num || styleResolved.pPr.num;
    if (numSpec) numInfo = ctx.numbering.getBullet(numSpec.numId, numSpec.ilvl);

    const pPr = {
      ...ctx.styles.defaults.pPr,
      ...styleResolved.pPr,
      ...(numInfo?.pPr || {}),
      ...directP,
      borders: { ...(styleResolved.pPr.borders || {}), ...(directP.borders || {}) },
      tabs: directP.tabs || styleResolved.pPr.tabs || [],
    };
    const baseRPr = {
      ...ctx.styles.defaults.rPr,
      ...styleResolved.rPr,
      ...(directP.rPr || {}),
    };

    // 收集段落内的片段，遇到 <w:tab/> 切分到下一个制表位槽位
    const segments = [[]];
    let hasPageBreak = Boolean(pPr.pageBreakBefore);
    let hasVisibleContent = false;

    if (numInfo?.marker) {
      const markerSpan = document.createElement('span');
      markerSpan.className = 'docx-list-marker';
      applyRunStyle(markerSpan, baseRPr);
      markerSpan.textContent = numInfo.marker;
      segments[0].push(markerSpan);
      hasVisibleContent = true;
    }

    function walkInline(container, inheritedRPr = {}) {
      for (const child of container.childNodes) {
        if (child.nodeType !== 1) continue;
        if (child.localName === 'hyperlink') {
          walkInline(child, inheritedRPr);
          continue;
        }
        if (child.localName !== 'r') continue;
        const rStyleId = attr(directChild(directChild(child, 'rPr'), 'rStyle'), 'val');
        const charStyleRPr = rStyleId ? ctx.styles.resolveStyle(rStyleId).rPr : {};
        const rPr = { ...baseRPr, ...inheritedRPr, ...charStyleRPr, ...extractRPr(directChild(child, 'rPr')) };

        for (const rn of child.childNodes) {
          if (rn.nodeType !== 1) continue;
          if (rn.localName === 't') {
            const text = rn.textContent || '';
            if (!text) continue;
            const span = document.createElement('span');
            applyRunStyle(span, rPr);
            if (/\s{2,}/.test(text) || rn.getAttribute('xml:space') === 'preserve') {
              span.style.whiteSpace = 'pre-wrap';
            }
            if (rPr.underline) {
              span.dataset.underlined = '1';
              span.dataset.uColor = rPr.underlineColor || rPr.color || '#111827';
            }
            span.textContent = text;
            segments[segments.length - 1].push(span);
            if (text.trim()) hasVisibleContent = true;
          } else if (rn.localName === 'tab') {
            segments.push([]);
          } else if (rn.localName === 'br' || rn.localName === 'cr') {
            if (attr(rn, 'type') === 'page') {
              hasPageBreak = true;
            } else {
              segments[segments.length - 1].push(document.createElement('br'));
            }
          } else if (rn.localName === 'drawing' || rn.localName === 'pict') {
            const img = buildDrawingNode(rn, ctx.media);
            if (img) {
              segments[segments.length - 1].push(img);
              hasVisibleContent = true;
            }
          }
        }
      }
    }

    walkInline(pEl);

    const p = document.createElement('div');
    p.className = 'docx-p';
    // pPr/rPr 在 OOXML 中仅表示段落标记默认样式，不应把下划线直接挂在父 div 上（CSS 父级 text-decoration 无法被子 span 清除）
    applyRunStyle(p, { ...baseRPr, underline: false });

    // 对齐
    if (pPr.jc === 'center') p.style.textAlign = 'center';
    else if (pPr.jc === 'right' || pPr.jc === 'end') p.style.textAlign = 'right';
    else if (pPr.jc === 'both' || pPr.jc === 'distribute') p.style.textAlign = 'justify';

    // 段前段后与行距（校准 Word 中文单倍行距≈1.26em）
    p.style.marginTop = pPr.before ? dxaToPx(pPr.before).toFixed(1) + 'px' : '0px';
    p.style.marginBottom = (pPr.after !== undefined ? dxaToPx(pPr.after) : 2).toFixed(1) + 'px';
    if (pPr.line) {
      if (pPr.lineRule === 'exact' || pPr.lineRule === 'atLeast') {
        p.style.lineHeight = dxaToPx(pPr.line).toFixed(1) + 'px';
      } else {
        const mult = Math.max(1.14, Math.min(2.4, (pPr.line / 240) * 1.25));
        p.style.lineHeight = mult.toFixed(3);
      }
    } else {
      p.style.lineHeight = '1.34';
    }

    // 缩进与悬挂缩进
    if (pPr.indLeft) p.style.paddingLeft = dxaToPx(pPr.indLeft).toFixed(1) + 'px';
    if (pPr.indRight) p.style.paddingRight = dxaToPx(pPr.indRight).toFixed(1) + 'px';
    if (pPr.hanging) p.style.textIndent = (-dxaToPx(pPr.hanging)).toFixed(1) + 'px';
    else if (pPr.firstLine) p.style.textIndent = dxaToPx(pPr.firstLine).toFixed(1) + 'px';

    // 段落边框与底纹
    if (pPr.bg) p.style.backgroundColor = pPr.bg;
    if (pPr.borders) {
      for (const side of ['top', 'bottom', 'left', 'right']) {
        const b = pPr.borders[side];
        if (!b) continue;
        const cap = side[0].toUpperCase() + side.slice(1);
        if (b.none) {
          p.style['border' + cap] = 'none';
        } else {
          p.style['border' + cap] = b.css;
          if (b.spacePx) p.style['padding' + cap] = b.spacePx.toFixed(1) + 'px';
        }
      }
    }

    const hasBorders = pPr.borders && Object.values(pPr.borders).some(b => b && !b.none);
    if (!hasVisibleContent && segments.length === 1) {
      if (!hasBorders) {
        // Word 空行占位
        p.classList.add('docx-p-empty');
        p.innerHTML = '&nbsp;';
      }
      return { el: p, pageBreakBefore: hasPageBreak, isEmpty: !hasBorders };
    }

    // 检测 Word 模板中常见的「下划线 + 长空格」通栏横线（如「教育背景        ...        」，兼容单 run 与多 run）
    if (segments.length === 1 && segments[0].length >= 1) {
      const nodes = segments[0];
      let trailingUnderlinedSpaces = 0;
      let cutFrom = nodes.length;
      for (let idx = nodes.length - 1; idx >= 0; idx--) {
        const node = nodes[idx];
        if (node.nodeType === 1 && node.tagName === 'SPAN' && node.dataset.underlined === '1') {
          const txt = node.textContent || '';
          if (/^[\s\u00A0]+$/.test(txt)) {
            trailingUnderlinedSpaces += txt.length;
            cutFrom = idx;
            continue;
          }
          const trail = txt.match(/[\s\u00A0]{10,}$/);
          if (trail) {
            trailingUnderlinedSpaces += trail[0].length;
            node.textContent = txt.slice(0, txt.length - trail[0].length);
          }
        }
        break;
      }
      if (trailingUnderlinedSpaces >= 10 && cutFrom > 0) {
        // 用整行通栏下边框还原 Word 效果，避免多余尾随空格在浏览器中折行或被折叠消失
        const firstUnderlined = nodes.slice(0, cutFrom).find(n => n.dataset?.underlined === '1') || nodes[cutFrom];
        const lineColor = firstUnderlined?.dataset?.uColor || '#111827';
        nodes.splice(cutFrom);
        p.style.textDecoration = 'none';
        nodes.forEach(n => {
          if (n.style && n.dataset?.underlined === '1') n.style.textDecoration = 'none';
        });
        if (!p.style.borderBottom || p.style.borderBottom === 'none') {
          p.style.borderBottom = `1.5px solid ${lineColor}`;
          p.style.paddingBottom = '2px';
        }
      }
    }

    // 检测无 <w:tab/> 但用长空格（>=8 个连续空格）对齐左右两栏/三栏的行（如「中山大学        2025.9 - 至今」）
    if (segments.length === 1 && segments[0].length >= 3) {
      const nodes = segments[0];
      const splitCols = [[]];
      let foundSpacer = false;
      for (const node of nodes) {
        const isLongSpace = node.nodeType === 1 && node.tagName === 'SPAN' &&
          node.dataset.underlined !== '1' && /^[\u00A0 ]{8,}$/.test(node.textContent || '');
        if (isLongSpace) {
          foundSpacer = true;
          if (splitCols[splitCols.length - 1].length > 0) splitCols.push([]);
        } else {
          splitCols[splitCols.length - 1].push(node);
        }
      }
      while (splitCols.length && splitCols[splitCols.length - 1].length === 0) splitCols.pop();
      if (foundSpacer && splitCols.length >= 2 && splitCols.length <= 3) {
        segments.length = 0;
        splitCols.forEach(col => segments.push(col));
      }
    }

    // 悬挂缩进要点行：「• + 制表符 + 正文」。把项目符号按悬挂缩进宽度占位，
    // 让首行正文与折行都从同一左缩进开始对齐（与 Word 中项目符号后制表符的效果一致）
    const markerText = segments.length === 2 ? segments[0].map(n => n.textContent || '').join('').trim() : '';
    if (segments.length === 2 && pPr.hanging && /^[•●▪▸◆◦·\-–—]$/.test(markerText)) {
      const marker = document.createElement('span');
      marker.className = 'docx-bullet-marker';
      marker.style.display = 'inline-block';
      marker.style.width = dxaToPx(pPr.hanging).toFixed(1) + 'px';
      marker.style.whiteSpace = 'pre';
      marker.style.textIndent = '0';
      segments[0].forEach(n => marker.appendChild(n));
      p.appendChild(marker);
      segments[1].forEach(n => p.appendChild(n));
      p.classList.add('docx-p-bullet');
      return { el: p, pageBreakBefore: hasPageBreak, isEmpty: false };
    }

    // 含制表位或长空格分栏（如「学校  专业  时间」三栏对齐或「经历 · 角色    时间」两栏对齐）
    if (segments.length > 1) {
      p.classList.add('docx-p-tabs');
      const stops = pPr.tabs || [];
      if (segments.length === 2) {
        const stop = stops[0];
        const row = document.createElement('div');
        row.className = 'docx-tab-flex2';
        const leftBox = document.createElement('span');
        leftBox.className = 'docx-tab-cell docx-tab-left';
        segments[0].forEach(n => leftBox.appendChild(n));
        const rightBox = document.createElement('span');
        rightBox.className = 'docx-tab-cell';
        segments[1].forEach(n => rightBox.appendChild(n));
        if (!stop || stop.val === 'right') {
          rightBox.classList.add('docx-tab-right');
        } else if (stop.val === 'center') {
          rightBox.style.marginLeft = 'auto';
          rightBox.style.marginRight = 'auto';
        } else if (stop.pos > 0) {
          leftBox.style.minWidth = Math.min(contentWidthPx * 0.72, dxaToPx(stop.pos)).toFixed(1) + 'px';
        }
        row.append(leftBox, rightBox);
        p.appendChild(row);
      } else if (segments.length === 3) {
        const midStop = stops[0];
        const row = document.createElement('div');
        row.className = 'docx-tab-grid3';
        const c0 = document.createElement('span');
        c0.className = 'docx-tab-cell docx-tab-left';
        segments[0].forEach(n => c0.appendChild(n));
        const c1 = document.createElement('span');
        c1.className = 'docx-tab-cell docx-tab-mid';
        segments[1].forEach(n => c1.appendChild(n));
        const c2 = document.createElement('span');
        c2.className = 'docx-tab-cell docx-tab-right';
        segments[2].forEach(n => c2.appendChild(n));

        const hasMid = Boolean(c1.textContent.trim() || c1.querySelector('img'));
        const hasRight = Boolean(c2.textContent.trim() || c2.querySelector('img'));
        if (!hasMid && !hasRight) {
          row.style.gridTemplateColumns = 'minmax(0,1fr)';
          c1.style.display = 'none';
          c2.style.display = 'none';
        } else if (!hasMid && hasRight) {
          row.style.gridTemplateColumns = 'minmax(0,1fr) auto';
          c1.style.display = 'none';
        } else if (midStop && midStop.pos > 0 && contentWidthPx > 200) {
          const posPx = dxaToPx(midStop.pos);
          if (midStop.val === 'left') {
            const leftCol = Math.max(90, Math.min(contentWidthPx * 0.58, posPx));
            row.style.gridTemplateColumns = hasRight
              ? `${leftCol.toFixed(1)}px minmax(0,1fr) auto`
              : `${leftCol.toFixed(1)}px minmax(0,1fr)`;
            if (!hasRight) c2.style.display = 'none';
            c1.style.textAlign = 'left';
          } else {
            row.classList.add('docx-tab-center-anchored');
            c1.dataset.centerPx = posPx.toFixed(1);
          }
        }
        row.append(c0, c1, c2);
        p.appendChild(row);
      } else {
        const row = document.createElement('div');
        row.className = 'docx-tab-multi';
        segments.forEach((seg, idx) => {
          const cell = document.createElement('span');
          cell.className = 'docx-tab-cell' + (idx === segments.length - 1 ? ' docx-tab-right' : '');
          seg.forEach(n => cell.appendChild(n));
          row.appendChild(cell);
        });
        p.appendChild(row);
      }
    } else {
      segments[0].forEach(node => p.appendChild(node));
    }

    return { el: p, pageBreakBefore: hasPageBreak, isEmpty: false };
  }

  function renderTable(tblEl, ctx, contentWidthPx) {
    const table = document.createElement('table');
    table.className = 'docx-tbl';
    const tblPr = directChild(tblEl, 'tblPr');
    const tblGrid = directChild(tblEl, 'tblGrid');
    const gridCols = tblGrid ? directChildren(tblGrid, 'gridCol').map(c => dxaToPx(attr(c, 'w'))) : [];

    if (gridCols.length) {
      const total = gridCols.reduce((a, b) => a + b, 0) || contentWidthPx;
      const colgroup = document.createElement('colgroup');
      for (const w of gridCols) {
        const col = document.createElement('col');
        col.style.width = ((w / total) * 100).toFixed(2) + '%';
        colgroup.appendChild(col);
      }
      table.appendChild(colgroup);
    }

    let defaultCellBorders = {};
    const tblBorders = directChild(tblPr, 'tblBorders');
    if (tblBorders) {
      for (const side of ['top', 'bottom', 'left', 'right', 'insideH', 'insideV']) {
        const parsed = extractBorderSide(directChild(tblBorders, side));
        if (parsed) defaultCellBorders[side] = parsed;
      }
    }

    const tbody = document.createElement('tbody');
    const rows = directChildren(tblEl, 'tr');
    rows.forEach((trEl, rIdx) => {
      const tr = document.createElement('tr');
      const cells = directChildren(trEl, 'tc');
      cells.forEach((tcEl, cIdx) => {
        const td = document.createElement('td');
        const tcPr = directChild(tcEl, 'tcPr');
        const span = Number(attr(directChild(tcPr, 'gridSpan'), 'val') || 1);
        if (span > 1) td.colSpan = span;

        const vMerge = directChild(tcPr, 'vMerge');
        if (vMerge && !attr(vMerge, 'val')) {
          td.style.display = 'none';
        }

        const shd = directChild(tcPr, 'shd');
        if (shd && attr(shd, 'fill') && attr(shd, 'fill').toUpperCase() !== 'FFFFFF') {
          td.style.backgroundColor = normalizeColor(attr(shd, 'fill'));
        }

        const vAlign = attr(directChild(tcPr, 'vAlign'), 'val');
        td.style.verticalAlign = vAlign === 'center' ? 'middle' : vAlign === 'bottom' ? 'bottom' : 'top';

        const tcBorders = directChild(tcPr, 'tcBorders');
        const sides = {
          top: extractBorderSide(directChild(tcBorders, 'top')) || (rIdx === 0 ? defaultCellBorders.top : defaultCellBorders.insideH),
          bottom: extractBorderSide(directChild(tcBorders, 'bottom')) || (rIdx === rows.length - 1 ? defaultCellBorders.bottom : defaultCellBorders.insideH),
          left: extractBorderSide(directChild(tcBorders, 'left')) || (cIdx === 0 ? defaultCellBorders.left : defaultCellBorders.insideV),
          right: extractBorderSide(directChild(tcBorders, 'right')) || (cIdx === cells.length - 1 ? defaultCellBorders.right : defaultCellBorders.insideV),
        };
        for (const [side, b] of Object.entries(sides)) {
          const cap = side[0].toUpperCase() + side.slice(1);
          if (b && !b.none) td.style['border' + cap] = b.css;
        }

        const cellWidth = contentWidthPx / Math.max(1, cells.length);
        for (const child of tcEl.childNodes) {
          if (child.nodeType !== 1) continue;
          if (child.localName === 'p') {
            const rendered = renderParagraph(child, ctx, cellWidth);
            td.appendChild(rendered.el);
          } else if (child.localName === 'tbl') {
            td.appendChild(renderTable(child, ctx, cellWidth).el);
          }
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return { el: table, pageBreakBefore: false, isEmpty: false };
  }

  /* ---------- 自动分页与舞台自适应缩放 ---------- */
  const activeUrlMap = new WeakMap();
  const resizeObserverMap = new WeakMap();

  function revokeContainerUrls(container) {
    const prev = activeUrlMap.get(container);
    if (prev) prev.forEach(u => { try { URL.revokeObjectURL(u); } catch {} });
    activeUrlMap.set(container, []);
  }

  function fitPagesToContainer(container, viewport, stack, pageWidthPx) {
    const avail = container.clientWidth;
    if (!avail) return;
    const scale = Math.min(1.08, Math.max(0.35, avail / pageWidthPx));
    stack.style.transform = `scale(${scale.toFixed(4)})`;
    stack.style.transformOrigin = 'top left';
    viewport.style.width = (pageWidthPx * scale).toFixed(1) + 'px';
    viewport.style.height = (stack.offsetHeight * scale).toFixed(1) + 'px';
  }

  async function renderDocx(blobOrBuffer, container) {
    if (!container) return { pageCount: 1, overflow: false };
    revokeContainerUrls(container);
    const blobUrls = [];
    activeUrlMap.set(container, blobUrls);

    const buffer = blobOrBuffer instanceof ArrayBuffer
      ? blobOrBuffer
      : await blobOrBuffer.arrayBuffer();
    const files = await unzipDocx(buffer);
    const docXml = readXml(files, 'word/document.xml');
    if (!docXml) throw new Error('无法读取 Word 正文结构（word/document.xml）');

    const styles = parseStyles(readXml(files, 'word/styles.xml'));
    const numbering = parseNumbering(readXml(files, 'word/numbering.xml'));
    const { media, parts } = parseRels(readXml(files, 'word/_rels/document.xml.rels'), files, blobUrls);
    const ctx = { styles, numbering, media, parts, files };

    const body = docXml.getElementsByTagNameNS(W_NS, 'body')[0];
    const sectPr = (body && directChild(body, 'sectPr')) || docXml.getElementsByTagNameNS(W_NS, 'sectPr')[0];
    const pgSz = directChild(sectPr, 'pgSz');
    const pgMar = directChild(sectPr, 'pgMar');

    const pageWidthPx = Math.round(dxaToPx(attr(pgSz, 'w') || 11906));  // 794px
    const pageHeightPx = Math.round(dxaToPx(attr(pgSz, 'h') || 16838)); // 1123px
    const marTop = dxaToPx(attr(pgMar, 'top') || 720);
    const marBottom = dxaToPx(attr(pgMar, 'bottom') || 720);
    const marLeft = dxaToPx(attr(pgMar, 'left') || 860);
    const marRight = dxaToPx(attr(pgMar, 'right') || 860);
    const contentWidthPx = pageWidthPx - marLeft - marRight;
    const maxBodyHeightPx = pageHeightPx - marTop - marBottom;

    // 页眉与页脚（如有）
    let headerNodes = [];
    let footerNodes = [];
    if (sectPr) {
      for (const ref of directChildren(sectPr, 'headerReference')) {
        if ((attr(ref, 'type') || 'default') !== 'default') continue;
        const target = parts.get(attr(ref, 'id', R_NS) || ref.getAttribute('r:id'));
        const hDoc = target && readXml(files, target);
        const hRoot = hDoc?.documentElement;
        if (hRoot) {
          headerNodes = directChildren(hRoot).map(n =>
            n.localName === 'p' ? renderParagraph(n, ctx, contentWidthPx).el
              : n.localName === 'tbl' ? renderTable(n, ctx, contentWidthPx).el : null
          ).filter(Boolean);
        }
      }
      for (const ref of directChildren(sectPr, 'footerReference')) {
        if ((attr(ref, 'type') || 'default') !== 'default') continue;
        const target = parts.get(attr(ref, 'id', R_NS) || ref.getAttribute('r:id'));
        const fDoc = target && readXml(files, target);
        const fRoot = fDoc?.documentElement;
        if (fRoot) {
          footerNodes = directChildren(fRoot).map(n =>
            n.localName === 'p' ? renderParagraph(n, ctx, contentWidthPx).el
              : n.localName === 'tbl' ? renderTable(n, ctx, contentWidthPx).el : null
          ).filter(Boolean);
        }
      }
    }

    const blocks = [];
    for (const node of (body ? body.childNodes : [])) {
      if (node.nodeType !== 1 || node.localName === 'sectPr') continue;
      if (node.localName === 'p') blocks.push(renderParagraph(node, ctx, contentWidthPx));
      else if (node.localName === 'tbl') blocks.push(renderTable(node, ctx, contentWidthPx));
    }
    // 剥离末尾多余空白段，避免把单页撑出空白第二页
    while (blocks.length > 1 && blocks[blocks.length - 1].isEmpty) blocks.pop();

    const viewport = document.createElement('div');
    viewport.className = 'docx-viewport';
    const stack = document.createElement('div');
    stack.className = 'docx-page-stack';
    stack.style.width = pageWidthPx + 'px';
    viewport.appendChild(stack);

    container.innerHTML = '';
    container.appendChild(viewport);

    function createSheet(pageIndex) {
      const sheet = document.createElement('article');
      sheet.className = 'docx-sheet';
      sheet.style.width = pageWidthPx + 'px';
      sheet.style.minHeight = pageHeightPx + 'px';
      sheet.style.padding = `${marTop.toFixed(1)}px ${marRight.toFixed(1)}px ${marBottom.toFixed(1)}px ${marLeft.toFixed(1)}px`;

      if (headerNodes.length) {
        const hdr = document.createElement('header');
        hdr.className = 'docx-running-header';
        headerNodes.forEach(n => hdr.appendChild(n.cloneNode(true)));
        sheet.appendChild(hdr);
      }

      const inner = document.createElement('div');
      inner.className = 'docx-sheet-body';
      sheet.appendChild(inner);

      if (footerNodes.length) {
        const ftr = document.createElement('footer');
        ftr.className = 'docx-running-footer';
        footerNodes.forEach(n => ftr.appendChild(n.cloneNode(true)));
        sheet.appendChild(ftr);
      }

      const badge = document.createElement('span');
      badge.className = 'docx-page-badge';
      badge.dataset.pageNum = String(pageIndex);
      sheet.appendChild(badge);

      stack.appendChild(sheet);
      return { sheet, inner, badge };
    }

    // 真实高度逐块测量分页（与 Word 页边距一致）
    const pages = [createSheet(1)];
    let cur = pages[0];
    const limitPx = maxBodyHeightPx + 4; // 允许 4px 亚像素浮动容差

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.pageBreakBefore && cur.inner.childNodes.length > 0) {
        cur = createSheet(pages.length + 1);
        pages.push(cur);
      }
      cur.inner.appendChild(blk.el);
      if (cur.inner.childNodes.length > 1 && cur.inner.offsetHeight > limitPx) {
        cur.inner.removeChild(blk.el);
        cur = createSheet(pages.length + 1);
        pages.push(cur);
        cur.inner.appendChild(blk.el);
      }
    }

    const pageCount = pages.length;
    pages.forEach((pg, idx) => {
      pg.badge.textContent = pageCount > 1
        ? `第 ${idx + 1} / ${pageCount} 页${idx >= 1 ? ' · 超出一页 A4' : ''}`
        : 'A4 · 第 1 / 1 页（与导出 Word 一致）';
      if (idx >= 1) pg.sheet.classList.add('is-overflow-page');
    });

    fitPagesToContainer(container, viewport, stack, pageWidthPx);

    let ro = resizeObserverMap.get(container);
    if (ro) ro.disconnect();
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => fitPagesToContainer(container, viewport, stack, pageWidthPx));
      ro.observe(container);
      resizeObserverMap.set(container, ro);
    }

    return { pageCount, overflow: pageCount > 1 };
  }

  window.DocxViewer = { renderDocx };
})();
