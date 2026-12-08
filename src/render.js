// 지도 그리기
import { G } from './state.js';
import { BIOMES, W, H } from './planet.js';
import { featName, natName, heroName, townName } from './chron.js';
import { wrapDx } from './civ.js';
import { holderLoc } from './treasure.js';
import { openRoutes } from './trade.js';
import { beastImage, dragonImage } from './portraits.js';
import { DRAGON_KINDS, dragonAlign } from './dragons.js';
import { BATTLE_RADIUS, drawBattleMark, recentBattleMarks, showsBattles } from './battleMap.js';
import { disasterMap, HAZARDS, showsDisasters } from './disasterMap.js';

export const LAYERS = { terrain: '지형', politics: '정치', species: '종족', faith: '신앙', moral: '선악', temp: '기온', precip: '강수', life: '생물', mystic: '신비', treasure: '보물', disaster: '재앙' };

export class MapView {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.base = document.createElement('canvas'); this.base.width = W; this.base.height = H;
    this.layer = document.createElement('canvas'); this.layer.width = W; this.layer.height = H;
    this.hazardCanvas = document.createElement('canvas'); this.hazardCanvas.width = W; this.hazardCanvas.height = H;
    this.mode = 'politics'; this.labels = true;
    this.view = { scale: 2, ox: 0, oy: 0 };
    this.detail = true; try { this.detail = localStorage.getItem('newworld.detail') !== '0'; } catch { }
    this.tiles = new Map(); this.genSpent = 0;
    this.hover = null; this.sel = null; this.alpha = 1;
    this.bindInput();
    // 지도 칸의 크기가 달라지면 언제든 다시 맞춘다.
    // 창이 최소화되었거나 탭이 숨어 있을 때 resize가 오면 가로세로가 0으로 읽혀,
    // 그 뒤로 10×10짜리 지도가 되어 화면이 까맣게 남는 일이 있었다
    if (window.ResizeObserver) new ResizeObserver(() => { const r = this.cv.getBoundingClientRect(); if (r.width > 0 && r.height > 0) this.fit(); }).observe(this.cv);
  }
  fit() {
    const r = this.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!(r.width > 0 && r.height > 0)) return; // 숨어 있을 때는 그대로 둔다
    this.cv.width = Math.max(10, r.width * dpr); this.cv.height = Math.max(10, r.height * dpr); this.dpr = dpr;
    const minScale = Math.max(this.cv.width / W, this.cv.height / H);
    if (!this.fitted) { this.view.scale = minScale; this.view.ox = 0; this.view.oy = (H - this.cv.height / minScale) / 2; this.fitted = true; }
    this.view.scale = Math.max(this.view.scale, minScale * 0.98);
    this.clampY();
  }
  clampY() { const v = this.view; const vh = this.cv.height / v.scale; v.oy = Math.max(0, Math.min(H - vh, v.oy)); if (vh > H) v.oy = (H - vh) / 2; }

  // 확대해도 매끄럽도록 격자의 2배 해상도로 지형을 그린다
  buildBase() {
    const P = G.P, U = 2, BW = W * U, BH = H * U;
    if (this.base.width !== BW) { this.base.width = BW; this.base.height = BH; }
    const N = W * H;
    // 칸마다: 땅다움(+면 땅, -면 물), 땅 색, 물 색
    const landness = new Float32Array(N), cl = new Float32Array(N * 3), cw = new Float32Array(N * 3), isW = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const e = P.elev[i], b = P.biome[i];
      const water = e <= 0 || P.lake[i];
      isW[i] = water ? 1 : 0;
      if (water) {
        let r, g, bl;
        if (P.lake[i]) { r = 58; g = 112; bl = 160; landness[i] = -0.06; }
        else { const t = Math.min(1, -e * 1.4); r = 56 - 38 * t; g = 110 - 68 * t; bl = 160 - 74 * t; landness[i] = Math.min(-0.015, e); if (b === 2) { r = 210; g = 222; bl = 234; } }
        cw[i * 3] = r; cw[i * 3 + 1] = g; cw[i * 3 + 2] = bl;
      } else {
        let [r, g, bl] = BIOMES[b].color;
        const hi = Math.max(0, e - 0.55) * 0.8;
        r += (230 - r) * hi; g += (225 - g) * hi; bl += (220 - bl) * hi;
        cl[i * 3] = r; cl[i * 3 + 1] = g; cl[i * 3 + 2] = bl; landness[i] = Math.max(0.015, e);
      }
    }
    const nz = P.nE, ehi = new Float32Array(BW * BH), img = this.base.getContext('2d').createImageData(BW, BH), d = img.data;
    const col = new Float32Array(BW * BH * 3);
    for (let Y = 0; Y < BH; Y++) {
      const fy = Math.max(0, Math.min(H - 1.001, (Y + 0.5) / U - 0.5)), y0 = Math.floor(fy), ty = fy - y0, y1 = Math.min(H - 1, y0 + 1);
      const la = (0.5 - (Y + 0.5) / BH) * Math.PI, cla = Math.cos(la), sla = Math.sin(la);
      for (let X = 0; X < BW; X++) {
        let fx = (X + 0.5) / U - 0.5; const x0 = Math.floor(fx), tx = fx - x0;
        const xa = (x0 + W) % W, xb = (x0 + 1) % W;
        const ids = [y0 * W + xa, y0 * W + xb, y1 * W + xa, y1 * W + xb], ws = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
        let e = 0; for (let k = 0; k < 4; k++) e += landness[ids[k]] * ws[k];
        const lo = ((X + 0.5) / BW) * 2 * Math.PI - Math.PI;
        const n = nz(cla * Math.cos(lo) * 14, cla * Math.sin(lo) * 14, sla * 14) * 0.6 + nz(cla * Math.cos(lo) * 40, cla * Math.sin(lo) * 40, sla * 40) * 0.4;
        e += n * 0.035;
        const o = Y * BW + X; ehi[o] = e;
        // 땅이면 땅 칸들의 색만, 물이면 물 칸들의 색만 섞는다
        const land = e > 0;
        let r = 0, g = 0, bl = 0, wsum = 0;
        for (let k = 0; k < 4; k++) { const i = ids[k]; if (!!isW[i] === land) continue; const src = land ? cl : cw; r += src[i * 3] * ws[k]; g += src[i * 3 + 1] * ws[k]; bl += src[i * 3 + 2] * ws[k]; wsum += ws[k]; }
        if (wsum > 0) { r /= wsum; g /= wsum; bl /= wsum; } else if (land) { r = 196; g = 184; bl = 140; } else { r = 64; g = 120; bl = 168; }
        if (land) { const t = 1 + n * 0.08; r *= t; g *= t; bl *= t; }
        col[o * 3] = r; col[o * 3 + 1] = g; col[o * 3 + 2] = bl;
      }
    }
    for (let Y = 0; Y < BH; Y++) for (let X = 0; X < BW; X++) {
      const o = Y * BW + X; let r = col[o * 3], g = col[o * 3 + 1], bl = col[o * 3 + 2];
      const e = ehi[o];
      if (e > 0) {
        const nw = ehi[Math.max(0, Y - 1) * BW + (X - 1 + BW) % BW];
        const sh = Math.max(0.75, Math.min(1.2, 1 + (e - nw) * 22));
        r *= sh; g *= sh; bl *= sh;
        if (e < 0.02) { r = r * 0.8 + 210 * 0.2; g = g * 0.8 + 196 * 0.2; bl = bl * 0.8 + 150 * 0.2; } // 바닷가 모래
      } else if (e > -0.03) { r += 18; g += 22; bl += 18; } // 얕은 물가
      d[o * 4] = r; d[o * 4 + 1] = g; d[o * 4 + 2] = bl; d[o * 4 + 3] = 255;
    }
    this.base.getContext('2d').putImageData(img, 0, 0);
    this.cells = { landness, cl, cw, isW };
    this.tiles = new Map(); // 지형이 바뀌면 고해상도 조각을 다시 그린다
    this.buildAmbient();
    this.buildRivers();
    G.flags.terrain = false;
  }

  // 강: 물줄기를 이어 부드러운 곡선으로
  buildRivers() {
    const P = G.P, N = W * H;
    const cls = i => { if (P.elev[i] <= 0) return -1; const f = P.flow[i]; return f >= P.RIV.great ? 2 : f >= P.RIV.river ? 1 : f >= P.RIV.stream ? 0 : -1; };
    const hasUp = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (cls(i) >= 0 && !P.lake[i]) { const d = P.down[i]; if (d >= 0) hasUp[d] = 1; }
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    const seen = new Uint8Array(N);
    const pt = i => [i % W + 0.5, ((i / W) | 0) + 0.5];
    for (let s = 0; s < N; s++) {
      if (cls(s) < 0 || P.lake[s] || hasUp[s]) continue;
      // 상류 끝에서 하류로 따라간다
      let chain = [s], c = s;
      while (true) {
        const d = P.down[c]; if (d < 0) break;
        chain.push(d);
        if (P.elev[d] <= 0 || P.lake[d] || seen[d]) break;
        seen[d] = 1; c = d;
      }
      // 같은 굵기끼리 끊어 그린다
      let k0 = 0;
      for (let k = 1; k <= chain.length; k++) {
        const ck = k < chain.length ? Math.max(0, cls(chain[k - 1])) : -9;
        const c0 = Math.max(0, cls(chain[k0]));
        if (k === chain.length || ck !== c0) {
          const seg = chain.slice(k0, Math.min(chain.length, k + 1)).map(pt);
          // 경도 끝을 넘는 곳은 끊는다
          let path = paths[c0], start = true;
          for (let j = 0; j < seg.length; j++) {
            const [x, y] = seg[j];
            if (start) { path.moveTo(x, y); start = false; continue; }
            const [px, py] = seg[j - 1];
            if (Math.abs(x - px) > W / 2) { path.moveTo(x, y); continue; }
            const mx = (px + x) / 2, my = (py + y) / 2;
            path.quadraticCurveTo(px, py, mx, my);
            if (j === seg.length - 1) path.lineTo(x, y);
          }
          k0 = k - 1 >= k0 ? k - 1 : k0; k0 = k - 1;
        }
      }
    }
    this.rivers = paths;
  }

  buildLayer() {
    const S = G.S, P = G.P, ctx = this.layer.getContext('2d');
    const img = ctx.createImageData(W, H), d = img.data;
    const regionColor = new Array(P.regions.length).fill(null);
    const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0) * 255, f(8) * 255, f(4) * 255]; };
    const m = this.mode;
    if (m === 'politics' || m === 'species' || m === 'faith' || m === 'moral') {
      for (const r of P.regions) {
        const o = S.owner[r.id]; if (o < 0) continue;
        const n = S.nations[o];
        if (m === 'politics') regionColor[r.id] = [...hsl(n.hue, 60, 52), 95];
        else if (m === 'species') { const tid = G.townAtRegion[r.id]; const sp = tid != null ? S.towns[tid].sp : n.sp; regionColor[r.id] = [...hsl(speciesHue(sp), 70, 50), 130]; }
        else if (m === 'faith') { if (n.faith == null) regionColor[r.id] = [120, 120, 120, 90]; else { const f = S.faiths[n.faith]; const im = f.deity != null ? S.imms[f.deity] : null; regionColor[r.id] = [...hexRgb(im ? im.color : '#d9cfa6'), 140]; } }
        else { const s = (n.moral.mercy + n.moral.honesty + n.moral.tolerance + n.moral.honor) / 4; regionColor[r.id] = s >= 0 ? [90, 170, 255, 60 + 160 * Math.min(1, s * 1.8)] : [230, 60, 50, 60 + 160 * Math.min(1, -s * 1.8)]; }
      }
    } else if (m === 'mystic') {
      for (const c of S.curses) if (c.active && c.target.t === 'region') regionColor[c.target.id] = c.kind === 'bless' ? [240, 200, 80, 120] : [170, 40, 170, 140];
    }
    if(m==='disaster') {
      this.borders=new Path2D();
      G.flags.politics=false;
      return;
    }
    let maxRich = 1;
    if (m === 'life') for (const p of S.pops) maxRich = Math.max(maxRich, Object.keys(p).length);
    for (let i = 0; i < W * H; i++) {
      const o = i * 4; let c = null;
      if (m === 'temp') { const t = P.temp[i]; const u = Math.max(0, Math.min(1, (t + 25) / 55)); c = [255 * u, 80 + 60 * (1 - Math.abs(u - 0.5) * 2), 255 * (1 - u), 150]; }
      else if (m === 'precip') { if (P.elev[i] > 0) { const u = Math.min(1, P.precip[i]); c = [200 * (1 - u), 120 + 80 * u, 60 + 190 * u, 160]; } }
      else if (m === 'life') { const k = Object.keys(S.pops[P.regionOf[i]]).length; if (k) { const u = k / maxRich; c = [40 + 200 * u, 200 * u + 30, 60, 150]; } }
      else c = regionColor[P.regionOf[i]];
      if (c) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3]; }
    }
    ctx.putImageData(img, 0, 0);
    // 국경선
    const bp = new Path2D();
    if (m !== 'terrain' && m !== 'temp' && m !== 'precip' && m !== 'life') {
      const own = i => S.owner[P.regionOf[i]];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, a = own(i);
        const r = y * W + (x + 1) % W, b = own(r);
        if (a !== b && (a >= 0 || b >= 0)) { bp.moveTo(x + 1, y); bp.lineTo(x + 1, y + 1); }
        if (y < H - 1) { const c2 = own(i + W); if (a !== c2 && (a >= 0 || c2 >= 0)) { bp.moveTo(x, y + 1); bp.lineTo(x + 1, y + 1); } }
      }
    }
    this.borders = bp;
    G.flags.politics = false;
  }

  copies() { // 화면에 보이는 지도 복사본의 x 오프셋들
    const v = this.view, width = this.cv.width;
    const memo = this.visibleCopies;
    if (memo?.ox === v.ox && memo.scale === v.scale && memo.width === width) return memo.out;
    const vw = width / v.scale;
    const out = []; const k0 = Math.floor(v.ox / W) - 1;
    for (let k = k0; k * W < v.ox + vw; k++) if ((k + 1) * W > v.ox) out.push(k * W);
    this.visibleCopies = { ox: v.ox, scale: v.scale, width, out };
    return out;
  }
  toScreen(x, y) { // 가장 가까운 복사본 기준
    const v = this.view; let dx = x - v.ox; dx = ((dx % W) + W) % W;
    return [dx * v.scale, (y - v.oy) * v.scale];
  }

  draw() {
    const S = G.S, P = G.P, ctx = this.ctx, v = this.view;
    if (G.flags.terrain) this.buildBase();
    if (G.flags.politics) this.buildLayer();
    this.genSpent = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1830'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const dpr = this.dpr || 1;
    const full=this.mode==='disaster', hazard=showsDisasters(this.mode)?disasterMap(S,P):null;
    const zones=full?hazard.zones:hazard?.activeZones;
    const key=hazard?(full?'full:'+hazard.layerKey:'active:'+hazard.activeKey):null;
    if(zones?.size&&(this.disasterLayer!==key||this.disasterPlanet!==P)) {
      const layer=this.hazardCanvas.getContext('2d'), img=layer.createImageData(W,H);
      for(const [rid,event] of zones) {
        const [r,g,b]=HAZARDS[event.kind].rgb;
        for(const pos of P.regions[rid].cells) {
          const i=pos*4; img.data[i]=r; img.data[i+1]=g; img.data[i+2]=b; img.data[i+3]=event.active?(full?158:132):106;
        }
      }
      layer.putImageData(img,0,0);
      this.disasterLayer=key;
      this.disasterPlanet=P;
    }
    for (const off of this.copies()) {
      ctx.setTransform(v.scale, 0, 0, v.scale, (off - v.ox) * v.scale, -v.oy * v.scale);
      ctx.drawImage(this.base, 0, 0, W, H);
      if (this.detail) this.drawTiles(ctx, off);
      ctx.strokeStyle = 'rgba(64,122,190,0.9)'; ctx.lineCap = 'round';
      const zf = Math.min(3, Math.max(1, v.scale / dpr / 3));
      ctx.lineJoin = 'round';
      if (v.scale / dpr > 1.6) { ctx.lineWidth = 0.7 * zf * dpr / v.scale; ctx.globalAlpha = 0.75; ctx.stroke(this.rivers[0]); ctx.globalAlpha = 1; }
      ctx.lineWidth = 1.2 * zf * dpr / v.scale; ctx.stroke(this.rivers[1]);
      ctx.lineWidth = 2 * zf * dpr / v.scale; ctx.stroke(this.rivers[2]);
      if (this.mode !== 'terrain' && !full) { ctx.drawImage(this.layer, 0, 0); ctx.strokeStyle = 'rgba(20,16,12,0.55)'; ctx.lineWidth = 1 * dpr / v.scale; ctx.stroke(this.borders); }
      if (zones?.size) ctx.drawImage(this.hazardCanvas,0,0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.detail && !['temp', 'precip', 'life'].includes(this.mode)) this.drawAmbient();
    this.drawThings();
    if(hazard)this.drawHazardMarks(full?hazard.records:hazard.defaultRecords);
  }

  drawHazardMarks(records) {
    const ctx=this.ctx,d=this.dpr||1,v=this.view;
    ctx.save();
    ctx.font='bold '+(16*d)+'px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    const copies = this.copies();
    for(let i = records.length - 1; i >= 0; i--) {
      const e = records[i], style=HAZARDS[e.kind];
      for(const off of copies){
        const x=(e.x+off-v.ox)*v.scale,y=(e.y-v.oy)*v.scale;
        if(x<-22*d||y<-22*d||x>this.cv.width+22*d||y>this.cv.height+22*d)continue;
        ctx.beginPath();ctx.arc(x,y,(e.active?15:12)*d,0,2*Math.PI);
        ctx.fillStyle=e.active?'#2b1917':'#16222a';ctx.fill();
        ctx.strokeStyle=style.color;ctx.lineWidth=(e.active?3:1.5)*d;
        ctx.setLineDash(e.active?[]:[2*d,2*d]);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=style.color;
        if(e.kind==='volcano'){
          ctx.beginPath();ctx.moveTo(x-8*d,y+6*d);ctx.lineTo(x-2*d,y-3*d);
          ctx.lineTo(x+2*d,y-3*d);ctx.lineTo(x+8*d,y+6*d);ctx.closePath();ctx.fill();
          ctx.lineWidth=d;ctx.beginPath();ctx.moveTo(x,y-5*d);ctx.quadraticCurveTo(x-3*d,y-9*d,x+d,y-10*d);ctx.stroke();
        } else ctx.fillText(style.glyph,x,y);
      }
    }
    ctx.restore();
  }

  // ── 확대했을 때의 고해상도 지형 (보기용: 세계의 난수를 쓰지 않는다) ──
  // 조각 하나는 256×256 화소. 확대 배율에 맞춰 한 칸을 4·8·16·32 화소로 그리고, 화면에 보이는 것만 만들어 둔다.
  drawTiles(ctx, off) {
    const v = this.view, ppc = v.scale; // 한 칸이 화면에서 차지하는 화소
    if (ppc < 3.2 || !this.cells) return;
    const U = ppc < 6 ? 4 : ppc < 12 ? 8 : ppc < 22 ? 16 : 32, C = 256 / U;
    const x0 = v.ox - off, x1 = x0 + this.cv.width / v.scale, y0 = v.oy, y1 = y0 + this.cv.height / v.scale;
    const tx0 = Math.max(0, Math.floor(x0 / C)), tx1 = Math.min(W / C - 1, Math.floor(x1 / C));
    const ty0 = Math.max(0, Math.floor(y0 / C)), ty1 = Math.min(H / C - 1, Math.floor(y1 / C));
    if (tx1 < tx0 || ty1 < ty0) return;
    const cx = (x0 + x1) / 2 / C, cy = (y0 + y1) / 2 / C, want = [];
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const key = U + ':' + tx + ':' + ty, t = this.tiles.get(key);
      if (t) { this.tiles.delete(key); this.tiles.set(key, t); ctx.drawImage(t, tx * C, ty * C, C, C); }
      else want.push([Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy), tx, ty, key]);
    }
    // 한 화면에 쓰는 시간을 아껴 가운데부터 조금씩 만든다
    want.sort((a, b) => a[0] - b[0]);
    // 한 장면에 조각을 만드는 데 14ms까지만 쓴다(나머지는 다음 장면에). 없는 조각 자리는 바탕 그림이 대신 보인다
    for (const [, tx, ty, key] of want) {
      if (this.genSpent >= 14) break;
      const s0 = performance.now();
      const t = this.genTile(U, tx, ty); this.tiles.set(key, t); ctx.drawImage(t, tx * C, ty * C, C, C);
      this.genSpent += performance.now() - s0;
    }
    while (this.tiles.size > 140) this.tiles.delete(this.tiles.keys().next().value);
  }
  genTile(U, tx, ty) {
    const P = G.P, { landness, cl, cw, isW } = this.cells, nz = P.nE;
    const S = 256, B = S + 2, C = S / U, gx0 = tx * C, gy0 = ty * C;
    const E = new Float32Array(B * B), R = new Float32Array(B * B * 3), BIO = new Uint8Array(B * B);
    for (let Y = 0; Y < B; Y++) {
      const wy = gy0 + (Y - 0.5) / U, fy = Math.max(0, Math.min(H - 1.001, wy - 0.5)), y0 = Math.floor(fy), ty_ = fy - y0, y1 = Math.min(H - 1, y0 + 1);
      const la = (0.5 - wy / H) * Math.PI, cla = Math.cos(la), sla = Math.sin(la);
      for (let X = 0; X < B; X++) {
        const wx = gx0 + (X - 0.5) / U, fx = wx - 0.5, xf = Math.floor(fx), tx_ = fx - xf;
        const xa = ((xf % W) + W) % W, xb = (xa + 1) % W;
        const ids = [y0 * W + xa, y0 * W + xb, y1 * W + xa, y1 * W + xb], ws = [(1 - tx_) * (1 - ty_), tx_ * (1 - ty_), (1 - tx_) * ty_, tx_ * ty_];
        let e = 0; for (let k = 0; k < 4; k++) e += landness[ids[k]] * ws[k];
        const lo = (wx / W) * 2 * Math.PI - Math.PI, px = cla * Math.cos(lo), py = cla * Math.sin(lo);
        // 바탕 그림과 같은 굵은 결(해안선이 어긋나지 않게) + 확대해야 보이는 잔결
        const n = nz(px * 14, py * 14, sla * 14) * 0.6 + nz(px * 40, py * 40, sla * 40) * 0.4;
        let dn = nz(px * 120, py * 120, sla * 120) * 0.55 + nz(px * 330, py * 330, sla * 330) * 0.3;
        if (U >= 16) dn += nz(px * 900, py * 900, sla * 900) * 0.15;
        e += n * 0.035;
        if (e > 0.01) e += dn * 0.022 * (0.35 + Math.min(1.2, e * 2.2)); else e += dn * 0.006;
        // 높은 땅에는 능선을 세운다(골이 파인 결): 산이 띠가 아니라 봉우리와 골짜기로 보이게
        if (e > 0.3) {
          const mt = Math.min(1, (e - 0.3) / 0.25);
          const r1 = 1 - Math.abs(nz(px * 70, py * 70, sla * 70)), r2 = 1 - Math.abs(nz(px * 190, py * 190, sla * 190));
          e += (r1 * r1 * 0.65 + r2 * r2 * 0.35 - 0.45) * 0.12 * mt;
        }
        const o = Y * B + X; E[o] = e;
        const land = e > 0;
        let r = 0, g = 0, bl = 0, wsum = 0, bi = 0, bw = -1;
        for (let k = 0; k < 4; k++) { const i = ids[k]; if (ws[k] > bw) { bw = ws[k]; bi = P.biome[i]; } if (!!isW[i] === land) continue; const src = land ? cl : cw; r += src[i * 3] * ws[k]; g += src[i * 3 + 1] * ws[k]; bl += src[i * 3 + 2] * ws[k]; wsum += ws[k]; }
        if (wsum > 0) { r /= wsum; g /= wsum; bl /= wsum; } else if (land) { r = 196; g = 184; bl = 140; } else { r = 64; g = 120; bl = 168; }
        if (land) { const t = 1 + n * 0.08 + dn * 0.07; r *= t; g *= t; bl *= t; }
        R[o * 3] = r; R[o * 3 + 1] = g; R[o * 3 + 2] = bl; BIO[o] = bi;
      }
    }
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const c2 = cv.getContext('2d'), img = c2.createImageData(S, S), d = img.data;
    const K = 5.5 * U / 8; // 칸 하나의 거리로 기울기를 재고, 산이 도드라지게 키운다
    const hash = (a, b) => { let h = (a * 374761393 + b * 668265263 + U * 2246822519) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
      const o = (Y + 1) * B + X + 1, e = E[o];
      let r = R[o * 3], g = R[o * 3 + 1], bl = R[o * 3 + 2];
      const gxp = tx * S + X, gyp = ty * S + Y, hz = hash(gxp, gyp);
      if (e > 0) {
        // 입체 음영: 북서쪽에서 비추는 빛
        const dzx = (E[o + 1] - E[o - 1]) * K, dzy = (E[o + B] - E[o - B]) * K;
        let sh = 1 - (dzx + dzy) * 4.2 * (0.5 + Math.min(1, e * 2));
        sh = Math.max(0.5, Math.min(1.28, sh));
        const bi = BIO[o];
        // 숲은 나무 그늘이 점점이, 사막은 모래결, 높은 산은 바위와 눈
        if (bi === 6 || bi === 4 || bi === 9 || bi === 12) { if (hz > 0.62) sh *= 0.8 - (hz - 0.62) * 0.4; else if (hz < 0.08) sh *= 1.08; }
        else if (bi === 7) sh *= 1 + Math.sin((gxp * 0.9 + gyp * 0.35) / U * 6 + e * 90) * 0.04;
        else if (bi === 5 || bi === 8 || bi === 10) { if (hz > 0.9) sh *= 0.9; }
        if (e > 0.42) { const rock = Math.min(1, (e - 0.42) * 5); r += (128 - r) * rock * 0.5; g += (120 - g) * rock * 0.5; bl += (112 - bl) * rock * 0.5; }
        // 눈은 가장 높은 봉우리에만, 가파른 비탈에는 덜 쌓인다
        const slope = Math.abs(dzx) + Math.abs(dzy);
        const snowAt = 0.68 + (hz - 0.5) * 0.02 + slope * 0.35;
        if (e > snowAt) { const sn = Math.min(1, (e - snowAt) * 18); r += (238 - r) * sn; g += (241 - g) * sn; bl += (246 - bl) * sn; }
        r *= sh; g *= sh; bl *= sh;
        if (e < 0.012) { const s2 = 1 - e / 0.012; r += (214 - r) * 0.35 * s2; g += (198 - g) * 0.35 * s2; bl += (152 - bl) * 0.35 * s2; } // 모래톱
      } else {
        if (e > -0.012) { const f = 1 + e / 0.012; r += (190 - r) * 0.35 * f; g += (215 - g) * 0.35 * f; bl += (225 - bl) * 0.35 * f; } // 파도 거품
        else if (e > -0.03) { r += 16; g += 20; bl += 16; }
        if (hz > 0.985) { r += 18; g += 22; bl += 26; } // 물결 반짝임
      }
      const q = (Y * S + X) * 4; d[q] = r; d[q + 1] = g; d[q + 2] = bl; d[q + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    return cv;
  }

  // ── 살아 있는 풍경: 산에 걸린 구름, 바다의 물고기 떼 (보기용: 세계의 난수를 쓰지 않는다) ──
  buildAmbient() {
    const P = G.P, hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const elev = (x, y) => { y = Math.max(0, Math.min(H - 1, y | 0)); x = ((x | 0) % W + W) % W; return P.lake[y * W + x] ? -0.05 : P.elev[y * W + x]; };
    const all = (x, y, r, f) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (!f(elev(x + Math.cos(a) * r, y + Math.sin(a) * r))) return false; } return f(elev(x, y)); };
    const clouds = [], fish = [];
    // 구름: 높은 산 위에 (높을수록 자주, 크게)
    for (let y = 4; y < H - 4; y += 5) for (let x = 0; x < W; x += 5) {
      const e = elev(x, y), h = hash(x, y, 1);
      if (e > 0.4 && h < 0.25 + (e - 0.4) * 1.6) clouds.push({ x: x + hash(x, y, 2) * 5, y: y + hash(x, y, 3) * 5, size: 3.5 + (e - 0.4) * 9 + hash(x, y, 4) * 3, ph: hash(x, y, 5) * 100, sp: 0.6 + hash(x, y, 6) * 0.8 });
    }
    // 물고기 떼: 뭍 가까운 바다에 촘촘히, 넓은 바다에도 드문드문
    for (let y = 2; y < H - 2; y += 3) for (let x = 0; x < W; x += 3) {
      const e = elev(x, y), h = hash(x, y, 7);
      if (e > 0 || !all(x, y, 0.8, v => v <= 0)) continue;
      const coast = !all(x, y, 4, v => v <= 0);
      if (h < (coast ? 0.45 : 0.07)) fish.push({ x: x + hash(x, y, 16) * 3, y: y + hash(x, y, 17) * 3, ph: hash(x, y, 8) * 100, n: 8 + (hash(x, y, 9) * 10 | 0), dir: hash(x, y, 10) < 0.5 ? 1 : -1 });
    }
    this.ambient = { clouds, fish };
    // 구름 그림: 몽실한 덩이 몇 개를 겹친 흰 구름 하나와 그 그림자
    const mk = (col) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 80; const g = c.getContext('2d');
      for (const [px, py, pr] of [[40, 46, 26], [64, 36, 30], [88, 46, 24], [56, 52, 22], [76, 54, 20]]) {
        const gr = g.createRadialGradient(px, py, 0, px, py, pr); gr.addColorStop(0, col(0.95)); gr.addColorStop(0.6, col(0.6)); gr.addColorStop(1, col(0));
        g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
      }
      return c;
    };
    this.cloudImg = mk(a => `rgba(250,252,255,${a})`);
    this.cloudShadow = mk(a => `rgba(10,20,30,${a})`);
  }
  drawAmbient() {
    const A = this.ambient; if (!A) return;
    const ctx = this.ctx, v = this.view, dpr = this.dpr || 1, sc = v.scale, t = performance.now() / 1000;
    const ppc = sc / dpr; // 한 칸이 CSS 화소로 몇인지
    // 구름: 바람 따라 산 위를 흘러가다 옅어지고, 다시 피어난다. 위도마다 바람의 방향이 다르다
    if (ppc > 0.7) {
      const fade = Math.min(1, (ppc - 0.7) / 1.5);
      for (const c of A.clouds) {
        const lat = c.y / H, wind = lat < 0.33 || lat > 0.67 ? 1 : -1;
        const life = ((t * 0.045 * c.sp + c.ph) % 1 + 1) % 1; // 0→1 한살이
        const dx = (life - 0.5) * 8 * wind, al = Math.sin(life * Math.PI) * 0.75 * fade;
        if (al < 0.03) continue;
        const w = Math.max(26 * dpr, Math.min(c.size * sc * 1.3, 320 * dpr)), h = w * 0.62;
        this.each(c.x + dx, c.y, (sx, sy) => {
          ctx.globalAlpha = al * 0.35; ctx.drawImage(this.cloudShadow, sx - w / 2 + w * 0.18, sy - h / 2 + h * 0.45, w, h);
          ctx.globalAlpha = al; ctx.drawImage(this.cloudImg, sx - w / 2, sy - h / 2, w, h);
        });
      }
      ctx.globalAlpha = 1;
    }
    // 물고기 떼: 아주 가까이 확대해야 보인다. 은빛으로 반짝이며 맴돈다
    if (ppc > 11) {
      const al = Math.min(1, (ppc - 11) / 5);
      const fr = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
      for (const f of A.fish) {
        // 떼 전체가 천천히 방향을 틀며 떠돈다
        const ang = f.ph + t * 0.12 * f.dir, cx = f.x + Math.cos(t * 0.05 + f.ph) * 0.5, cy = f.y + Math.sin(t * 0.07 + f.ph) * 0.35;
        this.each(cx, cy, (sx, sy) => {
          const R = Math.max(8 * dpr, Math.min(1.0 * sc, 28 * dpr)), ca = Math.cos(ang), sa = Math.sin(ang);
          for (let k = 0; k < f.n; k++) {
            // 길쭉한 떼 안에서 저마다의 자리, 조금씩 흔들리며 같은 쪽을 본다
            const u = (fr(f.ph, k) - 0.5) * R * 1.8 + Math.sin(t * 1.1 + k) * R * 0.08, w = (fr(k, f.ph) - 0.5) * R * 0.7 + Math.cos(t * 0.9 + k * 1.7) * R * 0.06;
            const px = sx + u * ca - w * sa, py = sy + u * sa + w * ca, gl = Math.sin(t * 2.3 + k * 2.1 + f.ph);
            ctx.globalAlpha = al * (gl > 0.92 ? 0.95 : 0.55); ctx.fillStyle = gl > 0.92 ? '#eef8ff' : '#9fbfd2';
            ctx.save(); ctx.translate(px, py); ctx.rotate(ang + Math.sin(t * 4 + k) * 0.25); ctx.beginPath(); ctx.ellipse(0, 0, 2.4 * dpr, 0.85 * dpr, 0, 0, 7); ctx.fill(); ctx.restore();
          }
        });
      }
      ctx.globalAlpha = 1;
    }
  }

  each(x, y, fn) { // 모든 복사본 위치에 대해
    const v = this.view;
    for (const off of this.copies()) { const sx = (x + off - v.ox) * v.scale, sy = (y - v.oy) * v.scale; if (sx > -60 && sx < this.cv.width + 60 && sy > -40 && sy < this.cv.height + 40) fn(sx, sy); }
  }

  drawThings() {
    const S = G.S, P = G.P, ctx = this.ctx, v = this.view, dpr = this.dpr || 1, a = this.alpha;
    const big = v.scale / dpr * (W / 512);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // 지명
    if (this.labels) {
      for (const f of P.features) {
        if (f.inactive) continue;
        const nm = featName(f.id); if (!nm) continue;
        const show = { continent: 0, ocean: 0, sea: 2.2, island: 3.2, mountains: 2.6, desert: 2.6, jungle: 2.8, forest: 3.4, river: 3.6, lake: 3.8 }[f.type];
        if (big < show) continue;
        const sea = f.type === 'ocean' || f.type === 'sea' || f.type === 'river' || f.type === 'lake';
        const sz = (f.type === 'continent' || f.type === 'ocean' ? 15 : 11) * dpr;
        ctx.font = `${f.type === 'continent' || f.type === 'ocean' ? '600 ' : ''}${f.type === 'ocean' || f.type === 'sea' ? 'italic ' : ''}${sz}px "Noto Serif KR", serif`;
        this.each(f.x, f.y, (sx, sy) => {
          ctx.fillStyle = sea ? 'rgba(200,225,255,0.75)' : 'rgba(255,248,230,0.85)';
          ctx.strokeStyle = 'rgba(10,10,20,0.6)'; ctx.lineWidth = 3 * dpr; ctx.strokeText(nm, sx, sy); ctx.fillText(nm, sx, sy);
        });
      }
    }
    // 레이어마다 필요한 것만 보인다
    const m = this.mode, civMode = ['politics', 'species', 'faith', 'moral'].includes(m), myst = m === 'mystic';
    // 성소
    if (myst) for (const s of S.sites) {
      this.each(s.x, s.y, (sx, sy) => {
        if (s.sanctum) ringDot(ctx, sx, sy, 5.5 * dpr, '#fff6c0');
        else if (s.mystery) sparkle(ctx, sx, sy, 5.5 * dpr, '#d9a8ff');
        else temple(ctx, sx, sy, 4.5 * dpr, '#f2e2a0');
        if (big > 2.5 && (s.sanctum || s.mystery)) { ctx.font = `${10 * dpr}px sans-serif`; ctx.fillStyle = 'rgba(255,240,190,0.9)'; ctx.fillText(s.sanctum ? (S.imms[s.imm]?.name || '') : s.kind, sx, sy - 10 * dpr); }
      });
    }
    // 정착지: 멀리서는 기호, 가까이 확대하면 인구에 맞는 집과 성벽 무더기 (지형 지도에서도 가까이서는 보인다)
    const near = v.scale / dpr > 7;
    if (civMode || (m === 'terrain' && near)) for (const t of S.towns) {
      if (t.ruined != null) {
        if (t.rebuiltAs != null) continue;
        const trace = S.year - t.ruined >= 250;
        if (big > (trace ? 3.2 : 2.2)) this.each(t.x, t.y, (sx, sy) => {
          if (near && !trace) drawRuin(ctx, sx, sy, t, dpr, v.scale / dpr);
          ctx.strokeStyle = trace ? 'rgba(150,130,110,0.45)' : 'rgba(110,85,60,0.9)'; ctx.lineWidth = 1.4 * dpr;
          ctx.beginPath(); ctx.arc(sx, sy, 4.2 * dpr, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx - 2.6 * dpr, sy - 2.6 * dpr); ctx.lineTo(sx + 2.6 * dpr, sy + 2.6 * dpr); ctx.moveTo(sx + 2.6 * dpr, sy - 2.6 * dpr); ctx.lineTo(sx - 2.6 * dpr, sy + 2.6 * dpr); ctx.stroke();
          if (this.labels && big > 3.6) { ctx.font = `italic ${9 * dpr}px serif`; ctx.fillStyle = trace ? 'rgba(200,185,160,0.5)' : 'rgba(220,200,170,0.85)'; ctx.fillText(trace ? `${t.name}의 흔적` : `${t.name} 폐허`, sx, sy - 8 * dpr); }
        });
        continue;
      }
      const n = S.nations[t.nation]; const cap = n.capital === t.id;
      const r = (1.6 + Math.min(4, Math.log10(Math.max(10, t.pop)) - 1) * 1.1) * dpr * Math.min(1.6, Math.max(0.7, big / 2.5));
      this.each(t.x, t.y, (sx, sy) => {
        ctx.fillStyle = `hsl(${n.hue},70%,${cap ? 70 : 60}%)`; ctx.strokeStyle = '#111'; ctx.lineWidth = 1 * dpr;
        let lr = r;
        if (near) lr = drawTown(ctx, sx, sy, t, n, cap, dpr, v.scale / dpr);
        else {
          ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); ctx.stroke();
          if (cap) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.arc(sx, sy, r + 2.6 * dpr, 0, 7); ctx.stroke(); }
        }
        if (this.labels && (big > 4.2 || (cap && big > 2.4 && GOVrank(n) >= 2))) {
          ctx.font = `${cap ? '600 ' : ''}${(cap ? 11 : 10) * dpr}px sans-serif`; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3 * dpr;
          const tn = townName(t); ctx.strokeText(tn, sx, sy - lr - 7 * dpr); ctx.fillText(tn, sx, sy - lr - 7 * dpr);
        }
      });
    }
    // 나라 이름
    if (this.labels && big < 4.5 && big > 1.2 && (m === 'politics' || m === 'moral' || m === 'faith')) {
      for (const n of S.nations) {
        if (n.fallen != null || n.towns.length < 3) continue;
        let sx = 0, sy = 0, c = 0; const cap = S.towns[n.capital];
        for (const tid of n.towns) { const t = S.towns[tid]; sx += wrapDx(t.x - cap.x); sy += t.y; c++; }
        const x = cap.x + sx / c, y = sy / c;
        ctx.font = `700 ${Math.min(18, 9 + n.towns.length * 0.4) * dpr}px "Noto Serif KR", serif`;
        this.each(x, y + 3, (px, py) => { ctx.fillStyle = `hsla(${n.hue},80%,85%,0.95)`; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3.5 * dpr; const nm = natName(n); ctx.strokeText(nm, px, py); ctx.fillText(nm, px, py); });
      }
    }
    // 사라진 나라의 흔적: 옛 수도 자리에 이름만 남는다
    if (this.labels && civMode && big > 2.6) for (const n of S.nations) {
      if (n.fallen == null || n.towns.length || S.year - n.fallen > 600) continue;
      const cap = S.towns[n.capital]; if (!cap || (cap.ruined == null && cap.nation !== n.id && S.nations[cap.nation].fallen == null && false)) continue;
      if (!n.peak || n.peak < 3) continue;
      this.each(cap.x, cap.y + 1.2, (sx, sy) => { ctx.font = `italic ${10 * dpr}px "Noto Serif KR", serif`; ctx.fillStyle = 'rgba(210,195,170,0.55)'; ctx.fillText(`옛 ${n.name}`, sx, sy + 10 * dpr); });
    }
    // 교역로: 정치 지도에서 수도와 수도를 잇는 가는 금빛 길(굵기는 교역량). 표시만 하며 난수를 쓰지 않는다
    if (m === 'politics') for (const t of openRoutes()) {
      const A = S.nations[t.a], B = S.nations[t.b], ta = A && S.towns[A.capital], tb = B && S.towns[B.capital]; if (!ta || !tb || A.fallen != null || B.fallen != null) continue;
      this.each(ta.x, ta.y, (sx, sy) => { ctx.save(); ctx.strokeStyle = 'rgba(240,205,120,0.38)'; ctx.lineWidth = Math.min(3.2, 0.7 + t.vol * 0.12) * dpr; ctx.setLineDash([2 * dpr, 4 * dpr]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + wrapDx(tb.x - ta.x) * v.scale, sy + (tb.y - ta.y) * v.scale); ctx.stroke(); ctx.restore(); });
    }
    // 움직이는 것들
    for (const u of S.units) {
      if (!civMode && !(myst && (u.type === 'hero' || u.type === 'beast' || u.type === 'leaving'))) continue;
      if (u.done) continue;
      let x = u.px + wrapDx(u.x - u.px) * a, y = u.py + (u.y - u.py) * a;
      const n = S.nations[u.nation];
      this.each(x, y, (sx, sy) => {
        if (u.id === this.trackUnit && u.path && u.pi < u.path.length) {
          // 따라가는 여정의 남은 길(표시만: 난수 없음)
          ctx.save(); ctx.setLineDash([6 * dpr, 4 * dpr]); ctx.strokeStyle = 'rgba(255,215,120,0.9)'; ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.moveTo(sx, sy);
          let px = x, py = y;
          for (let i = u.pi; i < u.path.length; i++) { const r = P.regions[u.path[i]]; const nx = px + wrapDx(r.x - px), ny = r.y; ctx.lineTo(sx + (nx - x) * v.scale, sy + (ny - y) * v.scale); px = nx; py = ny; }
          ctx.stroke(); ctx.restore();
        }
        if (u.type === 'migrants') {
          ctx.fillStyle = n ? `hsl(${n.hue},60%,80%)` : '#ddd'; ctx.beginPath(); ctx.arc(sx, sy, 2.4 * dpr, 0, 7); ctx.fill();
          if (u.path && u.pi < u.path.length) { const r = P.regions[u.path[u.path.length - 1]]; const [tx, ty] = [sx + wrapDx(r.x - x) * v.scale, sy + (r.y - y) * v.scale]; ctx.setLineDash([3 * dpr, 3 * dpr]); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1 * dpr; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]); }
        } else if (u.type === 'army') {
          const s = (3 + Math.min(5, Math.log10(u.size + 1) * 1.5)) * dpr;
          flag(ctx, sx, sy, s, `hsl(${n.hue},80%,55%)`);
        } else if (u.type === 'hero') {
          const lh = S.heroes[u.hero];
          if (lh && lh.legend) {
            // 전설의 영웅: 푸른 빛의 큰 별, 둘레의 작은 점은 일행
            ctx.fillStyle = 'rgba(120,230,255,0.25)'; ctx.beginPath(); ctx.arc(sx, sy, 10 * dpr, 0, 7); ctx.fill();
            ctx.fillStyle = '#7fe8ff'; star(ctx, sx, sy, 7.5 * dpr, 5, '#003040');
            const pc = (lh.party || []).filter(id => S.heroes[id]?.alive).length;
            for (let i = 0; i < pc; i++) { const an = -Math.PI / 2 + (i + 0.5) * Math.PI * 2 / pc; ctx.fillStyle = '#ffd94a'; ctx.beginPath(); ctx.arc(sx + Math.cos(an) * 11 * dpr, sy + Math.sin(an) * 11 * dpr, 2.2 * dpr, 0, 7); ctx.fill(); }
          } else { ctx.fillStyle = '#ffd94a'; star(ctx, sx, sy, 5.5 * dpr, 5, '#000'); }
          if (big > 3) { const h = S.heroes[u.hero]; ctx.font = `${10 * dpr}px sans-serif`; ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3 * dpr; ctx.strokeText(h.name, sx, sy + 11 * dpr); ctx.fillText(h.name, sx, sy + 11 * dpr); }
        } else if (u.type === 'leaving') {
          ctx.fillStyle = u.way === 'under' ? 'rgba(170,140,110,0.9)' : u.way === 'hidden' ? 'rgba(150,210,150,0.9)' : 'rgba(235,240,255,0.9)';
          ctx.beginPath(); ctx.arc(sx, sy, 2.6 * dpr, 0, 7); ctx.fill();
          ctx.strokeStyle = ctx.fillStyle; ctx.globalAlpha = 0.35; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, 5 * dpr, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        } else if (u.type === 'beast') {
          const bb = S.beasts[u.beast]; if (!(v.scale / dpr > 7 && bb && drawBeastFace(ctx, sx, sy, bb, dpr, v.scale / dpr))) { ctx.fillStyle = '#ff3b3b'; diamond(ctx, sx, sy, 6 * dpr); }
        }
      });
    }
    // 괴수 (머무는 중)
    if (civMode || myst || (m === 'terrain' && near)) for (const b of S.beasts) {
      if (!b.alive || S.units.some(u => u.type === 'beast' && u.beast === b.id && !u.done)) continue;
      // 가까이서 도시 위에 있는 괴수는 도시를 가리지 않게 오른쪽 위로 비켜 그린다
      const onTown = near && G.townAtRegion[P.regionOf[Math.max(0, Math.min(H - 1, Math.floor(b.y))) * W + ((Math.floor(b.x) % W) + W) % W]] != null;
      const off = onTown ? Math.max(11, Math.min(30, v.scale / dpr * 0.9)) * dpr * 1.6 : 0;
      this.each(b.x, b.y, (sx, sy) => { if (near && drawBeastFace(ctx, sx + off, sy - off * 0.8, b, dpr, v.scale / dpr)) return; ctx.globalAlpha = b.dormant ? 0.45 : 1; ctx.fillStyle = b.dormant ? '#a55' : '#ff3b3b'; diamond(ctx, sx, sy, 5 * dpr); ctx.globalAlpha = 1; });
    }
    // 드래곤: 둥지와 영역. 악한 드래곤은 붉은 고리, 선한 드래곤은 푸른 고리
    for (const dg of S.dragons || []) {
      if (!dg.alive) continue;
      const col = DRAGON_KINDS[dg.from]?.color || '#d0b060';
      const al = dragonAlign(dg), evil = al === 'evil';
      this.each(dg.x, dg.y, (sx, sy) => {
        const rr = 30 * (W / 1024) * v.scale / dpr;
        ctx.strokeStyle = al === 'evil' ? 'rgba(255,107,91,0.5)' : al === 'good' ? 'rgba(111,168,255,0.45)' : 'rgba(201,185,138,0.42)';
        ctx.lineWidth = 1.2 * dpr; ctx.setLineDash([5 * dpr, 5 * dpr]);
        ctx.beginPath(); ctx.arc(sx, sy, rr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        const fig = drawDragonFigure(ctx, sx, sy, dg, dpr, v.scale / dpr);
        if (!fig) dragonMark(ctx, sx, sy, Math.max(7, Math.min(26, v.scale / dpr * 1.1)) * dpr, col, evil);
        const ly = (fig ? fig / 2 + 9 * dpr : 20 * dpr);
        if (this.labels && big > 1.4) { ctx.font = `${11 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3 * dpr; ctx.strokeText(dg.name, sx, sy + ly); ctx.fillText(dg.name, sx, sy + ly); ctx.textAlign = 'left'; }
      });
    }
    // 몬스터 무리의 부락: 작은 천막 (빨강 사악 · 회색 제 길 · 초록 선함, 금빛 고리는 주인을 섬김)
    if (civMode || myst) for (const h of S.hordes || []) {
      if (h.gone != null) continue;
      const c = h.moral < -0.2 ? '#e0603a' : h.moral > 0.2 ? '#6ad07a' : '#b8b0a0';
      for (const rid of h.camps) { const r = P.regions[rid]; this.each(r.x, r.y, (sx, sy) => { const s = (rid === h.region ? 4.8 : 3.4) * dpr; tent(ctx, sx, sy, s, c); if (h.master && rid === h.region) { ctx.strokeStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(sx, sy, s * 1.7, 0, 7); ctx.stroke(); } }); }
    }
    // 보물 레이어: 모든 보물이 지금 있는 자리
    if (m === 'treasure') for (const it of S.items || []) {
      if (it.destroyed != null) continue;
      const loc = holderLoc(it); if (!loc) continue;
      const k = it.holder.t;
      this.each(loc.x, loc.y, (sx, sy) => {
        const r = (3 + it.power) * dpr;
        gem(ctx, sx, sy, r, k === 'lost' ? 'rgba(255,211,74,0.55)' : '#ffd34a', k === 'h' ? '#fff' : '#2a1a00');
        if (k === 'lost') { ctx.strokeStyle = '#ffd34a'; ctx.lineWidth = 1 * dpr; ctx.setLineDash([2 * dpr, 2 * dpr]); ctx.beginPath(); ctx.arc(sx, sy, r + 3 * dpr, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        if (this.labels && big > 1.6) { ctx.font = `${10 * dpr}px sans-serif`; ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3 * dpr; ctx.strokeText(it.name, sx, sy + r + 9 * dpr); ctx.fillText(it.name, sx, sy + r + 9 * dpr); }
      });
    }
    // 보물 (잃어버린 것과 성소에 잠든 것)
    if (myst) for (const it of S.items || []) { if (it.destroyed != null || (it.holder.t !== 'lost' && it.holder.t !== 'site')) continue; const r = it.holder.t === 'lost' ? P.regions[it.holder.region] : S.sites[it.holder.id]; this.each(r.x + 0.6, r.y + 0.6, (sx, sy) => { gem(ctx, sx, sy, 3.8 * dpr, '#ffd34a'); }); }
    // 은자와 찾아낸 숨은 곳
    if (myst) for (const h of S.heroes) if (h.away === 'hermit' && h.hermitRegion != null) this.each(h.x, h.y, (sx, sy) => { hut(ctx, sx, sy, 4 * dpr, '#c8b48a'); });
    if (myst) for (const sp of S.species) if (sp.gone && sp.gone.found && sp.gone.way !== 'depart') { const r = P.regions[sp.gone.dest]; this.each(r.x, r.y, (sx, sy) => { ctx.strokeStyle = sp.gone.way === 'under' ? '#c9a27a' : '#9fd49f'; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([3 * dpr, 3 * dpr]); ctx.beginPath(); ctx.arc(sx, sy, 6 * dpr, 0, 7); ctx.stroke(); ctx.setLineDash([]); }); }
    // 최근 전투는 정착지나 병력에 가려지지 않게 위에 그린다.
    if (showsBattles(m)) for (const mark of recentBattleMarks(S).slice().reverse()) {
      this.each(mark.x, mark.y, (sx, sy) => drawBattleMark(ctx, sx, sy, dpr));
    }
    // 선택 표시
    if (this.sel) this.each(this.sel.x, this.sel.y, (sx, sy) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, 10 * dpr, 0, 7); ctx.stroke(); });
  }

  // 화면 좌표 → 지도 칸
  cellAt(px, py) {
    const v = this.view, d = this.dpr || 1;
    const x = (((v.ox + px * d / v.scale) % W) + W) % W, y = v.oy + py * d / v.scale;
    return { x, y };
  }
  pick(px, py) {
    const S = G.S, d = this.dpr || 1, { x, y } = this.cellAt(px, py);
    if (showsDisasters(this.mode)) {
      const layer=disasterMap(S,G.P), full=this.mode==='disaster';
      let closest=null,r=16/(this.view.scale/d);
      for(const e of full?layer.records:layer.defaultRecords) {
        const ds=Math.hypot(wrapDx(e.x-x),e.y-y);
        if(ds<r) {r=ds;closest=e;}
      }
      if(closest)return 'z:'+closest.entry;
      if(full&&y>=0&&y<H) {
        const e=layer.zones.get(G.P.regionOf[Math.floor(y)*W+Math.floor(x)]);
        if(e)return 'z:'+e.entry;
      }
    }
    if (showsBattles(this.mode)) {
      for (const mark of recentBattleMarks(S)) {
        if (Math.hypot(wrapDx(mark.x - x), mark.y - y) * this.view.scale / d <= BATTLE_RADIUS) return 'battle:' + mark.k;
      }
    }
    const rad = 9 / (this.view.scale / d);
    let best = null, bd = rad;
    const test = (ox, oy, ref) => { const dd = Math.hypot(wrapDx(ox - x), oy - y); if (dd < bd) { bd = dd; best = ref; } };
    for (const u of S.units) if (!u.done) test(u.x, u.y, u.type === 'hero' ? 'h:' + u.hero : u.type === 'beast' ? 'b:' + u.beast : u.type === 'army' ? 'n:' + u.nation : u.type === 'leaving' ? 's:' + u.sp : 'n:' + u.nation);
    for (const b of S.beasts) if (b.alive) test(b.x, b.y, 'b:' + b.id);
    for (const dg of S.dragons || []) if (dg.alive) test(dg.x, dg.y, 'd:' + dg.id);
    // 무리는 부락(천막)마다 그려지므로, 큰 본거지뿐 아니라 작은 부락을 눌러도 그 무리를 고른다
    for (const h of S.hordes || []) if (h.gone == null) for (const rid of h.camps) { const r = G.P.regions[rid]; if (r) test(r.x, r.y, 'w:' + h.id); }
    if (this.mode === 'treasure' || this.mode === 'mystic') for (const it of S.items || []) { if (it.destroyed != null) continue; const l = holderLoc(it); if (l) test(l.x, l.y, 'q:' + it.id); }
    for (const s of S.sites) test(s.x, s.y, 'x:' + s.id);
    for (const t of S.towns) if (t.ruined == null || (t.rebuiltAs == null && this.view.scale / d > 2.2 * (512 / W))) test(t.x, t.y, 't:' + t.id);
    if (best) return best;
    if (y < 0 || y >= H) return null;
    return 'g:' + G.P.regionOf[Math.floor(y) * W + Math.floor(x)];
  }
  centerOn(x, y, zoom) {
    const v = this.view;
    if (zoom) v.scale = Math.max(v.scale, zoom * (this.dpr || 1) / (W / 512));
    v.ox = x - this.cv.width / v.scale / 2; v.oy = y - this.cv.height / v.scale / 2; this.clampY();
  }

  bindInput() {
    const cv = this.cv; let drag = null;
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const v = this.view, d = this.dpr || 1, mx = e.offsetX * d, my = e.offsetY * d;
      const wx = v.ox + mx / v.scale, wy = v.oy + my / v.scale;
      const minScale = Math.max(this.cv.width / W, this.cv.height / H);
      v.scale = Math.max(minScale, Math.min(24 * d, v.scale * Math.exp(-e.deltaY * 0.0015)));
      v.ox = wx - mx / v.scale; v.oy = wy - my / v.scale; this.clampY();
    }, { passive: false });
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: this.view.ox, oy: this.view.oy, moved: false }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (drag) {
        const d = this.dpr || 1, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        this.view.ox = drag.ox - dx * d / this.view.scale; this.view.oy = drag.oy - dy * d / this.view.scale; this.clampY();
      } else if (this.onHover) this.onHover(e.offsetX, e.offsetY, e);
    });
    cv.addEventListener('pointerup', e => { if (drag && !drag.moved && this.onClick) this.onClick(this.pick(e.offsetX, e.offsetY), this.cellAt(e.offsetX, e.offsetY)); drag = null; });
    cv.addEventListener('pointerleave', () => { if (this.onLeave) this.onLeave(); });
  }
}

export const speciesHue = id => (id * 67) % 360;
function GOVrank(n) { return { band: 0, tribe: 1, league: 2 }[n.gov] ?? 3; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function star(ctx, x, y, r, pts, stroke) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) { const a = i * Math.PI / pts - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
// ── 가까이 확대했을 때의 도시와 괴수 (보기용: 자리는 도시 번호의 해시로 정해 늘 같은 모습) ──
const h01 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// 인구에 맞는 집 무더기, 성벽, 수도에는 성채와 깃발. 그린 반지름을 돌려준다(이름표 자리)
function drawTown(ctx, sx, sy, t, n, cap, dpr, ppc) {
  const lp = Math.log10(Math.max(20, t.pop));
  const R = Math.max(12, Math.min(72, ppc * (0.45 + lp * 0.26))) * dpr;
  const count = Math.max(4, Math.min(48, Math.round((lp - 1) * 11)));
  const hw = Math.max(3.4 * dpr, R * 0.13);
  const roof = `hsl(${n.hue},42%,36%)`, roof2 = `hsl(${n.hue},50%,28%)`;
  // 둘레의 그늘
  ctx.fillStyle = 'rgba(40,30,18,0.25)'; ctx.beginPath(); ctx.ellipse(sx, sy + R * 0.12, R * 1.08, R * 0.8, 0, 0, 7); ctx.fill();
  const houses = [];
  for (let k = 0; k < count; k++) { const a = h01(t.id, k * 2) * Math.PI * 2, d = Math.sqrt(h01(t.id, k * 2 + 1)) * R * 0.82; houses.push([sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.75, 0.8 + h01(k, t.id) * 0.5]); }
  houses.sort((a, b) => a[1] - b[1]);
  for (const [x, y, z] of houses) {
    const w = hw * z, h = w * 0.62;
    ctx.fillStyle = '#d8c7a2'; ctx.strokeStyle = 'rgba(40,30,20,0.8)'; ctx.lineWidth = 0.6 * dpr;
    ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w * 0.62, y - h / 2); ctx.lineTo(x, y - h / 2 - w * 0.5); ctx.lineTo(x + w * 0.62, y - h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // 성벽과 망루
  if (t.walls || cap || t.pop > 1500) {
    const W2 = R * 1.02, lw = Math.max(1.4 * dpr, R * 0.06);
    ctx.strokeStyle = '#8f8676'; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(sx, sy, W2, W2 * 0.75, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,25,18,0.6)'; ctx.lineWidth = 0.6 * dpr; ctx.stroke();
    ctx.fillStyle = '#a49b89';
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, tw = lw * 1.9; const x = sx + Math.cos(a) * W2, y = sy + Math.sin(a) * W2 * 0.75; ctx.fillRect(x - tw / 2, y - tw / 2, tw, tw); ctx.strokeRect(x - tw / 2, y - tw / 2, tw, tw); }
  }
  // 수도: 가운데 성채와 나라 깃발
  if (cap) {
    const kw = hw * 1.7, kh = kw * 1.1;
    ctx.fillStyle = '#cbbd9c'; ctx.strokeStyle = 'rgba(30,25,18,0.9)'; ctx.lineWidth = 0.8 * dpr;
    ctx.fillRect(sx - kw / 2, sy - kh, kw, kh); ctx.strokeRect(sx - kw / 2, sy - kh, kw, kh);
    ctx.fillStyle = roof2; ctx.beginPath(); ctx.moveTo(sx - kw * 0.6, sy - kh); ctx.lineTo(sx, sy - kh - kw * 0.7); ctx.lineTo(sx + kw * 0.6, sy - kh); ctx.closePath(); ctx.fill(); ctx.stroke();
    const fx = sx, fy = sy - kh - kw * 0.7;
    ctx.strokeStyle = '#222'; ctx.lineWidth = 0.9 * dpr; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - kw * 0.8); ctx.stroke();
    ctx.fillStyle = `hsl(${n.hue},80%,55%)`; ctx.beginPath(); ctx.moveTo(fx, fy - kw * 0.8); ctx.lineTo(fx + kw * 0.6, fy - kw * 0.62); ctx.lineTo(fx, fy - kw * 0.45); ctx.closePath(); ctx.fill();
  }
  return R * 0.9 + (cap ? hw * 2 : 0);
}
// 폐허: 무너진 벽과 돌무더기
function drawRuin(ctx, sx, sy, t, dpr, ppc) {
  const R = Math.max(8, Math.min(30, ppc * 0.55)) * dpr;
  ctx.fillStyle = 'rgba(40,32,22,0.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, R, R * 0.7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,108,92,0.85)'; ctx.lineWidth = Math.max(1.2 * dpr, R * 0.06); ctx.setLineDash([R * 0.3, R * 0.22]);
  ctx.beginPath(); ctx.ellipse(sx, sy, R * 0.85, R * 0.62, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(140,128,110,0.9)';
  for (let k = 0; k < 7; k++) { const a = h01(t.id, k) * 7, d = h01(k, t.id) * R * 0.6, w = R * (0.08 + h01(t.id + 7, k) * 0.1); ctx.fillRect(sx + Math.cos(a) * d - w / 2, sy + Math.sin(a) * d * 0.7 - w / 2, w, w * 0.7); }
}
// 괴수: 동그란 초상 (붉은 테두리, 잠든 것은 흐리고 회색 테두리). 그림이 없으면 false
function drawBeastFace(ctx, sx, sy, b, dpr, ppc) {
  const im = beastImage(b); if (!im) return false;
  const r = Math.max(11, Math.min(30, ppc * 0.9)) * dpr;
  ctx.save(); ctx.globalAlpha = b.dormant ? 0.55 : 1;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.closePath(); ctx.save(); ctx.clip(); ctx.drawImage(im, sx - r, sy - r, r * 2, r * 2); ctx.restore();
  ctx.lineWidth = Math.max(1.6 * dpr, r * 0.1); ctx.strokeStyle = b.dormant ? '#8a8a8a' : '#e0342c'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke();
  ctx.restore();
  return true;
}

// 드래곤: 전신 아이콘 (투명 배경). 그린 크기를 돌려주고, 그림이 없으면 0
function drawDragonFigure(ctx, sx, sy, d, dpr, ppc) {
  const im = dragonImage(d); if (!im) return 0;
  const s = Math.max(34, Math.min(120, ppc * 4.2)) * dpr;
  ctx.save();
  ctx.globalAlpha = 0.96;
  // 밝은 땅 위에서도 윤곽이 보이도록 어두운 그림자를 깐다
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = Math.max(3 * dpr, s * 0.07);
  ctx.drawImage(im, sx - s / 2, sy - s / 2, s, s);
  ctx.restore();
  return s;
}

// ── 지도 기호: 모양 하나는 분류 하나에만 쓴다. 색은 상태(나라 색·선악·잠듦)를 말한다 ──
// 군대: 나라 색 깃발
function flag(ctx, x, y, r, fill) {
  ctx.strokeStyle = '#222'; ctx.lineWidth = r * 0.28; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r); ctx.lineTo(x - r * 0.6, y - r); ctx.stroke();
  ctx.fillStyle = fill; ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r); ctx.lineTo(x + r, y - r * 0.5); ctx.lineTo(x - r * 0.6, y); ctx.closePath(); ctx.fill(); ctx.stroke();
}
// 몬스터 부락: 문이 달린 천막
function tent(ctx, x, y, r, fill) {
  ctx.fillStyle = fill; ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1, r * 0.2);
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.25); ctx.beginPath(); ctx.moveTo(x, y + r * 0.8); ctx.lineTo(x, y); ctx.stroke();
}
// 신비: 반짝이는 네 갈래 빛
function sparkle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
// 성소: 지붕과 두 기둥
function temple(ctx, x, y, r, fill) {
  ctx.fillStyle = fill; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - r, y - r * 0.3); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y - r * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const dx of [-0.65, 0.35]) { ctx.fillRect(x + dx * r, y - r * 0.3, r * 0.3, r * 1.0); ctx.strokeRect(x + dx * r, y - r * 0.3, r * 0.3, r * 1.0); }
  ctx.fillRect(x - r, y + r * 0.7, 2 * r, r * 0.3); ctx.strokeRect(x - r, y + r * 0.7, 2 * r, r * 0.3);
}
// 은거처: 닿을 수 없는 고리
function ringDot(ctx, x, y, r, col) {
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = r * 0.45; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = r * 0.25; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, 7); ctx.fill();
}
// 보물: 보석
function gem(ctx, x, y, r, fill, stroke = '#2a1a00') {
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.15);
  ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
}
// 은자: 오두막
function hut(ctx, x, y, r, fill) {
  ctx.fillStyle = fill; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - r * 0.7, y, r * 1.4, r * 0.9); ctx.strokeRect(x - r * 0.7, y, r * 1.4, r * 0.9);
}
// 드래곤 표: 펼친 날개와 긴 목·꼬리의 실루엣. 악한 드래곤은 붉은 테, 선한 드래곤은 흰 테
function dragonMark(ctx, x, y, r, fill, evil) {
  const u = r / 10;
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath();
  // 왼 날개
  ctx.moveTo(-1.2 * u, -0.6 * u); ctx.quadraticCurveTo(-7 * u, -7.5 * u, -9.5 * u, -2.2 * u);
  ctx.quadraticCurveTo(-7.4 * u, -3.1 * u, -6.6 * u, -1.4 * u);
  ctx.quadraticCurveTo(-5.6 * u, -2.6 * u, -4.6 * u, -0.6 * u);
  ctx.quadraticCurveTo(-3.6 * u, -1.8 * u, -2.6 * u, 0.3 * u);
  // 몸통과 꼬리
  ctx.quadraticCurveTo(-1.6 * u, 1.6 * u, -3.2 * u, 4.2 * u);
  ctx.quadraticCurveTo(-5.2 * u, 6.6 * u, -2.2 * u, 6.2 * u);
  ctx.quadraticCurveTo(-3.4 * u, 4.8 * u, -0.6 * u, 3.4 * u);
  ctx.quadraticCurveTo(1.2 * u, 2.5 * u, 2.6 * u, 0.3 * u);
  // 오른 날개
  ctx.quadraticCurveTo(3.6 * u, -1.8 * u, 4.6 * u, -0.6 * u);
  ctx.quadraticCurveTo(5.6 * u, -2.6 * u, 6.6 * u, -1.4 * u);
  ctx.quadraticCurveTo(7.4 * u, -3.1 * u, 9.5 * u, -2.2 * u);
  ctx.quadraticCurveTo(7 * u, -7.5 * u, 1.2 * u, -0.6 * u);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = evil ? '#5a0f0a' : '#10151c'; ctx.lineWidth = Math.max(1, u * 0.7); ctx.stroke();
  // 목과 머리
  ctx.beginPath();
  ctx.moveTo(-1.4 * u, 1.2 * u);
  ctx.quadraticCurveTo(-0.2 * u, -4.4 * u, 3.2 * u, -5.6 * u);
  ctx.lineTo(6.2 * u, -6.8 * u); ctx.lineTo(3.4 * u, -7.2 * u);
  ctx.quadraticCurveTo(1.4 * u, -7.8 * u, 1.6 * u, -3.6 * u);
  ctx.quadraticCurveTo(1.8 * u, -0.6 * u, 1.2 * u, 1.4 * u);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
  // 눈
  ctx.beginPath(); ctx.arc(3.2 * u, -6.2 * u, Math.max(0.5, u * 0.5), 0, 7);
  ctx.fillStyle = evil ? '#ff5a3a' : '#fffbe8'; ctx.fill();
  ctx.restore();
}

function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); }

// 하늘 시계: 두 태양과 세 달
export function drawSky(cv, S) {
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, cx = w / 2, cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(8,12,28,0.9)'; ctx.beginPath(); ctx.arc(cx, cy, w / 2 - 2, 0, 7); ctx.fill();
  const day = S.year * 384 + S.month * 32 + 16;
  const sep = Math.sin(2 * Math.PI * day / S.sky.binary);
  // 해는 위쪽 고정, 쌍성이 서로 돈다
  const sx = cx, sy = cy - w * 0.3;
  const s0 = S.sky.suns[0], s1 = S.sky.suns[1];
  glow(ctx, sx - sep * 9, sy, s0.size * 0.9, s0.color);
  glow(ctx, sx + sep * 14, sy + Math.cos(2 * Math.PI * day / S.sky.binary) * 4, s1.size * 0.9, s1.color);
  // 행성
  ctx.fillStyle = '#3a6ea5'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#5c8f4f'; ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 4, 0, 7); ctx.fill();
  // 달
  S.sky.moons.forEach((m, k) => {
    const r = 22 + k * 15;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    const ang = ((m.phase0 + 2 * Math.PI * day / m.period) % (2 * Math.PI));
    const mx = cx + Math.sin(ang) * r, my = cy - Math.cos(ang) * r;
    ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(mx, my, m.size * 0.55 + 1.5, 0, 7); ctx.fill();
    // 그림자 (해 반대쪽이 밝다)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(mx, my, m.size * 0.55 + 1.5, -Math.PI / 2 + ang - Math.PI / 2 + Math.PI, ang + Math.PI / 2 - Math.PI / 2 + Math.PI); ctx.fill();
  });
}
function glow(ctx, x, y, r, c) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
  g.addColorStop(0, c); g.addColorStop(0.4, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, 7); ctx.fill();
}
