import Image from "next/image";

/**
 * Abertura da página inicial: o emblema acende, o nome aparece e a cortina sobe (≈1,8 s).
 * Só CSS: funciona sem JavaScript e não atrasa o conteúdo (a página já está renderizada por baixo).
 * Aparece uma vez por sessão; some de imediato com prefers-reduced-motion. Clique ou Esc pulam.
 */
export function Intro() {
  return (
    <>
      {/* Roda antes do overlay ser pintado: visitas seguintes na mesma sessão não mostram a intro. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{var k='nb-intro';if(sessionStorage.getItem(k))document.documentElement.classList.add('nb-seen');else{sessionStorage.setItem(k,'1');setTimeout(function(){document.documentElement.classList.add('nb-seen')},6000)}}catch(e){}" +
            "var s=function(){document.documentElement.classList.add('nb-skip')};" +
            "document.addEventListener('keydown',function(e){if(e.key==='Escape')s()});" +
            "document.addEventListener('pointerdown',function(e){if(e.target.closest&&e.target.closest('.nb-intro'))s()});",
        }}
      />
      <div className="nb-intro" aria-hidden="true">
        <div className="nb-intro-mark">
          <Image src="/brand/nickzinha-logo-v2.png" alt="" width={168} height={168} priority className="nb-intro-logo" />
          <p className="nb-intro-name font-display">Nickzinha</p>
          <p className="nb-intro-tag">seu grupo, no controle</p>
        </div>
      </div>
    </>
  );
}
