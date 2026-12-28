var ProjectMaterials = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x2) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x2, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x2)(function(x2) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x2 + '" is not supported');
  });
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../../../../Desktop/career-radar/project-material-readers.mjs
  var project_material_readers_exports = {};
  __export(project_material_readers_exports, {
    exportProject: () => exportProject,
    readMaterials: () => readMaterials,
    readPublicGithub: () => readPublicGithub,
    readResumeSnapshot: () => readResumeSnapshot
  });

  // ../../../../Desktop/career-radar/node_modules/fflate/esm/browser.js
  var u8 = Uint8Array;
  var u16 = Uint16Array;
  var i32 = Int32Array;
  var fleb = new u8([
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    2,
    2,
    2,
    2,
    3,
    3,
    3,
    3,
    4,
    4,
    4,
    4,
    5,
    5,
    5,
    5,
    0,
    /* unused */
    0,
    0,
    /* impossible */
    0
  ]);
  var fdeb = new u8([
    0,
    0,
    0,
    0,
    1,
    1,
    2,
    2,
    3,
    3,
    4,
    4,
    5,
    5,
    6,
    6,
    7,
    7,
    8,
    8,
    9,
    9,
    10,
    10,
    11,
    11,
    12,
    12,
    13,
    13,
    /* unused */
    0,
    0
  ]);
  var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
  var freb = function(eb, start) {
    var b = new u16(31);
    for (var i2 = 0; i2 < 31; ++i2) {
      b[i2] = start += 1 << eb[i2 - 1];
    }
    var r = new i32(b[30]);
    for (var i2 = 1; i2 < 30; ++i2) {
      for (var j = b[i2]; j < b[i2 + 1]; ++j) {
        r[j] = j - b[i2] << 5 | i2;
      }
    }
    return { b, r };
  };
  var _a = freb(fleb, 2);
  var fl = _a.b;
  var revfl = _a.r;
  fl[28] = 258, revfl[258] = 28;
  var _b = freb(fdeb, 0);
  var fd = _b.b;
  var revfd = _b.r;
  var rev = new u16(32768);
  for (i = 0; i < 32768; ++i) {
    x = (i & 43690) >> 1 | (i & 21845) << 1;
    x = (x & 52428) >> 2 | (x & 13107) << 2;
    x = (x & 61680) >> 4 | (x & 3855) << 4;
    rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
  }
  var x;
  var i;
  var hMap = (function(cd, mb, r) {
    var s = cd.length;
    var i2 = 0;
    var l = new u16(mb);
    for (; i2 < s; ++i2) {
      if (cd[i2])
        ++l[cd[i2] - 1];
    }
    var le = new u16(mb);
    for (i2 = 1; i2 < mb; ++i2) {
      le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
    }
    var co;
    if (r) {
      co = new u16(1 << mb);
      var rvb = 15 - mb;
      for (i2 = 0; i2 < s; ++i2) {
        if (cd[i2]) {
          var sv = i2 << 4 | cd[i2];
          var r_1 = mb - cd[i2];
          var v = le[cd[i2] - 1]++ << r_1;
          for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
            co[rev[v] >> rvb] = sv;
          }
        }
      }
    } else {
      co = new u16(s);
      for (i2 = 0; i2 < s; ++i2) {
        if (cd[i2]) {
          co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
        }
      }
    }
    return co;
  });
  var flt = new u8(288);
  for (i = 0; i < 144; ++i)
    flt[i] = 8;
  var i;
  for (i = 144; i < 256; ++i)
    flt[i] = 9;
  var i;
  for (i = 256; i < 280; ++i)
    flt[i] = 7;
  var i;
  for (i = 280; i < 288; ++i)
    flt[i] = 8;
  var i;
  var fdt = new u8(32);
  for (i = 0; i < 32; ++i)
    fdt[i] = 5;
  var i;
  var flm = /* @__PURE__ */ hMap(flt, 9, 0);
  var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
  var fdm = /* @__PURE__ */ hMap(fdt, 5, 0);
  var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
  var max = function(a) {
    var m = a[0];
    for (var i2 = 1; i2 < a.length; ++i2) {
      if (a[i2] > m)
        m = a[i2];
    }
    return m;
  };
  var bits = function(d, p, m) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
  };
  var bits16 = function(d, p) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
  };
  var shft = function(p) {
    return (p + 7) / 8 | 0;
  };
  var slc = function(v, s, e) {
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v.length)
      e = v.length;
    return new u8(v.subarray(s, e));
  };
  var ec = [
    "unexpected EOF",
    "invalid block type",
    "invalid length/literal",
    "invalid distance",
    "stream finished",
    "no stream handler",
    ,
    // determined by compression function
    "no callback",
    "invalid UTF-8 data",
    "extra field too long",
    "date not in range 1980-2099",
    "filename too long",
    "stream finishing",
    "invalid zip data"
    // determined by unknown compression method
  ];
  var err = function(ind, msg, nt) {
    var e = new Error(msg || ec[ind]);
    e.code = ind;
    if (Error.captureStackTrace)
      Error.captureStackTrace(e, err);
    if (!nt)
      throw e;
    return e;
  };
  var inflt = function(dat, st, buf, dict) {
    var sl = dat.length, dl = dict ? dict.length : 0;
    if (!sl || st.f && !st.l)
      return buf || new u8(0);
    var noBuf = !buf;
    var resize = noBuf || st.i != 2;
    var noSt = st.i;
    if (noBuf)
      buf = new u8(sl * 3);
    var cbuf = function(l2) {
      var bl = buf.length;
      if (l2 > bl) {
        var nbuf = new u8(Math.max(bl * 2, l2));
        nbuf.set(buf);
        buf = nbuf;
      }
    };
    var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
    var tbts = sl * 8;
    do {
      if (!lm) {
        final = bits(dat, pos, 1);
        var type = bits(dat, pos + 1, 3);
        pos += 3;
        if (!type) {
          var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
          if (t > sl) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + l);
          buf.set(dat.subarray(s, t), bt);
          st.b = bt += l, st.p = pos = t * 8, st.f = final;
          continue;
        } else if (type == 1)
          lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
        else if (type == 2) {
          var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
          var tl = hLit + bits(dat, pos + 5, 31) + 1;
          pos += 14;
          var ldt = new u8(tl);
          var clt = new u8(19);
          for (var i2 = 0; i2 < hcLen; ++i2) {
            clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
          }
          pos += hcLen * 3;
          var clb = max(clt), clbmsk = (1 << clb) - 1;
          var clm = hMap(clt, clb, 1);
          for (var i2 = 0; i2 < tl; ) {
            var r = clm[bits(dat, pos, clbmsk)];
            pos += r & 15;
            var s = r >> 4;
            if (s < 16) {
              ldt[i2++] = s;
            } else {
              var c = 0, n = 0;
              if (s == 16)
                n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
              else if (s == 17)
                n = 3 + bits(dat, pos, 7), pos += 3;
              else if (s == 18)
                n = 11 + bits(dat, pos, 127), pos += 7;
              while (n--)
                ldt[i2++] = c;
            }
          }
          var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
          lbt = max(lt);
          dbt = max(dt);
          lm = hMap(lt, lbt, 1);
          dm = hMap(dt, dbt, 1);
        } else
          err(1);
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
      }
      if (resize)
        cbuf(bt + 131072);
      var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
      var lpos = pos;
      for (; ; lpos = pos) {
        var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
        pos += c & 15;
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (!c)
          err(2);
        if (sym < 256)
          buf[bt++] = sym;
        else if (sym == 256) {
          lpos = pos, lm = null;
          break;
        } else {
          var add = sym - 254;
          if (sym > 264) {
            var i2 = sym - 257, b = fleb[i2];
            add = bits(dat, pos, (1 << b) - 1) + fl[i2];
            pos += b;
          }
          var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
          if (!d)
            err(3);
          pos += d & 15;
          var dt = fd[dsym];
          if (dsym > 3) {
            var b = fdeb[dsym];
            dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
          }
          if (pos > tbts) {
            if (noSt)
              err(0);
            break;
          }
          if (resize)
            cbuf(bt + 131072);
          var end = bt + add;
          if (bt < dt) {
            var shift = dl - dt, dend = Math.min(dt, end);
            if (shift + bt < 0)
              err(3);
            for (; bt < dend; ++bt)
              buf[bt] = dict[shift + bt];
          }
          for (; bt < end; ++bt)
            buf[bt] = buf[bt - dt];
        }
      }
      st.l = lm, st.p = lpos, st.b = bt, st.f = final;
      if (lm)
        final = 1, st.m = lbt, st.d = dm, st.n = dbt;
    } while (!final);
    return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
  };
  var wbits = function(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
  };
  var wbits16 = function(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
    d[o + 2] |= v >> 16;
  };
  var hTree = function(d, mb) {
    var t = [];
    for (var i2 = 0; i2 < d.length; ++i2) {
      if (d[i2])
        t.push({ s: i2, f: d[i2] });
    }
    var s = t.length;
    var t2 = t.slice();
    if (!s)
      return { t: et, l: 0 };
    if (s == 1) {
      var v = new u8(t[0].s + 1);
      v[t[0].s] = 1;
      return { t: v, l: 1 };
    }
    t.sort(function(a, b) {
      return a.f - b.f;
    });
    t.push({ s: -1, f: 25001 });
    var l = t[0], r = t[1], i0 = 0, i1 = 1, i22 = 2;
    t[0] = { s: -1, f: l.f + r.f, l, r };
    while (i1 != s - 1) {
      l = t[t[i0].f < t[i22].f ? i0++ : i22++];
      r = t[i0 != i1 && t[i0].f < t[i22].f ? i0++ : i22++];
      t[i1++] = { s: -1, f: l.f + r.f, l, r };
    }
    var maxSym = t2[0].s;
    for (var i2 = 1; i2 < s; ++i2) {
      if (t2[i2].s > maxSym)
        maxSym = t2[i2].s;
    }
    var tr = new u16(maxSym + 1);
    var mbt = ln(t[i1 - 1], tr, 0);
    if (mbt > mb) {
      var i2 = 0, dt = 0;
      var lft = mbt - mb, cst = 1 << lft;
      t2.sort(function(a, b) {
        return tr[b.s] - tr[a.s] || a.f - b.f;
      });
      for (; i2 < s; ++i2) {
        var i2_1 = t2[i2].s;
        if (tr[i2_1] > mb) {
          dt += cst - (1 << mbt - tr[i2_1]);
          tr[i2_1] = mb;
        } else
          break;
      }
      dt >>= lft;
      while (dt > 0) {
        var i2_2 = t2[i2].s;
        if (tr[i2_2] < mb)
          dt -= 1 << mb - tr[i2_2]++ - 1;
        else
          ++i2;
      }
      for (; i2 >= 0 && dt; --i2) {
        var i2_3 = t2[i2].s;
        if (tr[i2_3] == mb) {
          --tr[i2_3];
          ++dt;
        }
      }
      mbt = mb;
    }
    return { t: new u8(tr), l: mbt };
  };
  var ln = function(n, l, d) {
    return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
  };
  var lc = function(c) {
    var s = c.length;
    while (s && !c[--s])
      ;
    var cl = new u16(++s);
    var cli = 0, cln = c[0], cls = 1;
    var w = function(v) {
      cl[cli++] = v;
    };
    for (var i2 = 1; i2 <= s; ++i2) {
      if (c[i2] == cln && i2 != s)
        ++cls;
      else {
        if (!cln && cls > 2) {
          for (; cls > 138; cls -= 138)
            w(32754);
          if (cls > 2) {
            w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
            cls = 0;
          }
        } else if (cls > 3) {
          w(cln), --cls;
          for (; cls > 6; cls -= 6)
            w(8304);
          if (cls > 2)
            w(cls - 3 << 5 | 8208), cls = 0;
        }
        while (cls--)
          w(cln);
        cls = 1;
        cln = c[i2];
      }
    }
    return { c: cl.subarray(0, cli), n: s };
  };
  var clen = function(cf, cl) {
    var l = 0;
    for (var i2 = 0; i2 < cl.length; ++i2)
      l += cf[i2] * cl[i2];
    return l;
  };
  var wfblk = function(out, pos, dat) {
    var s = dat.length;
    var o = shft(pos + 2);
    out[o] = s & 255;
    out[o + 1] = s >> 8;
    out[o + 2] = out[o] ^ 255;
    out[o + 3] = out[o + 1] ^ 255;
    for (var i2 = 0; i2 < s; ++i2)
      out[o + i2 + 4] = dat[i2];
    return (o + 4 + s) * 8;
  };
  var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
    wbits(out, p++, final);
    ++lf[256];
    var _a2 = hTree(lf, 15), dlt = _a2.t, mlb = _a2.l;
    var _b2 = hTree(df, 15), ddt = _b2.t, mdb = _b2.l;
    var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
    var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
    var lcfreq = new u16(19);
    for (var i2 = 0; i2 < lclt.length; ++i2)
      ++lcfreq[lclt[i2] & 31];
    for (var i2 = 0; i2 < lcdt.length; ++i2)
      ++lcfreq[lcdt[i2] & 31];
    var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
    var nlcc = 19;
    for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc)
      ;
    var flen = bl + 5 << 3;
    var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
    var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
    if (bs >= 0 && flen <= ftlen && flen <= dtlen)
      return wfblk(out, p, dat.subarray(bs, bs + bl));
    var lm, ll, dm, dl;
    wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
    if (dtlen < ftlen) {
      lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
      var llm = hMap(lct, mlcb, 0);
      wbits(out, p, nlc - 257);
      wbits(out, p + 5, ndc - 1);
      wbits(out, p + 10, nlcc - 4);
      p += 14;
      for (var i2 = 0; i2 < nlcc; ++i2)
        wbits(out, p + 3 * i2, lct[clim[i2]]);
      p += 3 * nlcc;
      var lcts = [lclt, lcdt];
      for (var it = 0; it < 2; ++it) {
        var clct = lcts[it];
        for (var i2 = 0; i2 < clct.length; ++i2) {
          var len = clct[i2] & 31;
          wbits(out, p, llm[len]), p += lct[len];
          if (len > 15)
            wbits(out, p, clct[i2] >> 5 & 127), p += clct[i2] >> 12;
        }
      }
    } else {
      lm = flm, ll = flt, dm = fdm, dl = fdt;
    }
    for (var i2 = 0; i2 < li; ++i2) {
      var sym = syms[i2];
      if (sym > 255) {
        var len = sym >> 18 & 31;
        wbits16(out, p, lm[len + 257]), p += ll[len + 257];
        if (len > 7)
          wbits(out, p, sym >> 23 & 31), p += fleb[len];
        var dst = sym & 31;
        wbits16(out, p, dm[dst]), p += dl[dst];
        if (dst > 3)
          wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
      } else {
        wbits16(out, p, lm[sym]), p += ll[sym];
      }
    }
    wbits16(out, p, lm[256]);
    return p + ll[256];
  };
  var deo = /* @__PURE__ */ new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
  var et = /* @__PURE__ */ new u8(0);
  var dflt = function(dat, lvl, plvl, pre, post, st) {
    var s = st.z || dat.length;
    var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
    var w = o.subarray(pre, o.length - post);
    var lst = st.l;
    var pos = (st.r || 0) & 7;
    if (lvl) {
      if (pos)
        w[0] = st.r >> 3;
      var opt = deo[lvl - 1];
      var n = opt >> 13, c = opt & 8191;
      var msk_1 = (1 << plvl) - 1;
      var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
      var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
      var hsh = function(i3) {
        return (dat[i3] ^ dat[i3 + 1] << bs1_1 ^ dat[i3 + 2] << bs2_1) & msk_1;
      };
      var syms = new i32(25e3);
      var lf = new u16(288), df = new u16(32);
      var lc_1 = 0, eb = 0, i2 = st.i || 0, li = 0, wi = st.w || 0, bs = 0;
      for (; i2 + 2 < s; ++i2) {
        var hv = hsh(i2);
        var imod = i2 & 32767, pimod = head[hv];
        prev[imod] = pimod;
        head[hv] = imod;
        if (wi <= i2) {
          var rem = s - i2;
          if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
            pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i2 - bs, pos);
            li = lc_1 = eb = 0, bs = i2;
            for (var j = 0; j < 286; ++j)
              lf[j] = 0;
            for (var j = 0; j < 30; ++j)
              df[j] = 0;
          }
          var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
          if (rem > 2 && hv == hsh(i2 - dif)) {
            var maxn = Math.min(n, rem) - 1;
            var maxd = Math.min(32767, i2);
            var ml = Math.min(258, rem);
            while (dif <= maxd && --ch_1 && imod != pimod) {
              if (dat[i2 + l] == dat[i2 + l - dif]) {
                var nl = 0;
                for (; nl < ml && dat[i2 + nl] == dat[i2 + nl - dif]; ++nl)
                  ;
                if (nl > l) {
                  l = nl, d = dif;
                  if (nl > maxn)
                    break;
                  var mmd = Math.min(dif, nl - 2);
                  var md2 = 0;
                  for (var j = 0; j < mmd; ++j) {
                    var ti = i2 - dif + j & 32767;
                    var pti = prev[ti];
                    var cd = ti - pti & 32767;
                    if (cd > md2)
                      md2 = cd, pimod = ti;
                  }
                }
              }
              imod = pimod, pimod = prev[imod];
              dif += imod - pimod & 32767;
            }
          }
          if (d) {
            syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
            var lin = revfl[l] & 31, din = revfd[d] & 31;
            eb += fleb[lin] + fdeb[din];
            ++lf[257 + lin];
            ++df[din];
            wi = i2 + l;
            ++lc_1;
          } else {
            syms[li++] = dat[i2];
            ++lf[dat[i2]];
          }
        }
      }
      for (i2 = Math.max(i2, wi); i2 < s; ++i2) {
        syms[li++] = dat[i2];
        ++lf[dat[i2]];
      }
      pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i2 - bs, pos);
      if (!lst) {
        st.r = pos & 7 | w[pos / 8 | 0] << 3;
        pos -= 7;
        st.h = head, st.p = prev, st.i = i2, st.w = wi;
      }
    } else {
      for (var i2 = st.w || 0; i2 < s + lst; i2 += 65535) {
        var e = i2 + 65535;
        if (e >= s) {
          w[pos / 8 | 0] = lst;
          e = s;
        }
        pos = wfblk(w, pos + 1, dat.subarray(i2, e));
      }
      st.i = s;
    }
    return slc(o, 0, pre + shft(pos) + post);
  };
  var crct = /* @__PURE__ */ (function() {
    var t = new Int32Array(256);
    for (var i2 = 0; i2 < 256; ++i2) {
      var c = i2, k = 9;
      while (--k)
        c = (c & 1 && -306674912) ^ c >>> 1;
      t[i2] = c;
    }
    return t;
  })();
  var crc = function() {
    var c = -1;
    return {
      p: function(d) {
        var cr = c;
        for (var i2 = 0; i2 < d.length; ++i2)
          cr = crct[cr & 255 ^ d[i2]] ^ cr >>> 8;
        c = cr;
      },
      d: function() {
        return ~c;
      }
    };
  };
  var dopt = function(dat, opt, pre, post, st) {
    if (!st) {
      st = { l: 1 };
      if (opt.dictionary) {
        var dict = opt.dictionary.subarray(-32768);
        var newDat = new u8(dict.length + dat.length);
        newDat.set(dict);
        newDat.set(dat, dict.length);
        dat = newDat;
        st.w = dict.length;
      }
    }
    return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
  };
  var mrg = function(a, b) {
    var o = {};
    for (var k in a)
      o[k] = a[k];
    for (var k in b)
      o[k] = b[k];
    return o;
  };
  var b2 = function(d, b) {
    return d[b] | d[b + 1] << 8;
  };
  var b4 = function(d, b) {
    return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
  };
  var b8 = function(d, b) {
    return b4(d, b) + b4(d, b + 4) * 4294967296;
  };
  var wbytes = function(d, b, v) {
    for (; v; ++b)
      d[b] = v, v >>>= 8;
  };
  function deflateSync(data, opts) {
    return dopt(data, opts || {}, 0, 0);
  }
  function inflateSync(data, opts) {
    return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
  }
  var fltn = function(d, p, t, o) {
    for (var k in d) {
      var val = d[k], n = p + k, op = o;
      if (Array.isArray(val))
        op = mrg(o, val[1]), val = val[0];
      if (ArrayBuffer.isView(val))
        t[n] = [val, op];
      else {
        t[n += "/"] = [new u8(0), op];
        fltn(val, n, t, o);
      }
    }
  };
  var te = typeof TextEncoder != "undefined" && /* @__PURE__ */ new TextEncoder();
  var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
  var tds = 0;
  try {
    td.decode(et, { stream: true });
    tds = 1;
  } catch (e) {
  }
  var dutf8 = function(d) {
    for (var r = "", i2 = 0; ; ) {
      var c = d[i2++];
      var eb = (c > 127) + (c > 223) + (c > 239);
      if (i2 + eb > d.length)
        return { s: r, r: slc(d, i2 - 1) };
      if (!eb)
        r += String.fromCharCode(c);
      else if (eb == 3) {
        c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
      } else if (eb & 1)
        r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);
      else
        r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
    }
  };
  function strToU8(str, latin1) {
    if (latin1) {
      var ar_1 = new u8(str.length);
      for (var i2 = 0; i2 < str.length; ++i2)
        ar_1[i2] = str.charCodeAt(i2);
      return ar_1;
    }
    if (te)
      return te.encode(str);
    var l = str.length;
    var ar = new u8(str.length + (str.length >> 1));
    var ai = 0;
    var w = function(v) {
      ar[ai++] = v;
    };
    for (var i2 = 0; i2 < l; ++i2) {
      if (ai + 5 > ar.length) {
        var n = new u8(ai + 8 + (l - i2 << 1));
        n.set(ar);
        ar = n;
      }
      var c = str.charCodeAt(i2);
      if (c < 128 || latin1)
        w(c);
      else if (c < 2048)
        w(192 | c >> 6), w(128 | c & 63);
      else if (c > 55295 && c < 57344)
        c = 65536 + (c & 1023 << 10) | str.charCodeAt(++i2) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
      else
        w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
    }
    return slc(ar, 0, ai);
  }
  function strFromU8(dat, latin1) {
    if (latin1) {
      var r = "";
      for (var i2 = 0; i2 < dat.length; i2 += 16384)
        r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
      return r;
    } else if (td) {
      return td.decode(dat);
    } else {
      var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
      if (r.length)
        err(8);
      return s;
    }
  }
  var slzh = function(d, b) {
    return b + 30 + b2(d, b + 26) + b2(d, b + 28);
  };
  var zh = function(d, b, z) {
    var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl;
    var _a2 = z64hs(d, es, efl, z, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a2[0], su = _a2[1], off = _a2[2];
    return [b2(d, b + 10), sc, su, fn, es + efl + b2(d, b + 32), off];
  };
  var z64hs = function(d, b, l, z, sc, su, off) {
    var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
    var nf = nsc + nsu + noff;
    if (z && nf) {
      for (; b + 4 < e; b += 4 + b2(d, b + 2)) {
        if (b2(d, b) == 1) {
          return [
            nsc ? b8(d, b + 4 + 8 * nsu) : sc,
            nsu ? b8(d, b + 4) : su,
            noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
            1
          ];
        }
      }
      if (z < 2)
        err(13);
    }
    return [sc, su, off, 0];
  };
  var exfl = function(ex) {
    var le = 0;
    if (ex) {
      for (var k in ex) {
        var l = ex[k].length;
        if (l > 65535)
          err(9);
        le += l + 4;
      }
    }
    return le;
  };
  var wzh = function(d, b, f, fn, u, c, ce, co) {
    var fl2 = fn.length, ex = f.extra, col = co && co.length;
    var exl = exfl(ex);
    wbytes(d, b, ce != null ? 33639248 : 67324752), b += 4;
    if (ce != null)
      d[b++] = 20, d[b++] = f.os;
    d[b] = 20, b += 2;
    d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
    d[b++] = f.compression & 255, d[b++] = f.compression >> 8;
    var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
    if (y < 0 || y > 119)
      err(10);
    wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
    if (c != -1) {
      wbytes(d, b, f.crc);
      wbytes(d, b + 4, c < 0 ? -c - 2 : c);
      wbytes(d, b + 8, f.size);
    }
    wbytes(d, b + 12, fl2);
    wbytes(d, b + 14, exl), b += 16;
    if (ce != null) {
      wbytes(d, b, col);
      wbytes(d, b + 6, f.attrs);
      wbytes(d, b + 10, ce), b += 14;
    }
    d.set(fn, b);
    b += fl2;
    if (exl) {
      for (var k in ex) {
        var exf = ex[k], l = exf.length;
        wbytes(d, b, +k);
        wbytes(d, b + 2, l);
        d.set(exf, b + 4), b += 4 + l;
      }
    }
    if (col)
      d.set(co, b), b += col;
    return b;
  };
  var wzf = function(o, b, c, d, e) {
    wbytes(o, b, 101010256);
    wbytes(o, b + 8, c);
    wbytes(o, b + 10, c);
    wbytes(o, b + 12, d);
    wbytes(o, b + 16, e);
  };
  function zipSync(data, opts) {
    if (!opts)
      opts = {};
    var r = {};
    var files = [];
    fltn(data, "", r, opts);
    var o = 0;
    var tot = 0;
    for (var fn in r) {
      var _a2 = r[fn], file = _a2[0], p = _a2[1];
      var compression = p.level == 0 ? 0 : 8;
      var f = strToU8(fn), s = f.length;
      var com = p.comment, m = com && strToU8(com), ms = m && m.length;
      var exl = exfl(p.extra);
      if (s > 65535)
        err(11);
      var d = compression ? deflateSync(file, p) : file, l = d.length;
      var c = crc();
      c.p(file);
      files.push(mrg(p, {
        size: file.length,
        crc: c.d(),
        c: d,
        f,
        m,
        u: s != fn.length || m && com.length != ms,
        o,
        compression
      }));
      o += 30 + s + exl + l;
      tot += 76 + 2 * (s + exl) + (ms || 0) + l;
    }
    var out = new u8(tot + 22), oe = o, cdl = tot - o;
    for (var i2 = 0; i2 < files.length; ++i2) {
      var f = files[i2];
      wzh(out, f.o, f, f.f, f.u, f.c.length);
      var badd = 30 + f.f.length + exfl(f.extra);
      out.set(f.c, f.o + badd);
      wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m), o += 16 + badd + (f.m ? f.m.length : 0);
    }
    wzf(out, o, files.length, cdl, oe);
    return out;
  }
  function unzipSync(data, opts) {
    var files = {};
    var e = data.length - 22;
    for (; b4(data, e) != 101010256; --e) {
      if (!e || data.length - e > 65558)
        err(13);
    }
    ;
    var c = b2(data, e + 8);
    if (!c)
      return {};
    var o = b4(data, e + 16);
    var z = b4(data, e - 20) == 117853008;
    if (z) {
      var ze = b4(data, e - 12);
      z = b4(data, ze) == 101075792;
      if (z) {
        c = b4(data, ze + 32);
        o = b4(data, ze + 48);
      }
    }
    var fltr = opts && opts.filter;
    for (var i2 = 0; i2 < c; ++i2) {
      var _a2 = zh(data, o, z), c_2 = _a2[0], sc = _a2[1], su = _a2[2], fn = _a2[3], no = _a2[4], off = _a2[5], b = slzh(data, off);
      o = no;
      if (!fltr || fltr({
        name: fn,
        size: sc,
        originalSize: su,
        compression: c_2
      })) {
        if (!c_2)
          files[fn] = slc(data, b, b + sc);
        else if (c_2 == 8)
          files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
        else
          err(14, "unknown compression type " + c_2);
      }
    }
    return files;
  }

  // ../../../../Desktop/career-radar/resume-pdf-sync.mjs
  var educationHeading = /^(?:教育(?:背景|经历|与课程|情况)?|学业背景|education(?:albackground)?)[：:]?$/i;
  var projectHeading = /^(?:(?:项目|科研项目|课程项目|技术项目)(?:经历|经验)?|项目(?:与|及|和|[／/])?(?:竞赛|比赛|实习|实践|校园|科研)(?:经历|经验)?|(?:研究|实践|科研)(?:与|及|和|[／/])(?:实习|实践|研究|科研)(?:经历|经验)|(?:研究|实践|实训)(?:经历|经验)|科研经历|(?:主要|个人|重要|相关)经历|projects?(?:&competitions?)?|projectexperiences?|researchprojects?)[：:]?$/i;
  var competitionHeading = /^(?:(?:比赛|竞赛|参赛)(?:经历|经验)?|competitions?|competitionexperience)[：:]?$/i;
  var internshipHeading = /^(?:(?:实习|工作|社会实践|实践)(?:经历|经验)?|experiences?|internships?|internship(?:experience)?|workexperience|professionalexperience)[：:]?$/i;
  var campusHeading = /^(?:(?:校园|组织|社团|学工|学生工作|志愿服务)(?:经历|活动|经验)?|学工[／/与及]校园活动|课外活动|activities|extracurricular(?:activities)?|leadership|volunteer(?:ing|experience)?)[：:]?$/i;
  var skillsHeading = /^(?:(?:专业|技术|个人)?技[能巧](?:(?:与|及|和|[、／/])?证书)?|资格证书|skills|certifications)[：:]?$/i;
  var otherHeading = /^(?:(?:比赛|竞赛|实习|工作|校园|组织|社会实践|志愿服务|活动|培训|游戏|兴趣|爱好|特长)(?:经历|经验|爱好)?|(?:专业|技术|个人)?技能(?:与证书|及证书|证书)?|其他(?:信息)?|资格证书|个人(?:简介|总结|兴趣|爱好)|所获荣誉|获奖情况|获奖(?:经历|奖项)?|荣誉(?:奖项)?|奖项|语言能力|(?:work|professional|internship)experience|gamingexperience|gameexperience|hobbies|interests|activities|skills|awards|certifications)[：:]?$/i;
  var ignoredHeading = /^(?:招聘岗位信息|岗位信息|职位信息|招聘信息|目标岗位信息|目标岗位|职位描述|岗位职责|工作职责|岗位责任|任职要求|任职资格|岗位要求|岗位条件|团队介绍|公司介绍|企业介绍|关于我们|投递方式|内推信息|招聘流程|招聘说明|备注|来源|数据来源)[：:]?$/i;
  var monthNum = "20\\d{2}\\s*[.\u5E74/\\-]\\s*(?:1[0-2]|0?[1-9])(?:\u6708)?";
  var enMonths = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  var monthEn = "(?:" + enMonths + ")\\.?\\s+20\\d{2}";
  var monthEnLoose = "(?:" + enMonths + ")\\.?(?:\\s+20\\d{2})?";
  var dateRange = "\\s*(?:[-\u2014\u2013~\uFF5E]|\u81F3)\\s*";
  var dateUnitStart = "(?:" + monthNum + "|" + monthEn + ")";
  var dateUnitLoose = "(?:" + monthNum + "|" + monthEnLoose + ")";
  var dateUnitEnd = "(?:" + monthNum + "|" + monthEn + "|\u81F3\u4ECA|\u4ECA|Present)";
  var datePrefix = new RegExp("^(" + dateUnitStart + "(?:" + dateRange + dateUnitEnd + ")?)\\s*", "i");
  var dateEnd = new RegExp("(?:\\s+|[\uFF08(])(" + dateUnitLoose + "(?:" + dateRange + dateUnitEnd + ")?)(?:\\s*[\uFF08(](?:expected|\u9884\u8BA1)[\uFF09)])?(?:\\s*[\uFF08(][^\uFF09)]{1,24}[\uFF09)])?(?:\\s*[\xB7\u2022\uFF5C|]\\s*[^\xB7\u2022\uFF5C|,\uFF0C\u3002;\uFF1B]{1,32})?[\uFF09)]?$", "i");
  var puaBullet = /^[\uE000-\uF8FF\u25A0-\u25FF\u2022\u2023\u25E6\u2043\u2219]+\s*/u;
  var strayPua = /[\uE000-\uF8FF]/gu;
  var bullet = /^(?:[•●▪▸◆·]|[-–—*]\s)/;
  var emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig;
  var mobilePattern = /(?<!\d)(?:(?:\+?86)[\s-]*)?1[3-9](?:[\s-]*\d){9}(?!\d)/g;
  var halfToFull = { ",": "\uFF0C", ";": "\uFF1B", ":": "\uFF1A", "?": "\uFF1F", "!": "\uFF01" };
  function cleanPdfLine(raw) {
    let line = String(raw || "").normalize("NFKC").replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, "").replace(/\u00A0/g, " ").trim().replace(/\s+/g, " ");
    line = line.replace(/([《「『【（(])\s+/g, "$1").replace(/\s+([》」』】）)])/g, "$1").replace(/\s+([，。、；：？！])/g, "$1").replace(/([，。、；：？！])\s+/g, "$1").replace(/([㐀-鿿])\s*([,;:?!])\s*/g, (match, prev, punct) => prev + (halfToFull[punct] || punct)).replace(/([0-9])\s*([,;:?!])\s*(?=[㐀-鿿])/g, (match, prev, punct) => prev + (halfToFull[punct] || punct)).replace(/([，。、；：？！])\s+(?=[A-Za-z0-9])/g, "$1").replace(/([A-Za-z0-9%)\]])\s*([,;])\s*(?=[㐀-鿿])/g, (match, prev, punct) => prev + (halfToFull[punct] || punct)).replace(/([A-Za-z0-9])\s+-\s+([A-Za-z0-9])/g, "$1-$2").replace(/(\d)\s+([A-Z]{1,2})(?![A-Za-z])/g, "$1$2").replace(/([A-Za-z]{4,}) s(?=[,.;:)\]\s]|$)/g, "$1s");
    line = line.replace(/(?<=[㐀-鿿])\s*[I|l丨]\s*(?=[㐀-鿿])(?![和与及或等的])/g, " | ").replace(/(?<=[㐀-鿿])\s+[I|l丨]\s+(?=[A-Za-z])/g, " | ").replace(/(?<=[A-Za-z0-9)\]])\s+[I|l丨]\s+(?=[㐀-鿿])/g, " | ").replace(/([㐀-鿿])\s*\|\s*(?=[㐀-鿿])/g, "$1 | ");
    if (puaBullet.test(line)) line = "\u2022 " + line.replace(puaBullet, "").trim();
    return line.replace(strayPua, "").replace(/\s+/g, " ").trim();
  }
  function isIgnoredHeading(line) {
    if (line.length > 24) return false;
    const compact = line.replace(/\s+/g, "");
    const label = compact.replace(/[A-Za-z&＆·|｜].*$/, "");
    return ignoredHeading.test(label) || ignoredHeading.test(compact);
  }
  function sectionType(line) {
    const compact = line.replace(/\s+/g, "").toLowerCase();
    const label = line.replace(/\s+/g, "").replace(/[A-Za-z&＆·|｜].*$/, "");
    const matches = (heading) => heading.test(label) || heading.test(compact);
    if (matches(educationHeading)) return "education";
    if (matches(projectHeading)) return "projects";
    if (matches(competitionHeading)) return "competitions";
    if (matches(internshipHeading)) return "internships";
    if (matches(campusHeading)) return "campus";
    if (matches(skillsHeading)) return "skills";
    if (matches(otherHeading)) return "other";
    return null;
  }
  function datedLine(line) {
    const leading = line.match(datePrefix);
    if (leading) return { period: leading[1], title: line.slice(leading[0].length).trim() };
    const trailing = line.match(dateEnd);
    return trailing ? { period: trailing[1], title: line.slice(0, trailing.index).trim() } : null;
  }
  var closedSentence = /[。！？!?…]\s*[」』"'）)]?$/;
  var cjkChar = /[㐀-鿿豈-﫿]/;
  function joinWrapped(prev, next) {
    const last = prev.slice(-1);
    const first = next.slice(0, 1);
    const needsSpace = !cjkChar.test(last) && /[A-Za-z0-9%)\]]/.test(last) || !cjkChar.test(first) && /[A-Za-z0-9(\[]/.test(first);
    return needsSpace ? prev + " " + next : prev + next;
  }
  function clipText(value, limit) {
    const text = String(value || "").trim();
    if (text.length <= limit) return text;
    const cut = text.slice(0, limit);
    const lastEnd = Math.max(cut.lastIndexOf("\u3002"), cut.lastIndexOf("\uFF1B"), cut.lastIndexOf("\uFF01"), cut.lastIndexOf("\uFF1F"), cut.lastIndexOf("\n"));
    return (lastEnd > limit * 0.6 ? cut.slice(0, lastEnd + 1) : cut.trimEnd()) + "\u2026";
  }
  function pushNote(group, line, merge = true) {
    const last = group.notes[group.notes.length - 1];
    if (merge && last !== void 0 && !closedSentence.test(last)) group.notes[group.notes.length - 1] = joinWrapped(last, line);
    else group.notes.push(line);
  }
  var awardHint = /(?:奖|杯|竞赛|大赛|挑战赛|cup|award|prize|honorable|mention|contest|finalist|冠军|亚军|季军|优秀|入围)/i;
  var roleTail = /(?:^|[\s·｜|—–、,，]+)(项目组长|项目负责人|组长|负责人|队长|主席|部长|助理)\s*$/;
  var roleKeyword = /(?:主席|部长|副部长|干事|负责人|组长|队长|成员|助理|实习|运营|策划|设计|交互|开发|工程|研究|分析|创作|主讲|团长|社长|会长|委员|主管|经理|专员|顾问|教练|leader|lead|intern|assistant|manager|engineer|designer|director|coordinator|member|head)/i;
  var notRoleStart = /^(?:负责|参与|完成|搭建|实现|协助|主导|组织|策划并|制作|撰写|维护|设计并|通过|针对|为|在)/;
  function splitAwardTitle(title) {
    const parts = String(title || "").split(/[|｜]/).map((part) => part.trim()).filter(Boolean);
    return parts.length > 1 && parts.every((part) => part.length >= 2 && awardHint.test(part)) ? parts : null;
  }
  var achievementPrefix = /^(?:(?:作品|项目|团队|小组|本人|个人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得)|获奖|荣誉[：:])/;
  var achievementCore = /(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围(?:奖|名单)?|提名奖?|最佳[^，。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^，。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|(?:优秀|先进)(?:个人|团队|学生|干部|志愿者|毕业生|作品)?|标兵|荣誉称号|立项|结项|专利|软著|著作权)/i;
  var achievementClauseRe = /((?:团队|作品|项目|小组|个人|本人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得|取得|入选)[^。；;\n]{0,48}?(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围奖|入围|提名奖?|最佳[^。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|标兵|荣誉称号|立项|结项|专利|软著|著作权)(?:[、，,][^。；;\n]{0,18}?(?:入围奖|奖|入围|第[一二三四五六七八九十\d]{1,3}名|等奖))?)/gi;
  function extractResumeOutcomes(notes) {
    const lines = String(notes || "").split(/\r?\n/).map((line) => line.replace(/^[•●▪▸◆·]\s*/, "").trim()).filter(Boolean);
    const out = [];
    for (const line of lines) {
      if (achievementPrefix.test(line) && achievementCore.test(line)) {
        out.push(line);
        continue;
      }
      for (const match of line.matchAll(achievementClauseRe)) {
        const clause = match[1].replace(/^[，,、；;\s]+|[，,、；;\s]+$/g, "").trim();
        if (clause && achievementCore.test(clause)) out.push(clause);
      }
    }
    return [...new Set(out)];
  }
  function competitionTitleParts(title) {
    for (const sep of [/\s*[/／|｜]\s*/, /\s*[、,，＆&+＋]\s*/]) {
      const parts = String(title || "").split(sep).map((part) => part.trim()).filter(Boolean);
      if (parts.length > 1) return parts;
    }
    return [title];
  }
  function competitionTokens(part) {
    const raw = /* @__PURE__ */ new Set();
    const abbr = /* @__PURE__ */ new Set();
    const segments = String(part || "").split(/[\s·・|｜/／,，、＆&+＋()（）—–\-]+/).map((s) => s.trim()).filter((s) => s.length >= 2);
    for (const seg of segments) raw.add(seg.toLowerCase());
    for (const run of String(part || "").match(/[一-龥]{4,}/g) || []) {
      for (const offset of [0, 1]) {
        const initials = [];
        for (let i2 = offset; i2 + 1 < run.length; i2 += 2) initials.push(run[i2]);
        const joined = initials.join("");
        for (let i2 = 0; i2 < joined.length; i2++) {
          for (let len = 2; len <= 3 && i2 + len <= joined.length; len++) abbr.add(joined.slice(i2, i2 + len));
        }
      }
    }
    const generic = /* @__PURE__ */ new Set(["\u9879\u76EE", "\u6BD4\u8D5B", "\u7ADE\u8D5B", "\u5927\u8D5B", "\u6D3B\u52A8", "\u8BA1\u5212", "\u8BBE\u8BA1", "\u7B56\u5212", "\u4EA7\u54C1", "\u521B\u610F", "\u529F\u80FD", "\u5B9E\u8DF5", "\u56E2\u961F", "\u5DE5\u4F5C"]);
    return { raw: [...raw].filter((t) => !generic.has(t)), abbr: [...abbr].filter((t) => !generic.has(t)) };
  }
  function normalizedForSimilarity(text) {
    return String(text || "").toLowerCase().replace(/[^一-龥a-z0-9]/g, "");
  }
  function bigramDice(a, b) {
    if (a.length < 2 || b.length < 2) return 0;
    const grams = (s) => {
      const map = /* @__PURE__ */ new Map();
      for (let i2 = 0; i2 < s.length - 1; i2++) {
        const g = s.slice(i2, i2 + 2);
        map.set(g, (map.get(g) || 0) + 1);
      }
      return map;
    };
    const ga = grams(a);
    const gb = grams(b);
    let overlap = 0;
    let totalA = 0;
    let totalB = 0;
    for (const count of ga.values()) totalA += count;
    for (const count of gb.values()) totalB += count;
    for (const [g, count] of ga) overlap += Math.min(count, gb.get(g) || 0);
    return totalA + totalB ? 2 * overlap / (totalA + totalB) : 0;
  }
  function scoreLineForPart(line, part) {
    const low = String(line || "").toLowerCase();
    const { raw, abbr } = competitionTokens(part);
    let score = 0;
    for (const token of raw) if (token.length >= 2 && low.includes(token)) score = Math.max(score, 20 + Math.min(10, token.length));
    for (const token of abbr) if (token.length >= 2 && low.includes(token)) score = Math.max(score, 6 + Math.min(6, token.length));
    score += bigramDice(normalizedForSimilarity(line), normalizedForSimilarity(part)) * 6;
    return score;
  }
  function splitCombinedCompetition(item) {
    if (item.type !== "competition") return [item];
    const parts = competitionTitleParts(item.title);
    if (parts.length < 2 || parts.length > 4 || parts.some((part) => part.length < 2 || !awardHint.test(part))) return [item];
    const lines = String(item.notes || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length < parts.length) return [item];
    const assign = lines.map((line) => {
      let best = -1;
      let bestScore = 1.2;
      parts.forEach((part, idx) => {
        const score = scoreLineForPart(line, part);
        if (score > bestScore) {
          bestScore = score;
          best = idx;
        }
      });
      return best;
    });
    for (let i2 = 0; i2 < assign.length; i2++) if (assign[i2] < 0 && i2 > 0) assign[i2] = assign[i2 - 1];
    for (let i2 = assign.length - 1; i2 >= 0; i2--) if (assign[i2] < 0 && i2 + 1 < assign.length) assign[i2] = assign[i2 + 1];
    if (assign.some((idx) => idx < 0)) return [item];
    const buckets = parts.map((_, idx) => lines.filter((_2, j) => assign[j] === idx));
    if (buckets.some((bucket) => !bucket.length)) return [item];
    return parts.map((part, idx) => ({
      ...item,
      title: part,
      notes: clipText(buckets[idx].join("\n"), 4e3)
    }));
  }
  function enrichResumeItem(item) {
    const title = String(item.title || "").trim();
    const result = { ...item, title };
    const dash = title.match(/^(.{2,80}?)\s+[—–]\s+(.{2,40})$/);
    if (dash && (item.type === "internship" || item.type === "employment")) {
      result.organization = dash[1].trim();
      result.tags = [dash[2].trim()];
      return result;
    }
    if (dash && item.type === "competition" && /(lead|intern|assistant|manager|engineer|designer|director|coordinator|head|member|组长|负责人|队长|主席|部长|助理)$/i.test(dash[2])) {
      result.tags = [dash[2].trim()];
      result.title = dash[1].trim();
      return result;
    }
    if (!result.organization && (item.type === "internship" || item.type === "employment")) {
      const orgMatch = title.match(/^([^·｜|—–]{2,30}?)\s*[·｜|—–]\s*(.+)$/);
      if (orgMatch && !/(?:第\s*\d|届|杯|大赛|竞赛|项目|实训|训练营|学校|学院)/.test(orgMatch[1])) {
        result.organization = orgMatch[1].trim();
      }
    }
    const role = title.match(roleTail);
    if (role) {
      result.tags = [role[1]];
      const cut = title.slice(0, role.index).replace(/[\s·｜|]+$/, "").trim();
      if (cut.length >= 2) result.title = cut;
    }
    const noteLines = String(result.notes || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (noteLines.length && !result.tags?.length) {
      const first = noteLines[0];
      const roleLike = first.length <= 32 && !/[，,。；;．.!?！？]/.test(first) && !bullet.test(first) && !/^\d/.test(first) && !notRoleStart.test(first) && roleKeyword.test(first);
      if (roleLike) {
        result.tags = [first];
        result.notes = noteLines.slice(1).join("\n");
      }
    }
    return result;
  }
  function groupedProjects(lines, merge = true, consumed = null) {
    const groups = [];
    let current = null;
    let pendingTitle = "";
    let pendingIndex = -1;
    const pushGroup = (title, period) => {
      let clean = String(title || "").trim().slice(0, 120);
      let groupPeriod = period;
      if (!groupPeriod) {
        const year = clean.match(/\s(20\d{2})$/);
        if (year && clean.length > year[0].length + 2) {
          groupPeriod = year[1];
          clean = clean.slice(0, year.index).trim();
        }
      }
      if (clean.length < 2) {
        pendingTitle = "";
        pendingIndex = -1;
        return false;
      }
      current = { title: clean, notes: [], ...groupPeriod ? { period: groupPeriod } : {} };
      groups.push(current);
      pendingTitle = "";
      pendingIndex = -1;
      return true;
    };
    const flushPending = (period) => {
      if (!pendingTitle) return;
      const ok = pushGroup(pendingTitle, period);
      if (ok && pendingIndex >= 0) consumed?.add(pendingIndex);
    };
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (bullet.test(line)) {
        if (pendingTitle) flushPending();
        if (current) {
          current.notes.push(line);
          consumed?.add(index);
        }
        continue;
      }
      const date = datedLine(line);
      if (date && date.title) {
        const before = groups.length;
        const awards = splitAwardTitle(date.title);
        if (awards) {
          for (const part of awards) pushGroup(part, date.period);
        } else pushGroup(date.title, date.period);
        if (groups.length > before) consumed?.add(index);
        continue;
      }
      if (date && !date.title) {
        if (pendingTitle) flushPending(date.period);
        else if (current && !current.period) current.period = date.period;
        consumed?.add(index);
        continue;
      }
      if (/^20\d{2}$/.test(line.trim())) {
        if (pendingTitle) flushPending(line.trim());
        else if (current && !current.period) current.period = line.trim();
        consumed?.add(index);
        continue;
      }
      const labelled = line.match(/^(?:项目|比赛|竞赛)(?:名称)?\s*[：:]\s*(.+)$/)?.[1];
      if (labelled && (!current || pendingTitle)) {
        pushGroup(labelled);
        consumed?.add(index);
        continue;
      }
      if (line.length <= 80 && !/[，,。；;．.!?！？]/.test(line)) {
        const nextDate = index + 1 < lines.length ? datedLine(lines[index + 1]) : null;
        if (!current || /\b20\d{2}\b/.test(line) || nextDate && !nextDate.title) {
          pendingTitle = line;
          pendingIndex = index;
        } else {
          pushNote(current, line, merge);
          consumed?.add(index);
        }
        continue;
      }
      if (pendingTitle) flushPending();
      if (current) {
        pushNote(current, line, merge);
        consumed?.add(index);
      } else {
        pendingTitle = line;
        pendingIndex = index;
      }
    }
    if (pendingTitle) flushPending();
    return groups.map((item) => ({ title: item.title, ...item.period ? { period: item.period } : {}, notes: clipText(item.notes.join("\n"), 4e3) })).slice(0, 60);
  }
  function groupedEducation(lines, merge = true, consumed = null) {
    const entries = [];
    let date = "";
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const item = datedLine(line);
      if (item && !item.title) {
        date = item.period;
        consumed?.add(index);
        continue;
      }
      const text = item?.title || line.replace(bullet, "").trim();
      const school = /^(.{2,48}?(?:大学|学院|学校|University|College|Institute|School))(?=\s|[，,、｜|（(]|$)\s*/i.exec(text);
      if (school) {
        entries.push({
          school: school[1],
          period: item?.period || date,
          details: clipText(text.slice(school[0].length).replace(/^[，,、｜|·]\s*/, ""), 800),
          firstDetail: true
        });
        date = "";
        consumed?.add(index);
      } else if (entries.length && entries.at(-1).details.length + text.length < 800) {
        const entry = entries.at(-1);
        if (!entry.details) entry.details = text;
        else if (merge && !entry.firstDetail && !closedSentence.test(entry.details) && !/^[^:：]{1,24}[:：]/.test(text)) entry.details = joinWrapped(entry.details, text);
        else entry.details += " \xB7 " + text;
        entry.firstDetail = false;
        consumed?.add(index);
      }
    }
    return entries.slice(0, 12).map(({ firstDetail, ...entry }) => entry);
  }
  function groupedBullets(lines, merge = true, consumed = null) {
    const entries = [];
    let bulleted = false;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (bullet.test(line)) {
        bulleted = true;
        entries.push(line.replace(bullet, "").trim());
        consumed?.add(index);
      } else if (merge && bulleted && entries.length) {
        entries[entries.length - 1] = joinWrapped(entries[entries.length - 1], line);
        consumed?.add(index);
      } else {
        entries.push(line);
        consumed?.add(index);
      }
    }
    return entries.filter(Boolean).slice(0, 12).map((item) => clipText(item, 1200));
  }
  var campusHint = /(?:学生会|研究生会|学生社团|社团联合会|社联|社团|协会|团委|团总支|团支部|党支部|党总支|班委|班委会|班长|团支书|学习委员|宣传委员|组织委员|生活委员|体育委员|文艺委员|学生助理|辅导员助理|助管|导生|迎新|支教|志愿服务|青年志愿者|志愿者|红十字会|艺术团|礼仪队|主持队|广播站|辩论队|记者团|校友会|校园大使|学生代表|学代会|自管会|朋辈|学生工作)/;
  function parseResumeText(text, { mergeWrapped = true } = {}) {
    const lines = String(text || "").split(/\r?\n/).map(cleanPdfLine).filter(Boolean);
    const blocks = { header: [], education: [], projects: [], competitions: [], internships: [], campus: [], skills: [], other: [], ignored: [] };
    const otherBlocks = [];
    const ignoredHeadings = [];
    let current = "header";
    let currentOther = null;
    for (const line of lines) {
      if (isIgnoredHeading(line)) {
        current = "ignored";
        currentOther = null;
        ignoredHeadings.push(line.replace(/\s+/g, " ").trim());
        continue;
      }
      const heading2 = sectionType(line);
      if (heading2) {
        current = heading2;
        currentOther = heading2 === "other" ? { heading: line.replace(/\s+/g, " ").trim(), lines: [] } : null;
        if (currentOther) otherBlocks.push(currentOther);
        continue;
      }
      if (current === "ignored") {
        blocks.ignored.push(line);
        continue;
      }
      if (current === "other" && currentOther) {
        currentOther.lines.push(line);
        blocks.other.push(line);
      } else {
        blocks[current].push(line);
      }
    }
    const heading = blocks.header.slice(0, 12);
    const identity = heading.find((line) => /^姓名\s*[：:]/.test(line))?.match(/^姓名\s*[：:]\s*([^\s|｜]+)/)?.[1] || heading.slice(0, 3).find((line) => !/^(?:个人简历|求职简历|简历|curriculum vitae)$/i.test(line) && (/^[\p{Script=Han}·\s]{2,6}$/u.test(line) || /^\p{Script=Han}{2,4}\s*[A-Za-z·.\s]{2,40}$/u.test(line) || /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,4}$/.test(line))) || "";
    const name = identity.match(/^(\p{Script=Han}{2,6})(?=$|[^\p{Script=Han}])/u)?.[1] || (/^\p{Script=Han}(?:\s*\p{Script=Han})+$/u.test(identity) ? identity.replace(/\s+/g, "") : identity);
    const header = heading.join("\n");
    const phones = (header.match(mobilePattern) || []).map((phone) => phone.replace(/[\s-]/g, ""));
    const mail = header.match(emailPattern) || [];
    const competitionHint = /(?:竞赛|大赛|挑战赛|数模|建模|APMCM|杯|cup|competition|award|prize|honorable|finalist|contest)/i;
    const strongCompetitionHint = /(?:竞赛|大赛|挑战赛|数模|APMCM|competition|contest)/i;
    const internshipRoleHint = /(?:实习生|实习|兼职|\bintern(?:ship)?\b|助理|专员|工程师|分析师|研究员|顾问|经理|总监|主管|干事|部员|助教|讲师|助管|trainee|assistant|analyst|engineer|developer|designer|manager|specialist|coordinator|officer|consultant)/i;
    const classify = (item, fallback) => {
      const title = String(item?.title || "");
      const strongCompetition = strongCompetitionHint.test(title);
      const jobLike = !strongCompetition && internshipRoleHint.test(title);
      if (fallback !== "competition" && !jobLike && competitionHint.test(title)) return "competition";
      if (fallback === "project" && jobLike && /(?:实习|兼职|\bintern)/i.test(title)) return "internship";
      if (fallback !== "competition" && campusHint.test(title)) return "campus";
      if (fallback === "other" && campusHint.test(String(item?.notes || ""))) return "campus";
      return fallback;
    };
    const unassigned = [];
    const addUnassigned = (blockLines, consumed, section) => {
      for (let i2 = 0; i2 < blockLines.length; i2++) {
        if (!consumed.has(i2) && blockLines[i2].trim()) unassigned.push({ text: blockLines[i2], section });
      }
    };
    const mapped = (blockLines, fallback, consumed, section) => {
      const items = groupedProjects(blockLines, mergeWrapped, consumed).map((item) => enrichResumeItem({ ...item, type: classify(item, fallback) }));
      addUnassigned(blockLines, consumed, section);
      return items;
    };
    const otherItems = [];
    for (const block of otherBlocks) {
      const label = block.heading.replace(/\s*[A-Za-z&＆|｜·].*$/, "").replace(/[：:]$/, "").trim() || block.heading;
      const bulletList = block.lines.length > 0 && bullet.test(block.lines[0]);
      const consumed = /* @__PURE__ */ new Set();
      if (bulletList && /(?:其他信息|个人信息|个人概况|个人总结|个人简介|自我评价|附加信息|其他)$/.test(label)) {
        const notes = clipText(block.lines.map((line) => line.replace(bullet, "").trim()).filter(Boolean).join("\n"), 4e3);
        if (notes) {
          otherItems.push({ title: "\u4E2A\u4EBA\u5F62\u8C61", notes, type: "other" });
          block.lines.forEach((_, i2) => consumed.add(i2));
          addUnassigned(block.lines, consumed, label);
          continue;
        }
      }
      if (!bulletList) {
        const groups = groupedProjects(block.lines, mergeWrapped, consumed);
        if (groups.length) {
          for (const item of groups) {
            const fallback = /奖|荣誉|冠军|亚军|季军/.test(item.title || "") ? "competition" : "other";
            otherItems.push(enrichResumeItem({ ...item, type: classify(item, fallback) }));
          }
          addUnassigned(block.lines, consumed, label);
          continue;
        }
      }
      if (block.lines.length && /(?:经历|经验|活动|爱好)$/.test(label)) {
        const notes = clipText(block.lines.map((line) => line.replace(bullet, "").trim()).filter(Boolean).join("\n"), 4e3);
        if (notes) {
          otherItems.push({ title: label.slice(0, 60), notes, type: classify({ title: label, notes }, "other") });
          block.lines.forEach((_, i2) => consumed.add(i2));
        }
      }
      addUnassigned(block.lines, consumed, label);
    }
    const eduConsumed = /* @__PURE__ */ new Set();
    const education = groupedEducation(blocks.education, mergeWrapped, eduConsumed);
    addUnassigned(blocks.education, eduConsumed, "\u6559\u80B2\u80CC\u666F");
    const skillsConsumed = /* @__PURE__ */ new Set();
    const skills = groupedBullets(blocks.skills, mergeWrapped, skillsConsumed);
    addUnassigned(blocks.skills, skillsConsumed, "\u6280\u80FD");
    const campusBulletsConsumed = /* @__PURE__ */ new Set();
    const campus = groupedBullets(blocks.campus, mergeWrapped, campusBulletsConsumed);
    const projConsumed = /* @__PURE__ */ new Set();
    const internConsumed = /* @__PURE__ */ new Set();
    const compConsumed = /* @__PURE__ */ new Set();
    const campusProjectConsumed = /* @__PURE__ */ new Set();
    const projects = [
      ...mapped(blocks.projects, "project", projConsumed, "\u9879\u76EE\u7ECF\u5386"),
      ...mapped(blocks.internships, "internship", internConsumed, "\u5B9E\u4E60/\u5B9E\u8DF5\u7ECF\u5386"),
      ...mapped(blocks.competitions, "competition", compConsumed, "\u6BD4\u8D5B\u7ECF\u5386")
    ];
    const campusMapped = mapped(blocks.campus, "campus", campusProjectConsumed, "\u6821\u56ED\u6D3B\u52A8");
    const campusAllConsumed = /* @__PURE__ */ new Set([...campusBulletsConsumed, ...campusProjectConsumed]);
    const campusRows = unassigned.filter((item) => item.section === "\u6821\u56ED\u6D3B\u52A8");
    const campusUnassigned = [];
    for (let i2 = 0; i2 < blocks.campus.length; i2++) {
      if (!campusAllConsumed.has(i2) && blocks.campus[i2].trim()) campusUnassigned.push({ text: blocks.campus[i2], section: "\u6821\u56ED\u6D3B\u52A8" });
    }
    for (const row of campusRows) {
      const idx = unassigned.indexOf(row);
      if (idx >= 0) unassigned.splice(idx, 1);
    }
    unassigned.push(...campusUnassigned);
    const rawTextFull = lines.join("\n");
    const ignoredLines = blocks.ignored.length;
    const coverage = {
      linesTotal: lines.length,
      linesMapped: Math.max(0, lines.length - unassigned.length - ignoredLines),
      ignoredLines,
      ignoredSections: [...new Set(ignoredHeadings)].slice(0, 8),
      unassignedLines: unassigned.length,
      unassigned: unassigned.slice(0, 80),
      truncated: rawTextFull.length > 2e4 || unassigned.length > 80 || lines.length > 400
    };
    return {
      readable: lines.length > 0,
      rawText: rawTextFull.slice(0, 2e4),
      basics: {
        name,
        contact: [.../* @__PURE__ */ new Set([...phones.slice(0, 1), ...mail.slice(0, 1)])].join(" \xB7 "),
        education,
        campus,
        skills
      },
      projects: [
        ...projects.flatMap(splitCombinedCompetition),
        ...campusMapped.flatMap(splitCombinedCompetition),
        ...otherItems
      ].map((item) => {
        const outcomes = extractResumeOutcomes(item.notes);
        return { ...item, ...outcomes.length ? { outcomes } : {} };
      }),
      coverage
    };
  }

  // ../../../../Desktop/career-radar/github-project-source.mjs
  var origin = "https://api.github.com";
  var encoder = new TextEncoder();
  function error(message, status) {
    return Object.assign(new Error(message), { status });
  }
  function repoAddress(repository) {
    const match = typeof repository === "string" && repository.trim().match(/^https:\/\/github\.com\/([A-Za-z\d-]{1,39})\/([A-Za-z\d_.-]{1,100})\/?$/);
    const name = match && match[2].replace(/\.git$/i, "");
    if (!name || name === "." || name === "..") throw error("\u8BF7\u8F93\u5165\u5B8C\u6574\u7684 GitHub \u4ED3\u5E93\u5730\u5740\uFF0C\u4F8B\u5982 https://github.com/\u6240\u6709\u8005/\u4ED3\u5E93\u3002", 400);
    return match[1] + "/" + name;
  }
  function filePath(path) {
    const text = typeof path === "string" ? path.trim() : "";
    if (text && (text.length > 300 || text.split("/").some((part) => !part || part === "." || part === "..") || /[\\\u0000-\u001f\u007f]/.test(text))) throw error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u4ED3\u5E93\u5185\u76F8\u5BF9\u8DEF\u5F84\u3002", 400);
    return text;
  }
  async function githubText(path, accept, limit, reading) {
    let res;
    try {
      res = await fetch(origin + path, { headers: { accept }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(1e4) });
    } catch (reason) {
      if (reason.name === "TimeoutError" || reason.name === "AbortError") throw error("\u8FDE\u63A5 GitHub \u8D85\u65F6\u3002\u53EF\u4EE5\u91CD\u8BD5\uFF0C\u6216\u76F4\u63A5\u4E0A\u4F20\u6587\u4EF6\u3002", 502);
      throw error("\u672C\u6B21\u672A\u80FD\u8FDE\u5230 GitHub\u3002\u8BF7\u68C0\u67E5\u7F51\u7EDC\uFF0C\u6216\u76F4\u63A5\u4E0A\u4F20 README\u3002", 502);
    }
    if (res.type === "opaqueredirect" || res.status >= 300 && res.status < 400) throw error("\u4ED3\u5E93\u5730\u5740\u5DF2\u8DF3\u8F6C\u3002\u8BF7\u5728 GitHub \u6253\u5F00\u4ED3\u5E93\uFF0C\u590D\u5236\u6700\u7EC8\u5730\u5740\u540E\u91CD\u8BD5\u3002", 422);
    if (res.status === 429 || res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0") {
      throw error("GitHub \u7684\u516C\u5F00 API \u5DF2\u8FBE\u5230\u8BBF\u95EE\u9891\u7387\u4E0A\u9650\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u76F4\u63A5\u4E0A\u4F20\u6587\u4EF6\u3002", 429);
    }
    if (res.status === 404) throw error(reading === "repo" ? "GitHub \u627E\u4E0D\u5230\u8FD9\u4E2A\u516C\u5F00\u4ED3\u5E93\u3002\u8BF7\u68C0\u67E5\u4ED3\u5E93\u5730\u5740\u548C\u53EF\u89C1\u6027\u3002\u79C1\u6709\u4ED3\u5E93\u53EF\u4EE5\u4E0B\u8F7D\u8D44\u6599\u540E\u76F4\u63A5\u4E0A\u4F20\u3002" : "\u627E\u4E0D\u5230\u6307\u5B9A\u6587\u4EF6\u6216 README\u3002\u8BF7\u6838\u5BF9\u4ED3\u5E93\u91CC\u7684\u6587\u4EF6\u8DEF\u5F84\u4E0E\u5927\u5C0F\u5199\u3002", 404);
    if (res.status === 409) throw error("\u4ED3\u5E93\u6CA1\u6709\u53EF\u8BFB\u53D6\u7684\u63D0\u4EA4\u3002", 422);
    if (res.status === 403) throw error("GitHub \u62D2\u7EDD\u4E86\u516C\u5F00\u8BFB\u53D6\u3002\u79C1\u6709\u4ED3\u5E93\u53EF\u4EE5\u4E0B\u8F7D\u8D44\u6599\u540E\u76F4\u63A5\u4E0A\u4F20\u3002", 403);
    if (!res.ok || !res.body) throw error("GitHub \u6682\u65F6\u65E0\u6CD5\u8FD4\u56DE\u6587\u4EF6\uFF0C\u53EF\u76F4\u63A5\u4E0A\u4F20\u672C\u5730\u6587\u4EF6\u3002", 502);
    const reader = res.body.getReader();
    const parts = [];
    let size = 0;
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw error("GitHub \u6587\u4EF6\u8FC7\u5927\uFF0C\u8BF7\u9009\u62E9 120 KB \u4EE5\u5185\u7684\u6587\u672C\u6587\u4EF6\u3002", 413);
      }
      parts.push(value);
    }
    return new Blob(parts).text();
  }
  async function readPublicGithub(repository, path = "") {
    const repo = repoAddress(repository);
    const wanted = filePath(path);
    const base = "/repos/" + repo;
    const sha = (await githubText(base + "/commits/HEAD", "application/vnd.github.sha", 1024, "repo")).trim();
    if (!/^[0-9a-f]{40}$/.test(sha)) throw error("\u65E0\u6CD5\u786E\u5B9A GitHub \u4ED3\u5E93\u5F53\u524D\u7684\u63D0\u4EA4\u7248\u672C\u3002", 502);
    const location = wanted ? "/contents/" + wanted.split("/").map(encodeURIComponent).join("/") : "/readme";
    const raw = await githubText(base + location + "?ref=" + sha, "application/vnd.github+json", 205e3, "file");
    let file;
    try {
      file = JSON.parse(raw);
    } catch {
      throw error("GitHub \u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BFB\u53D6\u7684\u6587\u4EF6\u4FE1\u606F\u3002", 502);
    }
    if (file.encoding !== "base64" || typeof file.path !== "string" || typeof file.content !== "string") throw error("\u8BF7\u9009\u62E9\u5355\u4E2A UTF-8 \u6587\u672C\u3001\u6E90\u7801\u6216 README \u6587\u4EF6\u3002", 422);
    let text;
    try {
      const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, "")), (char) => char.charCodeAt(0));
      text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      throw error("\u8FD9\u4E2A\u6587\u4EF6\u65E0\u6CD5\u4F5C\u4E3A UTF-8 \u6587\u672C\u8BFB\u53D6\u3002", 422);
    }
    return { repository: "https://github.com/" + repo, path: file.path, sha, text };
  }

  // ../../../../Desktop/career-radar/project-material-readers.mjs
  var maxPart = 7500;
  var maxFile = 500 * 1024 * 1024;
  var maxFileLabel = "500 MiB";
  var maxDecoded = 24 * 1024 * 1024;
  var xmlParts = /^(word\/document\.xml|ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml))$/;
  function append(parts, label, text, page) {
    const value = text.trim();
    for (let start = 0; start < value.length; ) {
      let end = Math.min(start + maxPart, value.length);
      if (end < value.length) {
        const boundary = value.lastIndexOf("\n", end);
        if (boundary > start + maxPart / 2) end = boundary + 1;
        if (/[\uD800-\uDBFF]/.test(value[end - 1])) end--;
      }
      const part = value.slice(start, end).trim();
      if (part) parts.push({
        label: value.length > maxPart ? label + " \xB7 \u5B57\u7B26 " + (start + 1) + "\u2013" + end : label,
        text: part,
        ...page && { page }
      });
      start = end;
    }
  }
  function unpack(buffer) {
    let total = 0;
    return unzipSync(new Uint8Array(buffer), { filter(file) {
      if (!xmlParts.test(file.name)) return false;
      total += file.originalSize;
      if (total > maxDecoded) throw new Error("\u6587\u6863\u89E3\u538B\u540E\u8FC7\u5927\uFF0C\u8BF7\u62C6\u5206\u4E3A\u8F83\u5C0F\u7684\u6587\u4EF6\u3002");
      return true;
    } });
  }
  function parseXml(files, name) {
    const bytes = files[name];
    if (!bytes) throw new Error("\u6587\u4EF6\u7ED3\u6784\u4E0D\u5B8C\u6574\uFF0C\u627E\u4E0D\u5230 " + name + "\u3002");
    const doc = new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
    if (doc.doctype || doc.getElementsByTagName("parsererror").length) throw new Error("\u6587\u6863 XML \u65E0\u6CD5\u8BFB\u53D6\u3002");
    return doc;
  }
  var nodes = (node, name) => [...node.getElementsByTagNameNS("*", name)];
  var paragraph = (node) => {
    const parts = [];
    for (const el of nodes(node, "*")) {
      if (el.localName === "t") parts.push(el.textContent || "");
      else if (el.localName === "tab" || el.localName === "br") parts.push(" ");
    }
    return parts.join("");
  };
  function sanitizePlainText(text) {
    return String(text || "").normalize("NFKC").replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, "").replace(/\u00A0/g, " ").split(/\r?\n/).map((line) => line.replace(/^[\s]*[\uE000-\uF8FF\u25A0-\u25FF\u2022\u2023\u25E6\u2043\u2219]+\s*/u, "\u2022 ").replace(/[\uE000-\uF8FF]/gu, "").replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");
  }
  function word(files) {
    const parts = [];
    const paragraphs = nodes(parseXml(files, "word/document.xml"), "p");
    for (let index = 0; index < paragraphs.length; index += 12) {
      const group = paragraphs.slice(index, index + 12);
      append(parts, "\u6BB5\u843D " + (index + 1) + "\u2013" + (index + group.length), group.map(paragraph).join("\n"));
    }
    return parts;
  }
  function slides(files) {
    const list = parseXml(files, "ppt/presentation.xml");
    const rels = parseXml(files, "ppt/_rels/presentation.xml.rels");
    const targets = new Map(nodes(rels, "Relationship").map((node) => [node.getAttribute("Id"), node.getAttribute("Target")]));
    const slideTargets = nodes(list, "sldId").map((node) => {
      const rel = [...node.attributes].find((attr) => attr.localName === "id" && attr.prefix);
      return (targets.get(rel?.value) || "").replace(/^\/ppt\//, "");
    });
    const parts = [];
    for (const [index, target] of slideTargets.entries()) {
      if (!/^slides\/slide\d+\.xml$/.test(target)) throw new Error("\u65E0\u6CD5\u786E\u5B9A\u5E7B\u706F\u7247\u987A\u5E8F\u3002");
      const slide = parseXml(files, "ppt/" + target);
      append(parts, "\u7B2C " + (index + 1) + " \u5F20\u5E7B\u706F\u7247", nodes(slide, "p").map(paragraph).join("\n"), index + 1);
    }
    return parts;
  }
  function pdfVisualLines(items) {
    const text = items.filter((item) => typeof item.str === "string" && item.str.trim() && Array.isArray(item.transform));
    text.sort((left, right) => right.transform[5] - left.transform[5] || left.transform[4] - right.transform[4]);
    const rows = [];
    for (const item of text) {
      const baseline = item.transform[5];
      const last = rows.at(-1);
      if (last && Math.abs(last.baseline - baseline) <= 2.5) last.items.push(item);
      else rows.push({ baseline, items: [item] });
    }
    return rows.map((row) => row.items.sort((left, right) => left.transform[4] - right.transform[4]).map((item) => item.str.trim()).join(" ")).join("\n");
  }
  async function pdf(buffer, visualOrder = false) {
    const pdfjs = await import("/project-assets/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/project-assets/pdf.worker.mjs";
    const task = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      disableFontFace: true,
      useWasm: false,
      cMapUrl: "/project-assets/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/project-assets/standard_fonts/",
      iccUrl: "/project-assets/iccs/"
    });
    const parts = [];
    try {
      const doc = await task.promise;
      if (doc.numPages > 300) throw new Error("\u8BF7\u5C06\u8D85\u8FC7 300 \u9875\u7684 PDF \u62C6\u5206\u540E\u4E0A\u4F20\u3002");
      for (let number = 1; number <= doc.numPages; number++) {
        const page = await doc.getPage(number);
        const content = await page.getTextContent();
        const rawText = visualOrder ? pdfVisualLines(content.items) : content.items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("");
        const text = sanitizePlainText(rawText);
        append(parts, "\u7B2C " + number + " \u9875", text, number);
        page.cleanup();
      }
      return parts;
    } finally {
      await task.destroy();
    }
  }
  function textGroups(text, isMarkdown) {
    const parts = [];
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
    let start = 0;
    let heading = "";
    let fenced = false;
    const flush = (end) => {
      if (end > start) append(parts, (heading ? heading + " \xB7 " : "") + "\u7B2C " + (start + 1) + "\u2013" + end + " \u884C", lines.slice(start, end).join("\n"));
      start = end;
    };
    for (const [index, line] of lines.entries()) {
      if (isMarkdown && /^\s*(?:`{3,}|~{3,})/.test(line)) fenced = !fenced;
      const title = isMarkdown && !fenced ? line.match(/^#{1,6}\s+(.{1,180})$/)?.[1] : null;
      if (title || index - start >= 30) flush(index);
      if (title) heading = title;
    }
    flush(lines.length);
    return parts;
  }
  function jsonGroups(text) {
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    const parts = [];
    const entries = parsed && typeof parsed === "object" ? Object.entries(parsed) : [];
    if (entries.length && entries.length <= 180) {
      for (const [key, value] of entries) append(
        parts,
        "\u5B57\u6BB5 /" + key.replace(/~/g, "~0").replace(/\//g, "~1").slice(0, 220),
        JSON.stringify({ [key]: value }, null, 2)
      );
    } else return textGroups(JSON.stringify(parsed, null, 2), false);
    return parts;
  }
  var zipSkipDir = /(^|\/)(?:node_modules|__MACOSX|\.git|\.svn|\.hg|__pycache__|\.venv|venv|env|virtualenv|\.idea|\.vscode|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.tox|dist|build|target|out|coverage|\.next|\.nuxt|\.cache|\.gradle|\.mvn)(\/|$)/i;
  var zipSkipFile = /(^|\/)(?:\.DS_Store|Thumbs\.db|desktop\.ini|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock)$/i;
  var zipDocExt = /* @__PURE__ */ new Set(["docx", "pptx", "pdf"]);
  var zipTextExt = /* @__PURE__ */ new Set(["md", "markdown", "rst", "txt", "json", "csv", "tsv", "ipynb", "yml", "yaml", "toml", "ini", "cfg", "conf", "xml", "html", "htm", "css", "scss", "less", "js", "mjs", "cjs", "jsx", "ts", "tsx", "vue", "svelte", "py", "java", "kt", "kts", "scala", "c", "h", "cc", "cpp", "cxx", "hpp", "cs", "go", "rs", "rb", "php", "swift", "sql", "sh", "bash", "zsh", "bat", "ps1", "lua", "r", "dart", "m", "gradle"]);
  var zipNoExt = /* @__PURE__ */ new Set(["readme", "makefile", "dockerfile", "procfile", "gemfile", "rakefile", "cmakelists"]);
  var zipManifest = /^(?:package\.json|pyproject\.toml|requirements\.txt|setup\.py|setup\.cfg|pom\.xml|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|cargo\.toml|go\.mod|cmakelists\.txt|makefile|dockerfile|docker-compose\.ya?ml|tsconfig\.json|vite\.config\.[cm]?[jt]s|next\.config\.[cm]?[jt]s|webpack\.config\.[cm]?[jt]s|composer\.json|pubspec\.yaml|\.env\.example)$/i;
  var zipMaxDecoded = 150 * 1024 * 1024;
  var zipMaxTextFile = 4 * 1024 * 1024;
  var zipMaxDocFile = 32 * 1024 * 1024;
  var zipMaxDocs = 8;
  var zipMaxTexts = 160;
  var zipSectionLimit = 280;
  var zipCharLimit = 28e4;
  function zipLabel(path) {
    const clean = String(path || "").replace(/\s+/g, " ").trim();
    return "\u538B\u7F29\u5305 \xB7 " + (clean.length > 200 ? "\u2026" + clean.slice(-199) : clean);
  }
  async function zipArchive(buffer) {
    const bytes = new Uint8Array(buffer);
    const entries = [];
    let totalFiles = 0;
    let skipped = 0;
    try {
      unzipSync(bytes, { filter(file) {
        if (file.name.endsWith("/")) return false;
        totalFiles++;
        const segments = file.name.split("/");
        const base = segments.at(-1) || "";
        const hiddenDir = segments.slice(0, -1).some((seg) => seg.startsWith("."));
        if (!base || hiddenDir || zipSkipDir.test(file.name) || zipSkipFile.test(file.name)) {
          skipped++;
          return false;
        }
        const dot = base.lastIndexOf(".");
        const ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
        entries.push({ name: file.name, base, lower: base.toLowerCase(), ext, size: file.originalSize || 0, depth: segments.length - 1 });
        return false;
      } });
    } catch {
      throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u538B\u7F29\u5305\uFF0C\u8BF7\u786E\u8BA4\u662F\u6807\u51C6 ZIP \u683C\u5F0F\uFF08\u53EF\u91CD\u65B0\u538B\u7F29\u540E\u518D\u4E0A\u4F20\uFF09\u3002");
    }
    const rankOf = (e) => {
      if (/^readme(?:\.[a-z0-9]+)?$/i.test(e.lower)) return 0;
      if (e.ext === "md" || e.ext === "markdown" || e.ext === "rst") return 1;
      if (zipManifest.test(e.lower)) return 2;
      if (e.ext === "txt") return /(^|\/)(docs?|documents?|文档)\//i.test(e.name) ? 1.5 : 3;
      if (zipDocExt.has(e.ext)) return 4;
      if (zipTextExt.has(e.ext) || e.ext === "" && zipNoExt.has(e.lower)) return 5;
      return -1;
    };
    const candidates = entries.map((e) => ({ ...e, rank: rankOf(e) })).filter((e) => e.rank >= 0 && (zipDocExt.has(e.ext) ? e.size <= zipMaxDocFile : e.size <= zipMaxTextFile)).sort((a, b) => a.rank - b.rank || a.depth - b.depth || a.name.length - b.name.length || (a.name < b.name ? -1 : 1));
    const textPicks = candidates.filter((e) => !zipDocExt.has(e.ext)).slice(0, zipMaxTexts);
    const docPicks = candidates.filter((e) => zipDocExt.has(e.ext)).slice(0, zipMaxDocs);
    const picked = new Map([...textPicks, ...docPicks].map((e) => [e.name, e]));
    let files = {};
    if (picked.size) {
      let decodedTotal = 0;
      try {
        files = unzipSync(bytes, { filter(file) {
          if (!picked.has(file.name)) return false;
          const size = file.originalSize || 0;
          if (decodedTotal + size > zipMaxDecoded) return false;
          decodedTotal += size;
          return true;
        } });
      } catch {
        files = {};
      }
    }
    const parts = [];
    let chars = 0;
    const push = (label, text) => {
      const value = String(text || "").trim();
      if (!value || parts.length >= zipSectionLimit || chars >= zipCharLimit) return;
      const room = zipCharLimit - chars;
      const holder = [];
      append(holder, label.slice(0, 240), value.length > room ? value.slice(0, room) : value);
      for (const part of holder) {
        if (parts.length >= zipSectionLimit || chars >= zipCharLimit) break;
        const left = zipCharLimit - chars;
        const piece = part.text.length > left ? { ...part, text: part.text.slice(0, left) } : part;
        parts.push(piece);
        chars += piece.text.length;
      }
    };
    const readable = textPicks.length + docPicks.length;
    const listed = [...textPicks, ...docPicks].slice(0, 100);
    const overview = [
      `\u538B\u7F29\u5305\u5171 ${totalFiles} \u4E2A\u6587\u4EF6\uFF08\u5DF2\u8DF3\u8FC7\u4F9D\u8D56\u3001\u6784\u5EFA\u4EA7\u7269\u3001\u9690\u85CF\u76EE\u5F55\u7B49 ${skipped} \u4E2A\uFF09\uFF1B\u53EF\u8BFB\u53D6\u6587\u5B57\u6216\u6587\u6863 ${candidates.length} \u4E2A${candidates.length > readable ? `\uFF0C\u672C\u6B21\u8BFB\u53D6\u524D ${readable} \u4E2A` : ""}\u3002`,
      ...listed.length ? ["\u4E3B\u8981\u6587\u4EF6\uFF1A", ...listed.map((e) => `- ${e.name}${e.size ? `\uFF08${Math.max(1, Math.round(e.size / 1024))} KB\uFF09` : ""}`)] : [],
      ...listed.length < candidates.length ? [`\u2026 \u5176\u4F59 ${candidates.length - listed.length} \u4E2A\u6587\u4EF6\u672A\u5217\u51FA\u3002`] : []
    ].join("\n");
    push("\u538B\u7F29\u5305 \xB7 \u76EE\u5F55\u603B\u89C8", overview);
    const perFileCap = { 0: 2e4, 1: 2e4, 1.5: 12e3, 2: 6e3, 3: 12e3, 4: 2e4, 5: 6e3 };
    for (const e of candidates) {
      if (parts.length >= zipSectionLimit || chars >= zipCharLimit) break;
      if (!picked.has(e.name)) continue;
      const data = files[e.name];
      if (!data || !data.length) continue;
      if (zipDocExt.has(e.ext)) {
        let sub = null;
        try {
          if (e.ext === "docx") sub = word(unpack(data));
          else if (e.ext === "pptx") sub = slides(unpack(data));
          else if (e.ext === "pdf") sub = await pdf(data);
        } catch {
          sub = null;
        }
        if (!sub || !sub.length) continue;
        let used = 0;
        for (const part of sub) {
          if (parts.length >= zipSectionLimit || chars >= zipCharLimit || used >= 2e4) break;
          const left = 2e4 - used;
          const text2 = part.text.length > left ? part.text.slice(0, left) : part.text;
          used += text2.length;
          push(zipLabel(e.name) + " \xB7 " + part.label, text2);
        }
        continue;
      }
      let text;
      try {
        text = new TextDecoder("utf-8").decode(data);
      } catch {
        continue;
      }
      if (!text.trim() || text.includes("\0")) continue;
      const bad = (text.match(/\uFFFD/g) || []).length;
      if (bad > text.length * 0.05 + 8) continue;
      const cap = perFileCap[e.rank] || 6e3;
      push(zipLabel(e.name), text.length > cap ? text.slice(0, cap) + "\n\u2026\uFF08\u5DF2\u622A\u53D6\u524D " + cap + " \u5B57\uFF0C\u5176\u4F59\u5185\u5BB9\u672A\u8BFB\u53D6\uFF09" : text);
    }
    return parts;
  }
  async function readMaterials(file) {
    if (!file.size || file.size > maxFile) throw new Error(`\u5355\u4E2A\u6587\u4EF6\u987B\u5927\u4E8E 0 B \u4E14\u4E0D\u8D85\u8FC7 ${maxFileLabel}\u3002`);
    const format = file.name.split(".").at(-1).toLowerCase();
    let parts;
    if (format === "docx") parts = word(unpack(await file.arrayBuffer()));
    else if (format === "pptx") parts = slides(unpack(await file.arrayBuffer()));
    else if (format === "pdf") {
      if (file.size > 60 * 1024 * 1024) throw new Error("PDF \u8D85\u8FC7 60 MiB\uFF0C\u6682\u4E0D\u89E3\u6790\u9875\u5185\u6587\u5B57\uFF0C\u5C06\u4EC5\u4FDD\u7559\u539F\u4EF6\u3002");
      parts = await pdf(await file.arrayBuffer());
    } else if (format === "zip") parts = await zipArchive(await file.arrayBuffer());
    else if (format === "json") parts = jsonGroups(await file.text());
    else if (format === "md" || format === "txt") parts = textGroups(await file.text(), format === "md");
    else throw new Error("\u652F\u6301 DOCX\u3001PPTX\u3001PDF\u3001Markdown\u3001TXT\u3001JSON \u548C ZIP \u538B\u7F29\u5305\u3002\u65E7\u7248 Word \u6216 PowerPoint \u53EF\u4EE5\u53E6\u5B58\u4E3A DOCX \u6216 PPTX\u3002");
    if (parts.length > 300 || parts.reduce((total, part) => total + part.text.length, 0) > 32e4) {
      throw new Error("\u6587\u5B57\u5185\u5BB9\u8FC7\u957F\uFF0C\u8BF7\u5C06\u6587\u4EF6\u62C6\u5206\u6210\u8F83\u5C0F\u7684\u6587\u4EF6\u3002");
    }
    return parts;
  }
  async function readResumeSnapshot(file) {
    const name = String(file?.name || "").toLowerCase();
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const isDocx = name.endsWith(".docx") || bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4;
    if (isDocx) {
      const files = unpack(buffer);
      const paragraphs = nodes(parseXml(files, "word/document.xml"), "p").map(paragraph);
      return parseResumeText(sanitizePlainText(paragraphs.join("\n")), { mergeWrapped: false });
    }
    const pages = await pdf(buffer, true);
    return parseResumeText(sanitizePlainText(pages.map((part) => part.text).join("\n")));
  }
  var md = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").replace(/[\\`*_{}\[\]<>#|]/g, (match) => "\\" + match);
  function exportProject(project, evidence, sources) {
    const evidenceIds = [...new Set(project.facts.flatMap((fact) => fact.evidenceIds))];
    const used = evidence.filter((item) => evidenceIds.includes(item.id));
    const labels = { pending: "\u5F85\u786E\u8BA4", user_confirmed: "\u672C\u4EBA\u5DF2\u786E\u8BA4", evidence_checked: "\u5DF2\u6838\u5BF9\u8BC1\u636E", disputed: "\u6709\u4E89\u8BAE", rejected: "\u5DF2\u5426\u51B3" };
    const scopes = { individual: "\u4E2A\u4EBA", team: "\u56E2\u961F", organization: "\u673A\u6784", unknown: "\u5F85\u786E\u8BA4" };
    const details = project.facts.flatMap((fact) => [
      "- " + md(fact.text),
      "  - \u5F52\u5C5E " + (scopes[fact.scope] || fact.scope) + " \xB7 \u6838\u9A8C " + (labels[fact.verification.status] || ""),
      ...fact.evidenceIds.filter((id) => used.some((item) => item.id === id)).map((id) => "  - [\u67E5\u770B\u8BC1\u636E](\u8BC1\u636E/" + encodeURIComponent(id) + ".md)")
    ]);
    const notes = {
      "\u9879\u76EE.md": [
        "# " + md(project.title),
        "",
        ...project.brief ? [
          "## \u9879\u76EE\u7B80\u4ECB",
          "",
          ...Object.entries({ overview: "\u9879\u76EE\u80CC\u666F", contribution: "\u6211\u7684\u5DE5\u4F5C", methods: "\u6280\u672F\u4E0E\u65B9\u6CD5", outcomes: "\u6210\u679C\u4E0E\u4EA4\u4ED8", notes: "\u6211\u7684\u8865\u5145" }).filter(([key]) => project.brief[key]).flatMap(([key, label]) => ["### " + label, "", md(project.brief[key]), ""])
        ] : [],
        ...details.length ? ["## \u5386\u53F2\u7ECF\u5386\u4E8B\u5B9E", "", ...details, ""] : [],
        "## \u8D44\u6599\u6E05\u5355",
        "",
        ...sources.map((source) => "- " + md(source.name)),
        ""
      ].join("\n"),
      "career-profile.json": JSON.stringify({
        format: "career-profile",
        schemaVersion: 1,
        exportMode: "with_excerpts",
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        experiences: [project],
        evidence: used
      }, null, 2)
    };
    for (const item of used) notes["\u8BC1\u636E/" + item.id + ".md"] = [
      "# " + md(item.label),
      "",
      item.location?.section ? "\u4F4D\u7F6E " + md(item.location.section) : "",
      item.url?.startsWith("https://") ? "<" + item.url.replace(/>/g, "%3E") + ">" : "",
      "",
      ...String(item.excerpt || "").split(/\r?\n/).map((line) => "> " + md(line)),
      ""
    ].join("\n");
    return zipSync(Object.fromEntries(Object.entries(notes).map(([path, text]) => [path, strToU8(text)])));
  }
  return __toCommonJS(project_material_readers_exports);
})();
