// Renders .dc.html artboards to static HTML (initial state) for Figma import.
import fs from 'node:fs';
import path from 'node:path';

const [srcDir, outDir] = process.argv.slice(2);
const VOID = new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
const RAW = new Set(['style','script']);

function parse(html) {
  const root = { tag: '#root', attrs: [], children: [] };
  const stack = [root];
  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i); i = e < 0 ? html.length : e + 3; continue; }
    if (html[i] === '<' && html[i + 1] === '/') {
      const e = html.indexOf('>', i); const name = html.slice(i + 2, e).trim().toLowerCase();
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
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
        if (name) attrs.push([name, val]);
      }
      const node = { tag: tag.toLowerCase() === '!doctype' ? '!doctype' : tag, attrs, children: [] };
      stack[stack.length - 1].children.push(node);
      const lt = tag.toLowerCase();
      if (RAW.has(lt)) { const e = html.toLowerCase().indexOf('</' + lt, j); node.children.push({ text: html.slice(j, e) }); const e2 = html.indexOf('>', e); i = e2 + 1; continue; }
      if (!selfClose && !VOID.has(lt) && lt !== '!doctype') stack.push(node);
      i = j; continue;
    }
    let e = html.indexOf('<', i + 1); if (e < 0) e = html.length;
    stack[stack.length - 1].children.push({ text: html.slice(i, e) }); i = e;
  }
  return root;
}
const find = (n, tag) => { if (n.tag === tag) return n; for (const c of n.children || []) { const f = find(c, tag); if (f) return f; } return null; };
const attr = (n, k) => (n.attrs.find((a) => a[0] === k) || [])[1];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function lookup(expr, scopes) {
  expr = expr.trim();
  if (expr === 'true') return true; if (expr === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
  if (/^'.*'$/.test(expr)) return expr.slice(1, -1);
  const parts = expr.split('.');
  for (let s = scopes.length - 1; s >= 0; s--) {
    if (parts[0] in scopes[s]) { let v = scopes[s][parts[0]]; for (const p of parts.slice(1)) v = v == null ? undefined : v[p]; return v; }
  }
  return undefined;
}
const HOLE = /\{\{([^}]*)\}\}/g;
const interp = (s, scopes) => s.replace(HOLE, (_, e) => { const v = lookup(e, scopes); return v == null ? '' : String(v); });
const whole = (s) => { const m = /^\s*\{\{([^}]*)\}\}\s*$/.exec(s || ''); return m ? m[1] : null; };

const comps = {};
function load(name) {
  if (comps[name]) return comps[name];
  const html = fs.readFileSync(path.join(srcDir, name + '.dc.html'), 'utf8');
  const doc = parse(html);
  const xdc = find(doc, 'x-dc');
  const helmet = find(xdc, 'helmet');
  const script = doc && (function f(n) { if (n.tag === 'script' && (n.attrs || []).some((a) => a[0] === 'data-dc-script')) return n; for (const c of n.children || []) { const r = f(c); if (r) return r; } return null; })(doc);
  const title = find(doc, 'title');
  comps[name] = { xdc, helmet, code: script.children[0].text, title: title ? title.children.map((c) => c.text).join('') : name };
  return comps[name];
}
function vals(name, props) {
  const { code } = load(name);
  class DCLogic { constructor(p) { this.props = p || {}; this.state = {}; } setState() {} forceUpdate() {} }
  const Component = new Function('DCLogic', 'window', code + '\nreturn Component;')(DCLogic, undefined);
  const c = new Component(props); c.props = props;
  return c.renderVals();
}
function render(nodes, scopes) {
  let out = '';
  for (const n of nodes) {
    if ('text' in n) { out += interp(n.text, scopes).replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;')).replace(/&(?![a-z#0-9]+;)/gi, '&amp;'); continue; }
    if (n.tag === 'helmet' || n.tag === 'script') continue;
    if (n.tag === 'sc-if') { if (lookup(whole(attr(n, 'value')) || 'false', scopes)) out += render(n.children, scopes); continue; }
    if (n.tag === 'sc-for') {
      const list = lookup(whole(attr(n, 'list')), scopes) || []; const as = attr(n, 'as') || 'item';
      list.forEach((it, idx) => { out += render(n.children, [...scopes, { [as]: it, $index: idx }]); }); continue;
    }
    if (n.tag === 'dc-import') {
      const name = attr(n, 'name'); const props = {};
      for (const [k, v] of n.attrs) { if (k === 'name' || k.startsWith('hint-')) continue; const w = whole(v); props[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = w ? lookup(w, scopes) : v; }
      const c = load(name); out += render(c.xdc.children, [vals(name, props)]); continue;
    }
    let a = '';
    for (const [k, v] of n.attrs) {
      if (/^on[A-Z]/.test(k) || k.startsWith('hint-') || k === 'data-locked') continue;
      if (v == null) { a += ' ' + k; continue; }
      const w = whole(v); let val = w ? lookup(w, scopes) : interp(v, scopes);
      if (w && (val === false || val == null)) { if (/^aria-/.test(k)) val = 'false'; else continue; }
      if (w && val === true && !/^aria-/.test(k)) { a += ' ' + k; continue; }
      a += ' ' + k + '="' + esc(val) + '"';
    }
    if (VOID.has(n.tag)) { out += '<' + n.tag + a + '>'; continue; }
    out += '<' + n.tag + a + '>' + render(n.children, scopes) + '</' + n.tag + '>';
  }
  return out;
}
fs.mkdirSync(outDir, { recursive: true });
const order = JSON.parse(process.argv[4]);
for (const [name, file] of order) {
  const c = load(name);
  const head = c.helmet ? c.helmet.children.map((h) => ('text' in h ? h.text : render([h], [{}]) )).join('') : '';
  const styleExtra = (function grab(n) { let s = ''; for (const ch of n.children || []) { if (ch.tag === 'style') s += '<style>' + ch.children[0].text + '</style>'; else if (ch.tag === 'link') s += render([ch], [{}]); } return s; })(c.helmet || { children: [] });
  const body = render(c.xdc.children, [vals(name, {})]);
  const doc = `<!DOCTYPE html>\n<html lang="sv">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=390">\n<title>${esc(c.title)}</title>\n${styleExtra}\n<style>html,body{margin:0;background:#ffffff}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
  fs.writeFileSync(path.join(outDir, file), doc);
  console.log('wrote', file, doc.length);
}
