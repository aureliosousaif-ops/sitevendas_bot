import Image from "next/image";
import { MASCOT } from "@/components/brand/mascot-assets";

/**
 * Abertura cinematográfica da página inicial (~5 s): partículas e luz, a Nickzinha entra com
 * aproximação de câmera, o nome acende em neon, a mensagem aparece e a cortina se dissolve.
 * Só CSS (globals.css, bloco "Intro"): funciona sem JavaScript e não atrasa o conteúdo, que já
 * está renderizado por baixo. Uma vez por sessão; some com prefers-reduced-motion.
 * "Entrar no site", clique em qualquer ponto da abertura ou Esc pulam na hora.
 */

// Posições fixas (não aleatórias): o HTML do servidor e o do navegador precisam ser iguais.
const PARTICLES = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    left: `${(r(1) * 100).toFixed(1)}%`,
    top: `${(30 + r(2) * 70).toFixed(1)}%`,
    size: `${(2 + r(3) * 4).toFixed(1)}px`,
    delay: `${(r(4) * 1.4).toFixed(2)}s`,
    dur: `${(3.2 + r(5) * 2.6).toFixed(2)}s`,
    hue: i % 3 === 0 ? "#9333ea" : "#ec4899",
  };
});
const BURST = Array.from({ length: 10 }, (_, i) => ({ angle: `${i * 36 + 8}deg`, dist: `${70 + (i % 3) * 28}px`, delay: `${2.05 + (i % 4) * 0.05}s` }));

const SCRIPT =
  "try{var d=document.documentElement,k='nb-intro';if(sessionStorage.getItem(k))d.classList.add('nb-seen');else{sessionStorage.setItem(k,'1');setTimeout(function(){d.classList.add('nb-seen')},5800)}}catch(e){}" +
  "var s=function(){var d=document.documentElement;if(d.classList.contains('nb-skip'))return;d.classList.add('nb-skip');setTimeout(function(){d.classList.add('nb-seen')},800)};" +
  "document.addEventListener('keydown',function(e){if(e.key==='Escape')s()});" +
  "document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.nb-intro'))s()});";

export function Intro() {
  return (
    <>
      {/* Roda antes do overlay ser pintado: visitas seguintes na mesma sessão não mostram a intro. */}
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div className="nb-intro" role="presentation">
        <div className="nb-intro-scene" aria-hidden="true">
          <div className="nb-intro-light" />
          <div className="nb-intro-grid" />
          <div className="nb-intro-scan" />
          <span className="nb-intro-corner nb-tl" />
          <span className="nb-intro-corner nb-tr" />
          <span className="nb-intro-corner nb-bl" />
          <span className="nb-intro-corner nb-br" />
          <div className="nb-intro-particles">
            {PARTICLES.map((p, i) => (
              <i key={i} style={{ left: p.left, top: p.top, width: p.size, height: p.size, background: p.hue, animationDelay: `${p.delay}, ${p.delay}`, animationDuration: `${p.dur}, 1.2s` }} />
            ))}
          </div>
        </div>
        <div className="nb-intro-content">
          <div className="nb-intro-stage" aria-hidden="true">
            <div className="nb-intro-hero">
              <div className="nb-intro-halo" />
              <Image src={MASCOT.character.src} width={MASCOT.character.w} height={MASCOT.character.h} alt="" priority sizes="(max-width: 640px) 70vw, 380px" className="nb-intro-char" />
            </div>
            <div className="nb-intro-brand">
              <p className="nb-intro-logo font-display">NICKZINHA BOT</p>
              {BURST.map((b, i) => (
                <b key={i} style={{ ["--a" as string]: b.angle, ["--d" as string]: b.dist, animationDelay: b.delay }} />
              ))}
            </div>
            <p className="nb-intro-title font-display">Sua comunidade, sob uma nova inteligência.</p>
            <p className="nb-intro-sub">Automação, proteção e inteligência para seu grupo.</p>
          </div>
          <button type="button" className="nb-intro-enter font-display">Entrar no site</button>
        </div>
      </div>
    </>
  );
}
