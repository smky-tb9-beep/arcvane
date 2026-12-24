(() => {
  if (typeof window === 'undefined' || customElements.get('arcstead-badge')) return;

  const STUDIO_URL = 'https://arcsteadstudio.com';
  const LOGO_D = 'M12 39 V21 A12 12 0 0 1 36 21 V39 M4 32 L44 22';

  // One rounded tile in a 10x10 cell; four of them, skewed, make a cube face.
  const CUBE_TILES = ['0 0', '10 0', '0 10', '10 10']
    .map((t) => `<path transform="translate(${t})" d="M2.3 .6h5.4a1.7 1.7 0 0 1 1.7 1.7v5.4a1.7 1.7 0 0 1-1.7 1.7H2.3A1.7 1.7 0 0 1 .6 7.7V2.3A1.7 1.7 0 0 1 2.3 .6z"/>`)
    .join('');

  const TIERS = {
    silver: {
      title: 'Silver',
      subtitle: 'Digital Services',
      floor: 'rgba(215, 224, 238, 0.42)',
      speed: '4.5s',
    },
    gold: {
      title: 'Gold',
      subtitle: 'Advanced Solutions',
      floor: 'rgba(245, 185, 66, 0.52)',
      speed: '3.9s',
    },
    platinum: {
      title: 'Platinum',
      subtitle: 'Enterprise Grade',
      floor: 'rgba(164, 210, 255, 0.56)',
      speed: '3.5s',
    },
    original: {
      title: 'Arcstead Studio',
      subtitle: 'A product of',
      floor: 'rgba(156, 255, 51, 0.58)',
      speed: '3.2s',
    },
  };

  function svgFor(tier, title, sub) {
    if (tier === 'silver') {
      return `
        <svg class="svg" viewBox="0 0 320 112" aria-hidden="true">
          <defs>
            <linearGradient id="b" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f2f4f8"/><stop offset="28%" stop-color="#c4cad4"/>
              <stop offset="58%" stop-color="#8d94a0"/><stop offset="85%" stop-color="#c6ccd6"/><stop offset="100%" stop-color="#7c828d"/>
            </linearGradient>
            <linearGradient id="r" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#9ea5b0"/>
              <stop offset="72%" stop-color="#eef2f8"/><stop offset="100%" stop-color="#5d636e"/>
            </linearGradient>
            <radialGradient id="c" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stop-color="#282b31"/><stop offset="100%" stop-color="#090a0d"/>
            </radialGradient>
            <linearGradient id="sw" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="55%" stop-color="#b8c0cc" stop-opacity="0.7"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="sh" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/><stop offset="50%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </linearGradient>
            <filter id="gl" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3" result="x"/><feMerge><feMergeNode in="x"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <path d="M 18 76 C 10 46, 26 20, 62 17 C 86 15, 114 10, 146 8 C 118 16, 98 22, 82 32 C 56 26, 26 42, 22 72 Z" fill="url(#sw)"/>
          <path d="M 22 80 C 34 98, 66 96, 98 92 C 122 89, 146 88, 166 86 C 132 95, 92 98, 56 96 C 34 95, 22 88, 22 80 Z" fill="url(#sw)" opacity="0.75"/>
          <rect x="34" y="21" width="268" height="68" rx="34" fill="url(#b)" stroke="rgba(255,255,255,0.65)" stroke-width="1.2"/>
          <rect x="36" y="23" width="264" height="64" rx="32" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="1"/>
          <rect class="runner" x="34" y="21" width="268" height="68" rx="34" fill="none" stroke="url(#sh)" stroke-width="2" pathLength="100" filter="url(#gl)"/>
          <g transform="translate(244 35) scale(0.84)" opacity="0.75">
            <path d="${LOGO_D}" transform="translate(1 1.2)" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="${LOGO_D}" fill="none" stroke="rgba(28,32,38,0.42)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <circle cx="62" cy="55" r="39" fill="url(#r)" stroke="rgba(255,255,255,0.85)" stroke-width="1.4"/>
          <circle cx="62" cy="55" r="33.5" fill="url(#c)" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>
          <path d="M 45 71 L 62 35 L 79 71" fill="none" stroke="url(#r)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 55 62 L 73 54" fill="none" stroke="#eef2f8" stroke-width="3.6" stroke-linecap="round"/>
          <line x1="118" y1="36" x2="118" y2="74" stroke="rgba(18,20,24,0.38)" stroke-width="1.2"/>
          <text x="131" y="54" fill="#101216" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="700" letter-spacing="-0.02em">${title}</text>
          <text x="131" y="72" fill="#2b2f36" font-family="Inter, system-ui, sans-serif" font-size="11.5" font-weight="500">${sub}</text>
        </svg>
      `;
    }
    if (tier === 'gold') {
      return `
        <svg class="svg" viewBox="0 0 320 112" aria-hidden="true">
          <defs>
            <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#3c2810"/><stop offset="45%" stop-color="#1b1208"/><stop offset="100%" stop-color="#2c1c0a"/>
            </linearGradient>
            <linearGradient id="bd" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff4c4"/><stop offset="28%" stop-color="#e5b143"/><stop offset="56%" stop-color="#8c5c12"/><stop offset="82%" stop-color="#f7cf68"/><stop offset="100%" stop-color="#7c4f0e"/>
            </linearGradient>
            <linearGradient id="cr" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff6cf"/><stop offset="55%" stop-color="#f0bd4a"/><stop offset="100%" stop-color="#a87018"/>
            </linearGradient>
            <filter id="gl" x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="3.2" result="x"/><feMerge><feMergeNode in="x"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <path d="M 52 21 H 294 Q 305 21 301 31 L 281 79 Q 277 88 266 88 H 192 L 184 95 H 168 L 174 88 H 52 Z" fill="url(#bg)" stroke="url(#bd)" stroke-width="2"/>
          <path class="runner" d="M 52 21 H 294 Q 305 21 301 31 L 281 79 Q 277 88 266 88 H 192 L 184 95 H 168 L 174 88 H 52 Z" fill="none" stroke="#fff3bc" stroke-width="2.2" pathLength="100" filter="url(#gl)"/>
          <g transform="translate(239 34) scale(0.84)">
            <path d="${LOGO_D}" transform="translate(1 1.2)" fill="none" stroke="rgba(255,228,150,0.24)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="${LOGO_D}" fill="none" stroke="rgba(10,6,2,0.72)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <polygon points="56,11 94,32 94,76 56,97 18,76 18,32" fill="#1b1208" stroke="url(#bd)" stroke-width="2.4"/>
          <polygon points="56,18 87,36 87,72 56,90 25,72 25,36" fill="rgba(240,189,74,0.08)" stroke="rgba(247,207,104,0.55)" stroke-width="1"/>
          <path d="M 39 63 L 36 45 L 47 53 L 56 41 L 65 53 L 76 45 L 73 63 Z" fill="url(#cr)" filter="url(#gl)"/>
          <rect x="39" y="65.5" width="34" height="3.5" rx="1.5" fill="url(#cr)"/>
          <circle cx="36" cy="43.5" r="2.2" fill="#fff6cf"/><circle cx="56" cy="39" r="2.5" fill="#fff6cf"/><circle cx="76" cy="43.5" r="2.2" fill="#fff6cf"/>
          <line x1="110" y1="36" x2="110" y2="74" stroke="rgba(247,207,104,0.48)" stroke-width="1.2"/>
          <text x="123" y="54" fill="#fff2cb" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="600" letter-spacing="-0.02em">${title}</text>
          <text x="123" y="72" fill="rgba(255,232,180,0.78)" font-family="Inter, system-ui, sans-serif" font-size="11.5" font-weight="400">${sub}</text>
        </svg>
      `;
    }
    if (tier === 'platinum') {
      return `
        <svg class="svg" viewBox="0 0 320 112" aria-hidden="true">
          <defs>
            <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#192130"/><stop offset="50%" stop-color="#0d111a"/><stop offset="100%" stop-color="#161d2b"/>
            </linearGradient>
            <linearGradient id="bd" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/><stop offset="30%" stop-color="#9ec5f0"/><stop offset="62%" stop-color="#4e6282"/><stop offset="88%" stop-color="#e2f0ff"/><stop offset="100%" stop-color="#6c80a0"/>
            </linearGradient>
            <linearGradient id="cr" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#a8c9f0"/><stop offset="78%" stop-color="#3e5170"/><stop offset="100%" stop-color="#cfe4ff"/>
            </linearGradient>
            <filter id="gl" x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="3.4" result="x"/><feMerge><feMergeNode in="x"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <path d="M 58 21 H 296 Q 306 21 302 31 L 283 80 Q 279 89 268 89 H 58 Z" fill="url(#bg)" stroke="url(#bd)" stroke-width="2"/>
          <line x1="90" y1="21" x2="220" y2="21" stroke="#ffffff" stroke-width="2.2" opacity="0.7" filter="url(#gl)"/>
          <path class="runner" d="M 58 21 H 296 Q 306 21 302 31 L 283 80 Q 279 89 268 89 H 58 Z" fill="none" stroke="#d8ecff" stroke-width="2.4" pathLength="100" filter="url(#gl)"/>
          <g transform="translate(241 35) scale(0.84)">
            <path d="${LOGO_D}" transform="translate(1 1.2)" fill="none" stroke="rgba(210,232,255,0.24)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="${LOGO_D}" fill="none" stroke="rgba(4,7,14,0.75)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <polygon points="56,10 95,42 56,98 16,58 32,26" fill="#101622" stroke="url(#bd)" stroke-width="1.8"/>
          <polygon points="56,10 95,42 56,46" fill="rgba(255,255,255,0.22)"/>
          <polygon points="56,10 32,26 56,46" fill="rgba(168,208,255,0.16)"/>
          <polygon points="16,58 56,98 38,60" fill="rgba(255,255,255,0.12)"/>
          <polygon points="44,40 68,40 76,50 56,75 36,50" fill="url(#cr)" stroke="#ffffff" stroke-width="1"/>
          <polyline points="36,50 76,50" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="0.9"/>
          <polyline points="44,40 49,50 56,75 63,50 68,40" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="0.9"/>
          <polyline points="49,50 56,40 63,50" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="0.9"/>
          <line x1="110" y1="36" x2="110" y2="74" stroke="rgba(216,236,255,0.42)" stroke-width="1.2"/>
          <text x="123" y="54" fill="#f5f9ff" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="600" letter-spacing="-0.02em">${title}</text>
          <text x="123" y="72" fill="rgba(210,228,250,0.78)" font-family="Inter, system-ui, sans-serif" font-size="11.5" font-weight="400">${sub}</text>
        </svg>
      `;
    }
    return `
      <svg class="svg" viewBox="0 0 320 112" aria-hidden="true">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1a2216"/><stop offset="50%" stop-color="#0f120d"/><stop offset="100%" stop-color="#161d13"/>
          </linearGradient>
          <linearGradient id="rb" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#c9ff85"/><stop offset="48%" stop-color="#9cff33"/><stop offset="100%" stop-color="#53b300"/>
          </linearGradient>
          <linearGradient id="seam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4ff9c" /><stop offset="0.5" stop-color="#9cff33" /><stop offset="1" stop-color="#4f9e00" /></linearGradient>
          <linearGradient id="ctop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a3aa9b" /><stop offset="1" stop-color="#4d5347" /></linearGradient>
          <linearGradient id="cleft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#434840" /><stop offset="1" stop-color="#171915" /></linearGradient>
          <linearGradient id="cright" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d5a22" /><stop offset="1" stop-color="#7fd61f" /></linearGradient>
          <filter id="gl" x="-30%" y="-45%" width="160%" height="190%"><feGaussianBlur stdDeviation="3.8" result="x"/><feMerge><feMergeNode in="x"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <path d="M 192 22 C 232 18, 258 4, 286 9 C 310 13, 314 48, 304 74 C 294 98, 266 106, 234 94 C 216 88, 202 88, 184 88" fill="rgba(156,255,51,0.16)" stroke="url(#rb)" stroke-width="2.2" filter="url(#gl)"/>
        <rect x="18" y="21" width="284" height="68" rx="34" fill="url(#bg)" stroke="url(#rb)" stroke-width="1.8"/>
        <rect class="runner" x="18" y="21" width="284" height="68" rx="34" fill="none" stroke="#e2ffad" stroke-width="2.4" pathLength="100" filter="url(#gl)"/>
        <g transform="translate(245 35) scale(0.84)">
          <path d="${LOGO_D}" transform="translate(1 1.2)" fill="none" stroke="rgba(156,255,51,0.3)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${LOGO_D}" fill="none" stroke="rgba(5,9,3,0.78)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <circle cx="56" cy="55" r="28" fill="rgba(156,255,51,0.1)" stroke="rgba(156,255,51,0.45)" stroke-width="1.2"/>
        <g transform="translate(56 55) scale(0.72)">
          <polygon points="0,-29 25,-14.5 25,14.5 0,29 -25,14.5 -25,-14.5" fill="url(#seam)" stroke="url(#seam)" stroke-width="1.5" stroke-linejoin="round" />
          <g transform="matrix(1.3 0.75 -1.3 0.75 0 -30)" fill="url(#ctop)" stroke="#d9e0d0" stroke-opacity="0.6" stroke-width="0.35">${CUBE_TILES}</g>
          <g transform="matrix(1.3 0.75 0 1.5 -26 -15)" fill="url(#cleft)" stroke="#a3aa9b" stroke-opacity="0.5" stroke-width="0.35">${CUBE_TILES}</g>
          <g transform="matrix(1.3 -0.75 0 1.5 0 0)" fill="url(#cright)" stroke="#d4ff9c" stroke-opacity="0.6" stroke-width="0.35">${CUBE_TILES}</g>
        </g>
        <line x1="100" y1="36" x2="100" y2="74" stroke="rgba(156,255,51,0.42)" stroke-width="1.2"/>
        <text x="113" y="48" fill="rgba(212,245,178,0.8)" font-family="Inter, system-ui, sans-serif" font-size="11.5" font-weight="400">${sub}</text>
        <text x="113" y="68" fill="#f5f5f3" font-family="Inter, system-ui, sans-serif" font-size="18.5" font-weight="600" letter-spacing="-0.02em">${title}</text>
      </svg>
    `;
  }

  class ArcsteadBadge extends HTMLElement {
    static get observedAttributes() {
      return ['tier', 'size', 'theme', 'project', 'product', 'case-study'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._raf = 0;
      this._cleanup = null;
    }

    connectedCallback() { this.render(); }
    disconnectedCallback() { if (this._cleanup) this._cleanup(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }

    render() {
      if (this._cleanup) {
        this._cleanup();
        this._cleanup = null;
      }

      const rawTier = (this.getAttribute('tier') || 'gold').toLowerCase();
      const tierKey = TIERS[rawTier] ? rawTier : 'gold';
      const s = TIERS[tierKey];
      const isFooter = this.getAttribute('size') !== 'showcase';
      const isLight = this.getAttribute('theme') === 'light';
      const project = this.getAttribute('project') || (tierKey === 'original' ? 'learnisium-hub' : 'client-site');
      const customProduct = (this.getAttribute('product') || '').trim();
      const isOriginal = tierKey === 'original';
      const title = customProduct && isOriginal ? customProduct : s.title;
      const subtitle = customProduct && isOriginal ? `${s.title} product` : s.subtitle;
      const label = isOriginal && !customProduct ? `${subtitle} ${title}` : `${title} — ${subtitle}`;
      const caseStudy = (this.getAttribute('case-study') || '').trim();

      const params = new URLSearchParams({
        utm_source: 'footer-badge',
        utm_medium: tierKey,
        utm_content: project,
      });
      const path = caseStudy ? `/work/${encodeURIComponent(caseStudy)}` : '/';
      const href = `${STUDIO_URL}${path}?${params.toString()}`;

      const w = isFooter ? 236 : 304;
      const h = isFooter ? 82 : 106;

      this.shadowRoot.innerHTML = `
        <style>
          @keyframes run { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
          @keyframes breathe {
            0%, 100% { opacity: ${isLight ? '0.25' : '0.55'}; transform: scaleX(0.94); }
            50% { opacity: ${isLight ? '0.45' : '0.88'}; transform: scaleX(1.04); }
          }
          :host { display: inline-block; line-height: 1; }
          a {
            display: inline-block; position: relative;
            width: ${w}px; height: ${h}px;
            text-decoration: none; perspective: 900px; user-select: none;
          }
          .stage {
            position: relative; display: block; width: 100%; height: 100%;
            transform-style: preserve-3d;
            transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
            will-change: transform; transition: filter 0.35s ease;
          }
          ${isOriginal ? '' : 'a:hover .stage { filter: brightness(1.08); }'}
          .svg {
            position: relative; z-index: 2; width: 100%; height: 100%; display: block; overflow: visible;
            filter: ${isLight ? 'drop-shadow(0 10px 18px rgba(0,0,0,0.24))' : 'drop-shadow(0 12px 22px rgba(0,0,0,0.55))'};
          }
          .runner { stroke-dasharray: 18 82; stroke-linecap: round; animation: run ${s.speed} linear infinite; }
          .floor {
            position: absolute; left: 12%; right: 12%; bottom: -4px; height: 18px; border-radius: 50%;
            background: radial-gradient(closest-side, ${s.floor}, transparent 76%);
            filter: blur(9px); pointer-events: none; animation: breathe 4.4s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) { .runner, .floor { animation: none !important; } }
        </style>
        <a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${label}. Visit arcsteadstudio.com">
          <span class="stage">
            <span class="floor" aria-hidden="true"></span>
            ${svgFor(tierKey, title, subtitle)}
          </span>
        </a>
      `;

      if (isOriginal) return; // this badge has no hover effect
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (matchMedia('(hover: none), (pointer: coarse)').matches) return;

      const link = this.shadowRoot.querySelector('a');
      const stage = this.shadowRoot.querySelector('.stage');
      if (!link || !stage) return;

      let tx = 0, ty = 0, cx = 0, cy = 0, vx = 0, vy = 0, active = false;
      const maxTilt = 12;

      const tick = () => {
        vx = (vx + (tx - cx) * 0.14) * 0.74;
        vy = (vy + (ty - cy) * 0.14) * 0.74;
        cx += vx; cy += vy;
        stage.style.setProperty('--rx', `${cx.toFixed(2)}deg`);
        stage.style.setProperty('--ry', `${cy.toFixed(2)}deg`);
        if (!active && Math.abs(cx) < 0.04 && Math.abs(cy) < 0.04 && Math.abs(vx) < 0.02 && Math.abs(vy) < 0.02) {
          stage.style.setProperty('--rx', '0deg');
          stage.style.setProperty('--ry', '0deg');
          this._raf = 0;
          return;
        }
        this._raf = requestAnimationFrame(tick);
      };

      const onMove = (e) => {
        if (e.pointerType === 'touch') return;
        const r = link.getBoundingClientRect();
        const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        active = true;
        ty = (px - 0.5) * maxTilt * 2;
        tx = (0.5 - py) * maxTilt * 2;
        if (!this._raf) this._raf = requestAnimationFrame(tick);
      };

      const onLeave = () => {
        active = false; tx = 0; ty = 0;
        if (!this._raf) this._raf = requestAnimationFrame(tick);
      };

      link.addEventListener('pointermove', onMove);
      link.addEventListener('pointerleave', onLeave);
      link.addEventListener('pointercancel', onLeave);

      this._cleanup = () => {
        if (this._raf) cancelAnimationFrame(this._raf);
        this._raf = 0;
        link.removeEventListener('pointermove', onMove);
        link.removeEventListener('pointerleave', onLeave);
        link.removeEventListener('pointercancel', onLeave);
      };
    }
  }

  customElements.define('arcstead-badge', ArcsteadBadge);
})();
