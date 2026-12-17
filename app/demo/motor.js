// Motorn för demosidan.
// Den läser skärmarna från designcanvasen (.dc.html-filerna) och gör dem klickbara i en vanlig webbläsare,
// utan Claude. Du behöver inte ändra här: kör bara  python app/bygg_demo.py  efter att skärmarna ändrats.
(function () {
  'use strict';
  const SRC = window.DEMO_SRC;            // { Skärmnamn: html-text }
  const START = window.DEMO_START || 'Main';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const RAW = new Set(['style', 'script']);

  // ---------- 1. Läs html-texten till ett träd ----------
  function parse(html) {
    const root = { tag: '#root', attrs: [], children: [] };
    const stack = [root];
    let i = 0;
    while (i < html.length) {
      if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i); i = e < 0 ? html.length : e + 3; continue; }
      if (html[i] === '<' && html[i + 1] === '/') {
        const e = html.indexOf('>', i); const name = html.slice(i + 2, e).trim().toLowerCase();
        for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag.toLowerCase() === name) { stack.length = k; break; }
        i = e + 1; continue;
      }
      if (html[i] === '<' && /[a-zA-Z!]/.test(html[i + 1] || '')) {
        let j = i + 1; while (j < html.length && /[^\s>\/]/.test(html[j])) j++;
        const tag = html.slice(i + 1, j);
        const attrs = []; let selfClose = false;
        while (j < html.length) {
          while (/\s/.test(html[j])) j++;
          if (html[j] === '>') { j++; break; }
          if (html[j] === '/' && html[j + 1] === '>') { selfClose = true; j += 2; break; }
          let k = j; while (k < html.length && /[^\s=>]/.test(html[k])) k++;
          const name = html.slice(j, k); j = k; let val = null;
          if (html[j] === '=') {
            j++; const q = html[j];
            if (q === '"' || q === "'") { const e = html.indexOf(q, j + 1); val = html.slice(j + 1, e); j = e + 1; }
            else { let e = j; while (e < html.length && /[^\s>]/.test(html[e])) e++; val = html.slice(j, e); j = e; }
          }
          if (name) attrs.push([name, val == null ? null : decode(val)]);
        }
        const lt = tag.toLowerCase();
        const node = { tag: lt === '!doctype' ? '!doctype' : tag, attrs, children: [] };
        stack[stack.length - 1].children.push(node);
        if (RAW.has(lt)) { const e = html.toLowerCase().indexOf('</' + lt, j); node.children.push({ text: html.slice(j, e) }); i = html.indexOf('>', e) + 1; continue; }
        if (!selfClose && !VOID.has(lt) && lt !== '!doctype') stack.push(node);
        i = j; continue;
      }
      let e = html.indexOf('<', i + 1); if (e < 0) e = html.length;
      stack[stack.length - 1].children.push({ text: decode(html.slice(i, e)) }); i = e;
    }
    return root;
  }
  const decoder = document.createElement('textarea');
  function decode(s) { if (s.indexOf('&') < 0) return s; decoder.innerHTML = s; return decoder.value; }
  const find = (n, pred) => { if (pred(n)) return n; for (const c of n.children || []) { const f = find(c, pred); if (f) return f; } return null; };
  const attr = (n, k) => (n.attrs.find((a) => a[0] === k) || [])[1];

  // ---------- 2. Fyll i {{ hål }} ----------
  function lookup(expr, scopes) {
    expr = expr.trim();
    if (expr === 'true') return true; if (expr === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$/.test(expr)) return expr.slice(1, -1);
    const parts = expr.split('.');
    for (let s = scopes.length - 1; s >= 0; s--) {
      if (scopes[s] && parts[0] in scopes[s]) { let v = scopes[s][parts[0]]; for (const p of parts.slice(1)) v = v == null ? undefined : v[p]; return v; }
    }
    return undefined;
  }
  const HOLE = /\{\{([^}]*)\}\}/g;
  const interp = (s, scopes) => s.replace(HOLE, (_, e) => { const v = lookup(e, scopes); return v == null ? '' : String(v); });
  const whole = (s) => { const m = /^\s*\{\{([^}]*)\}\}\s*$/.exec(s || ''); return m ? m[1] : null; };

  // ---------- 3. Komponenter (en per skärm) ----------
  let dirty = false;
  class DCLogic {
    constructor(p) { this.props = p || {}; this.state = {}; }
    setState(u) { const v = typeof u === 'function' ? u(this.state, this.props) : u; this.state = Object.assign({}, this.state, v); schedule(); }
    forceUpdate() { schedule(); }
  }
  const comps = {};
  function load(name) {
    if (comps[name]) return comps[name];
    if (!SRC[name]) throw new Error('Skärmen finns inte: ' + name);
    const doc = parse(SRC[name]);
    const xdc = find(doc, (n) => n.tag === 'x-dc');
    const helmet = find(xdc, (n) => n.tag === 'helmet');
    const script = find(doc, (n) => n.tag === 'script' && (n.attrs || []).some((a) => a[0] === 'data-dc-script'));
    const Klass = new Function('DCLogic', script.children[0].text + '\nreturn Component;')(DCLogic);
    return (comps[name] = { xdc, helmet, Klass });
  }
  const insts = {};      // sparade komponenter, så att det man gjort finns kvar
  let mounted = new Set();
  function inst(key, name, props) {
    let c = insts[key];
    if (!c) { const K = load(name).Klass; c = new K(props); c.props = props; insts[key] = c; }
    c.props = props;
    return c;
  }

  // ---------- 4. Bygg en beskrivning av sidan ----------
  const EVENT = (k, tag) => {
    const n = k.slice(2);
    if (n === 'Change') return (tag === 'input' || tag === 'textarea') ? 'input' : 'change';
    if (n === 'DoubleClick') return 'dblclick';
    return n.toLowerCase();
  };
  function build(nodes, scopes, ctx, svg) {
    const out = [];
    for (const n of nodes) {
      if ('text' in n) { out.push({ t: interp(n.text, scopes) }); continue; }
      const tag = n.tag;
      if (tag === 'helmet' || tag === 'script' || tag === '!doctype') continue;
      if (tag === 'sc-if') { if (lookup(whole(attr(n, 'value')) || 'false', scopes)) out.push(...build(n.children, scopes, ctx, svg)); continue; }
      if (tag === 'sc-for') {
        const list = lookup(whole(attr(n, 'list')) || '', scopes) || []; const as = attr(n, 'as') || 'item';
        list.forEach((it, idx) => out.push(...build(n.children, [...scopes, { [as]: it, $index: idx }], ctx, svg)));
        continue;
      }
      if (tag === 'dc-import') {
        const name = attr(n, 'name'); const props = {};
        for (const [k, v] of n.attrs) { if (k === 'name' || k.startsWith('hint-')) continue; const w = whole(v); props[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = w ? lookup(w, scopes) : v; }
        const key = ctx.key + '/' + name + '#' + (ctx.n++);
        const c = inst(key, name, props); ctx.used.add(key);
        const comp = load(name); ctx.helmets.add(name);
        out.push(...build(comp.xdc.children, [c.renderVals()], { key, n: 0, used: ctx.used, helmets: ctx.helmets }, svg));
        continue;
      }
      const isSvg = svg || tag === 'svg';
      const v = { tag, a: {}, ev: {}, c: null, svg: isSvg };
      for (const [k, val] of n.attrs) {
        if (k.startsWith('hint-') || k === 'data-locked') continue;
        const w = whole(val);
        if (/^on[A-Z]/.test(k)) { const f = w ? lookup(w, scopes) : null; if (typeof f === 'function') v.ev[EVENT(k, tag)] = f; continue; }
        if (val == null) { v.a[k] = ''; continue; }
        let x = w ? lookup(w, scopes) : interp(val, scopes);
        if (w && (x === false || x == null)) { if (/^aria-/.test(k)) x = 'false'; else continue; }
        if (w && x === true && !/^aria-/.test(k)) x = '';
        v.a[k] = String(x);
      }
      v.c = build(n.children, scopes, ctx, isSvg && tag !== 'foreignObject');
      out.push(v);
    }
    return out;
  }

  // ---------- 5. Uppdatera bara det som ändrats på sidan ----------
  function create(v) {
    if (v.t !== undefined) return document.createTextNode(v.t);
    const el = v.svg ? document.createElementNS(SVGNS, v.tag) : document.createElement(v.tag);
    setAttrs(el, {}, v); setEvents(el, v.ev);
    for (const c of v.c) el.appendChild(create(c));
    return el;
  }
  function setAttrs(el, oa, v) {
    const na = v.a;
    for (const k in oa) if (!(k in na)) { el.removeAttribute(k); if (k === 'checked') el.checked = false; }
    for (const k in na) {
      if (k === 'value' && (v.tag === 'input' || v.tag === 'textarea' || v.tag === 'select')) { if (el.value !== na[k]) el.value = na[k]; continue; }
      if (k === 'checked') { el.checked = true; }
      if (oa[k] !== na[k]) { try { el.setAttribute(k, na[k]); } catch (e) { /* ogiltigt namn */ } }
    }
  }
  function setEvents(el, ev) {
    el.__h = ev; el.__l = el.__l || {};
    for (const type in ev) {
      if (el.__l[type]) continue;
      el.__l[type] = true;
      el.addEventListener(type, (e) => {
        const h = el.__h[type]; if (!h) return;
        if (type === 'wheel') e.preventDefault();
        h(e);
      }, type === 'wheel' ? { passive: false } : undefined);
    }
  }
  function patch(el, o, n) {
    if (o.t !== undefined || n.t !== undefined) {
      if (o.t !== undefined && n.t !== undefined) { if (o.t !== n.t) el.nodeValue = n.t; return; }
      el.replaceWith(create(n)); return;
    }
    if (o.tag !== n.tag || o.svg !== n.svg) { el.replaceWith(create(n)); return; }
    setAttrs(el, o.a, n); setEvents(el, n.ev);
    patchKids(el, o.c, n.c);
  }
  function patchKids(el, oc, nc) {
    const kids = Array.from(el.childNodes);
    const m = Math.min(oc.length, nc.length);
    for (let i = 0; i < m; i++) patch(kids[i], oc[i], nc[i]);
    for (let i = m; i < nc.length; i++) el.appendChild(create(nc[i]));
    for (let i = oc.length - 1; i >= m; i--) el.removeChild(kids[i]);
  }

  // ---------- 6. Visa skärmar och byt mellan dem ----------
  const stage = document.getElementById('stage');
  let current = null, old = [];
  function helmetCss(names) {
    document.querySelectorAll('[data-hm]').forEach((x) => x.remove());
    for (const name of names) {
      const h = load(name).helmet; if (!h) continue;
      for (const c of h.children) {
        if (c.tag === 'style') { const s = document.createElement('style'); s.setAttribute('data-hm', ''); s.textContent = c.children[0].text; document.head.appendChild(s); }
        if (c.tag === 'link') { const l = document.createElement('link'); l.setAttribute('data-hm', ''); for (const [k, v] of c.attrs) l.setAttribute(k, v); document.head.appendChild(l); }
      }
    }
  }
  function render() {
    dirty = false;
    const used = new Set([current]); const helmets = new Set([current]);
    const c = inst(current, current, {});
    const nodes = build(load(current).xdc.children, [c.renderVals()], { key: current, n: 0, used, helmets }, false);
    patchKids(stage, old, nodes); old = nodes;
    // Nya komponenter startas. De kan ha sparat något som andra delar av skärmen läser
    // (t.ex. kartan som säger att det är flyglarm), så då ritar vi om en gång till.
    let nya = false;
    for (const k of used) if (!mounted.has(k)) { nya = true; mounted.add(k); const x = insts[k]; if (x.componentDidMount) try { x.componentDidMount(); } catch (e) { console.error(e); } }
    if (nya) schedule();
    for (const k of [...mounted]) if (!used.has(k)) { mounted.delete(k); const x = insts[k]; if (x.componentWillUnmount) try { x.componentWillUnmount(); } catch (e) { console.error(e); } }
    if (helmets.size !== render.hs || render.cur !== current) { helmetCss(helmets); render.hs = helmets.size; render.cur = current; }
  }
  function schedule() { if (!dirty && current) { dirty = true; requestAnimationFrame(render); } }
  function show(name) {
    if (!SRC[name]) name = START;
    if (name === current) return;
    for (const k of [...mounted]) { const x = insts[k]; mounted.delete(k); if (x.componentWillUnmount) try { x.componentWillUnmount(); } catch (e) { console.error(e); } }
    stage.textContent = ''; old = [];
    current = name; render(); stage.scrollTop = 0;
  }
  // Länkar till andra skärmar (t.ex. href="Mer.dc.html") byter skärm i stället för att ladda en ny sida.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    const m = /([A-Za-z0-9_-]+)\.dc\.html/.exec(a.getAttribute('href') || '');
    if (m) { e.preventDefault(); if (m[1] !== current) location.hash = m[1]; }
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1) || START));

  // ---------- 7. Skala skärmen så att den fyller mobilen ----------
  function fit() {
    const W = 390, H = 844, vw = window.innerWidth, vh = window.innerHeight;
    let s = Math.min(vw / W, vh / H); if (vw > 700) s = Math.min(s, 1);
    stage.style.transform = 'scale(' + s + ')';
    stage.style.left = Math.round((vw - W * s) / 2) + 'px';
    stage.style.top = Math.round((vh - H * s) / 2) + 'px';
  }
  window.addEventListener('resize', fit); fit();
  show(location.hash.slice(1) || START);
})();
