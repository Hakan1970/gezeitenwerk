import { TILE } from './map';

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const DL = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
const MAX_FIELDS = 12;

/**
 * Wegsuche auf einem Raster von N mal N Kacheln: A* für Einzelne, gemeinsames Richtungsfeld (Dijkstra vom Ziel) für Gruppen.
 */
export function createNav(N: number) {
  const T = N * N;
  const tileOf = (x: number, z: number): number => {
    const ix = x <= 0 ? 0 : Math.min((x / TILE) | 0, N - 1), iz = z <= 0 ? 0 : Math.min((z / TILE) | 0, N - 1);
    return iz * N + ix;
  };
  const cx = (t: number): number => (t % N + 0.5) * TILE;
  const cz = (t: number): number => (((t / N) | 0) + 0.5) * TILE;

  return new (class {
    /** Fels oder Gebäude */
    readonly solid = new Uint8Array(T);
    readonly salt = new Uint8Array(T);
    readonly comp = new Int16Array(T);
    private cost = new Float32Array(T).fill(1);
    private g = new Float32Array(T);
    private from = new Int16Array(T);
    private stamp = new Int32Array(T);
    private done = new Int32Array(T);
    private run = 0;
    private hn = new Int32Array(T * 8);
    private hf = new Float32Array(T * 8);
    private hs = 0;
    private raw = new Int32Array(T);
    private fields: { goal: number; used: number; next: Int16Array }[] = [];
    private clock = 0;
    /** seit dem letzten Zurücksetzen besuchte Kacheln, für das Budget je Tick */
    work = 0;

    /** Nach jeder Änderung an solid/salt aufrufen */
    rebuild(): void {
      const { solid, comp } = this;
      comp.fill(-1);
      const stack = this.raw;
      let c = 0;
      for (let s = 0; s < T; s++) {
        if (solid[s] || comp[s] !== -1) continue;
        let sp = 0;
        stack[sp++] = s; comp[s] = c;
        while (sp) {
          const t = stack[--sp]!, x = t % N;
          for (let k = 0; k < 4; k++) {
            const nx = x + DX[k]!, u = t + DX[k]! + DZ[k]! * N;
            if (nx < 0 || nx >= N || u < 0 || u >= T || solid[u] || comp[u] !== -1) continue;
            comp[u] = c; stack[sp++] = u;
          }
        }
        c++;
      }
      for (let t = 0; t < T; t++) {
        const x = t % N;
        let wall = 0;
        for (let k = 0; k < 8; k++) {
          const nx = x + DX[k]!, u = t + DX[k]! + DZ[k]! * N;
          if (nx < 0 || nx >= N || u < 0 || u >= T || solid[u]) { wall = 0.35; break; }
        }
        this.cost[t] = 1 + wall + (this.salt[t] ? 2.5 : 0);
      }
      for (const f of this.fields) f.goal = -1;
    }

    /** Größtes zusammenhängendes Gebiet */
    mainComp(): number { return this.main()[0]; }
    /** dessen Größe in Kacheln */
    mainSize(): number { return this.main()[1]; }
    private main(): [number, number] {
      const n: number[] = [];
      for (let t = 0; t < T; t++) { const c = this.comp[t]!; if (c >= 0) n[c] = (n[c] ?? 0) + 1; }
      let best = 0;
      for (let c = 1; c < n.length; c++) if (n[c]! > n[best]!) best = c;
      return [best, n[best] ?? 0];
    }

    /**
     * Zerfällt das begehbare Gebiet, wenn die Grundfläche ab Kachel (x0, z0) mit f Kacheln Kantenlänge zugebaut wird?
     * Schaut zuerst nur auf den Rand und sucht erst dann weiträumig, wenn er nicht zusammenhängt.
     */
    splits(x0: number, z0: number, f: number): boolean {
      const free = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < N && z < N && !this.solid[z * N + x];
      const ring: [number, number][] = [];
      for (let k = -1; k < f; k++) ring.push([x0 + k, z0 - 1]);
      for (let k = -1; k < f; k++) ring.push([x0 + f, z0 + k]);
      for (let k = f; k >= 0; k--) ring.push([x0 + k, z0 + f]);
      for (let k = f; k >= 0; k--) ring.push([x0 - 1, z0 + k]);
      const starts: number[] = [];
      ring.forEach(([x, z], i) => { const [px, pz] = ring[(i + ring.length - 1) % ring.length]!; if (free(x, z) && !free(px, pz)) starts.push(z * N + x); });
      if (starts.length < 2) return false;
      const inSite = (t: number): boolean => { const x = t % N, z = (t / N) | 0; return x >= x0 && x < x0 + f && z >= z0 && z < z0 + f; };
      const seen = new Uint8Array(T), stack = this.raw;
      let sp = 0, open = starts.length - 1;
      stack[sp++] = starts[0]!; seen[starts[0]!] = 1;
      while (sp && open) {
        const t = stack[--sp]!, x = t % N;
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k]!, u = t + DX[k]! + DZ[k]! * N;
          if (nx < 0 || nx >= N || u < 0 || u >= T || seen[u] || this.solid[u] || inSite(u)) continue;
          seen[u] = 1; stack[sp++] = u;
          if (starts.includes(u)) open--;
        }
      }
      return open > 0;
    }

    isSolid(x: number, z: number): boolean { return this.solid[tileOf(x, z)] !== 0; }

    /** Freie Kachel nahe (x,z), auf Wunsch in einer bestimmten Zusammenhangskomponente */
    nearestFree(x: number, z: number, comp = -1): number {
      const t = tileOf(x, z);
      if (!this.solid[t] && (comp < 0 || this.comp[t] === comp)) return t;
      const ix = t % N, iz = (t / N) | 0;
      let best = -1, bd = Infinity;
      for (let r = 1; r < N; r++) {
        if (best >= 0 && (r - 0.5) * TILE > Math.sqrt(bd)) break;
        for (let dz = -r; dz <= r; dz++) {
          const step = Math.abs(dz) === r ? 1 : 2 * r;
          for (let dx = -r; dx <= r; dx += step) {
            const nx = ix + dx, nz = iz + dz;
            if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
            const u = nz * N + nx;
            if (this.solid[u] || (comp >= 0 && this.comp[u] !== comp)) continue;
            const ex = cx(u) - x, ez = cz(u) - z, d = ex * ex + ez * ez;
            if (d < bd) { bd = d; best = u; }
          }
        }
      }
      return best;
    }
    centerX(t: number): number { return cx(t); }
    centerZ(t: number): number { return cz(t); }

    /** Freie Gerade mit etwas Breite; costly = false meidet teure Kacheln (Salz, Engstellen) */
    clear(ax: number, az: number, bx: number, bz: number, wide: number, costly = true): boolean {
      const dx = bx - ax, dz = bz - az, len = Math.sqrt(dx * dx + dz * dz);
      if (len < 0.01) return true;
      const ox = (-dz / len) * wide, oz = (dx / len) * wide;
      const n = Math.ceil(len / 0.7);
      const c = costly ? null : this.cost;
      const lim = c ? Math.max(c[tileOf(ax, az)]!, c[tileOf(bx, bz)]!, 1.36) + 0.01 : 0;
      for (let i = 0; i <= n; i++) {
        const x = ax + (dx * i) / n, z = az + (dz * i) / n;
        const t = tileOf(x, z);
        if (this.solid[t] || (c && c[t]! > lim)) return false;
        if (wide > 0 && (this.solid[tileOf(x + ox, z + oz)] || this.solid[tileOf(x - ox, z - oz)])) return false;
      }
      return true;
    }

    private push(n: number, f: number): void {
      const { hn, hf } = this;
      let i = this.hs++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (hf[p]! <= f) break;
        hf[i] = hf[p]!; hn[i] = hn[p]!; i = p;
      }
      hf[i] = f; hn[i] = n;
    }
    private pop(): number {
      const { hn, hf } = this;
      const top = hn[0]!, n = --this.hs;
      const f = hf[n]!, v = hn[n]!;
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && hf[c + 1]! < hf[c]!) c++;
        if (hf[c]! >= f) break;
        hf[i] = hf[c]!; hn[i] = hn[c]!; i = c;
      }
      hf[i] = f; hn[i] = v;
      return top;
    }

    /** Sucht von s aus; goal = -1 füllt das ganze Feld. from zeigt danach zum Startpunkt der Suche. */
    private search(s: number, goal: number): boolean {
      const run = ++this.run;
      const { g, from, stamp, done, solid, cost } = this;
      const gx = goal % N, gz = (goal / N) | 0;
      this.hs = 0;
      g[s] = 0; from[s] = -1; stamp[s] = run;
      this.push(s, 0);
      while (this.hs) {
        const t = this.pop();
        if (done[t] === run) continue;
        done[t] = run;
        this.work++;
        if (t === goal) return true;
        const x = t % N;
        for (let k = 0; k < 8; k++) {
          const dx = DX[k]!, dz = DZ[k]!, nx = x + dx, u = t + dx + dz * N;
          if (nx < 0 || nx >= N || u < 0 || u >= T || solid[u] || done[u] === run) continue;
          if (k > 3 && (solid[t + dx] || solid[t + dz * N])) continue;
          // Feldsuche läuft rückwärts: dort zählt die Kachel, die man verlässt
          const ng = g[t]! + DL[k]! * (goal < 0 ? cost[t]! : cost[u]!);
          if (stamp[u] === run && ng >= g[u]!) continue;
          g[u] = ng; from[u] = t; stamp[u] = run;
          let h = 0;
          if (goal >= 0) {
            const hx = Math.abs(nx - gx), hz = Math.abs(((u / N) | 0) - gz);
            h = hx > hz ? hx + 0.4142 * hz : hz + 0.4142 * hx;
          }
          this.push(u, ng + h);
        }
      }
      return goal < 0;
    }

    /** Richtungsfeld vorbereiten, damit eine Gruppe es teilen kann */
    prepareField(x: number, z: number, comp: number): void {
      const goal = this.nearestFree(x, z, comp);
      if (goal < 0 || this.findField(goal)) return;
      let f = this.fields.length < MAX_FIELDS ? undefined : this.fields.reduce((a, b) => (a.used <= b.used ? a : b));
      if (!f) { f = { goal: -1, used: 0, next: new Int16Array(T) }; this.fields.push(f); }
      f.next.fill(-1);
      this.search(goal, -1);
      for (let t = 0; t < T; t++) if (this.stamp[t] === this.run) f.next[t] = this.from[t]!;
      f.goal = goal; f.used = ++this.clock;
    }
    private findField(goal: number): { used: number; next: Int16Array } | undefined {
      for (const f of this.fields) if (f.goal === goal) return f;
      return undefined;
    }

    /**
     * Schreibt Wegpunkte (x,z abwechselnd) nach out. hintX/Z: gemeinsamer Zielpunkt der Gruppe,
     * dessen Richtungsfeld benutzt wird, falls vorhanden.
     */
    findPath(sx: number, sz: number, gx: number, gz: number, out: number[], hintX = gx, hintZ = gz): boolean {
      out.length = 0;
      const s = this.nearestFree(sx, sz);
      if (s < 0) return false;
      const comp = this.comp[s]!;
      const goal = this.nearestFree(gx, gz, comp);
      if (goal !== tileOf(gx, gz)) { gx = cx(goal); gz = cz(goal); }
      this.work += 20;
      if (s === goal || this.clear(sx, sz, gx, gz, 0.8, false)) { out.push(gx, gz); return true; }

      const raw = this.raw;
      let len = 0;
      const hint = this.nearestFree(hintX, hintZ, comp);
      const f = this.findField(hint);
      if (f) {
        f.used = ++this.clock;
        for (let t = s; t >= 0 && len < T; t = f.next[t]!) {
          raw[len++] = t;
          if (t === goal) break;
        }
        // vom Gruppenziel zum eigenen Platz muss freie Sicht sein, sonst doch A*
        if (raw[len - 1] !== goal && !this.clear(cx(raw[len - 1]!), cz(raw[len - 1]!), gx, gz, 0)) len = 0;
      }
      if (!len) {
        if (!this.search(s, goal)) return false;
        for (let t = goal; t >= 0; t = this.from[t]!) raw[len++] = t;
        for (let a = 0, b = len - 1; a < b; a++, b--) { const h = raw[a]!; raw[a] = raw[b]!; raw[b] = h; }
      }
      // Glätten: so weit wie möglich geradeaus
      let ax = sx, az = sz, i = 0;
      while (i < len) {
        if (this.clear(ax, az, gx, gz, 0.8, false)) break;
        let k = i + 1;
        if (k >= len) break;
        while (k + 1 < len && this.clear(ax, az, cx(raw[k + 1]!), cz(raw[k + 1]!), 0.8, false)) k++;
        ax = cx(raw[k]!); az = cz(raw[k]!);
        out.push(ax, az);
        i = k;
      }
      out.push(gx, gz);
      return true;
    }
  })();
}
export type Nav = ReturnType<typeof createNav>;
