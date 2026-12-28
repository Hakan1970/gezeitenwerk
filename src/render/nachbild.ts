import * as THREE from 'three';

/** Ab dieser Helligkeit (nach Belichtung) strahlt eine Stelle über: Lampen, Feuer, Blitze, Sonne auf Blech. Sonnenbeschienener Schnee bleibt darunter. */
const SCHWELLE = 1.7;
const VOLL = 'varying vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

/**
 * Das Bild entsteht mit vollem Helligkeitsumfang und wird erst am Schluss für den Bildschirm umgerechnet. Dadurch können
 * Flammen und Lampen wirklich heller sein als weißes Blech und in ihre Umgebung überstrahlen.
 */
export class Nachbild {
  ziel: THREE.WebGLRenderTarget;
  /** Stufen des Überstrahlens, 0 = aus */
  glut = 4;
  private readonly kette: THREE.WebGLRenderTarget[] = [];
  private readonly cam = new THREE.Camera();
  private readonly scene = new THREE.Scene();
  private readonly dreieck: THREE.Mesh;
  private readonly hell: THREE.ShaderMaterial; private readonly ab: THREE.ShaderMaterial; private readonly auf: THREE.ShaderMaterial; private readonly ende: THREE.ShaderMaterial;
  private readonly art: Partial<THREE.RenderTargetOptions>;

  /** knapp: Bildpunkte mit 32 statt 64 Bit, spart am Handy die Hälfte der Speicherzugriffe */
  constructor(private readonly gl: THREE.WebGLRenderer, knapp: boolean) {
    this.art = knapp && kann(gl) ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType, format: THREE.RGBAFormat };
    this.ziel = new THREE.WebGLRenderTarget(1, 1, { ...this.art, samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, resolveDepthBuffer: false });
    const stoff = (fs: string, uniforms: Record<string, THREE.IUniform>, mehr: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.ShaderMaterial({ vertexShader: VOLL, fragmentShader: 'varying vec2 vU; uniform sampler2D uB; uniform vec2 uPx;\n' + fs, uniforms: { uB: { value: null }, uPx: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...mehr });
    const vier = 'vec3 vier(float r){ vec2 o = uPx * r; return .25 * (texture2D(uB, vU + o).rgb + texture2D(uB, vU - o).rgb + texture2D(uB, vU + vec2(o.x, -o.y)).rgb + texture2D(uB, vU + vec2(-o.x, o.y)).rgb); }\n';
    this.hell = stoff(vier + `uniform float uBel; void main(){ vec3 c = min(vier(1.), vec3(24.)) * uBel; if (any(isnan(c))) c = vec3(0.); /* ein kaputter Bildpunkt darf nicht überstrahlen */ float h = max(c.r, max(c.g, c.b)), k = max(h - ${SCHWELLE.toFixed(2)}, 0.); gl_FragColor = vec4(c * k / (h + .001) / (1. + .12 * h), 1.); }`, { uBel: { value: 1 } });
    this.ab = stoff(vier + 'void main(){ gl_FragColor = vec4(vier(1.), 1.); }', {});
    this.auf = stoff(vier + 'void main(){ gl_FragColor = vec4(vier(.75) * .85, 1.); }', {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // Umrechnen, leichte Abdunklung zum Rand, feinstes Korn gegen Stufen in dunklen Verläufen
    this.ende = stoff(/* glsl */ `uniform sampler2D uG; uniform float uGlut, uBel;
      void main(){ vec3 c = texture2D(uB, vU).rgb; if (uGlut > 0.) c += texture2D(uG, vU).rgb * uGlut / uBel;
        vec2 q = vU - .5; c *= 1. - .30 * smoothstep(.12, .62, dot(q, q));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 200.; }`, { uG: { value: null }, uGlut: { value: 0 }, uBel: { value: 1 } }, { toneMapped: true });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.dreieck = new THREE.Mesh(g, this.ende); this.dreieck.frustumCulled = false; this.scene.add(this.dreieck);
  }

  groesse(b: number, h: number): void {
    b = Math.max(b, 1); h = Math.max(h, 1); this.ziel.setSize(b, h);
    for (let i = 0; i < 5; i++) {
      const w = Math.max(b >> (i + 2), 1), q = Math.max(h >> (i + 2), 1);
      if (this.kette[i]) this.kette[i]!.setSize(w, q); else this.kette.push(new THREE.WebGLRenderTarget(w, q, { ...this.art, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    }
  }

  private male(m: THREE.ShaderMaterial, von: THREE.WebGLRenderTarget, nach: THREE.WebGLRenderTarget | null): void {
    m.uniforms.uB!.value = von.texture; (m.uniforms.uPx!.value as THREE.Vector2).set(1 / von.width, 1 / von.height);
    this.dreieck.material = m; this.gl.setRenderTarget(nach); this.gl.render(this.scene, this.cam);
  }

  /** Vom gezeichneten Bild auf den Bildschirm */
  zeige(): void {
    const gl = this.gl, auto = gl.autoClear, schatten = gl.shadowMap.needsUpdate, n = Math.min(this.glut, this.kette.length), k = this.kette; gl.autoClear = false; gl.shadowMap.needsUpdate = false;
    this.hell.uniforms.uBel!.value = this.ende.uniforms.uBel!.value = gl.toneMappingExposure;
    if (n) {
      this.male(this.hell, this.ziel, k[0]!);
      for (let i = 1; i < n; i++) this.male(this.ab, k[i - 1]!, k[i]!);
      for (let i = n - 1; i > 0; i--) this.male(this.auf, k[i]!, k[i - 1]!);
    }
    this.ende.uniforms.uG!.value = k[0]?.texture ?? null; this.ende.uniforms.uGlut!.value = n ? 0.42 : 0;
    this.male(this.ende, this.ziel, null);
    gl.autoClear = auto; gl.shadowMap.needsUpdate = schatten;
  }

  dispose(): void { this.ziel.dispose(); for (const t of this.kette) t.dispose(); for (const m of [this.hell, this.ab, this.auf, this.ende]) m.dispose(); this.dreieck.geometry.dispose(); }
}

/** Kann dieses Gerät in das knappe Format mit Kantenglättung zeichnen? */
function kann(gl: THREE.WebGLRenderer): boolean {
  const c = gl.getContext() as WebGL2RenderingContext; if (!c.getExtension('EXT_color_buffer_float')) return false;
  const f = c.createFramebuffer(), r = c.createRenderbuffer(); c.bindFramebuffer(c.FRAMEBUFFER, f); c.bindRenderbuffer(c.RENDERBUFFER, r);
  c.renderbufferStorageMultisample(c.RENDERBUFFER, Math.min(4, c.getParameter(c.MAX_SAMPLES) as number), c.R11F_G11F_B10F, 4, 4); c.framebufferRenderbuffer(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.RENDERBUFFER, r);
  const ok = c.checkFramebufferStatus(c.FRAMEBUFFER) === c.FRAMEBUFFER_COMPLETE && c.getError() === c.NO_ERROR;
  c.bindFramebuffer(c.FRAMEBUFFER, null); c.bindRenderbuffer(c.RENDERBUFFER, null); c.deleteFramebuffer(f); c.deleteRenderbuffer(r); gl.resetState();
  return ok;
}
