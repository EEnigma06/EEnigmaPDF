/* EEnigmaPDF · Áreas Seguras v2 · márgenes de pantalla para toda la app · colofón de EEnigma06 */
(function(){
    if(window.__EENIGMA_SAFE_AREA__)return; window.__EENIGMA_SAFE_AREA__=true;
    var mv=document.querySelector('meta[name="viewport"]');
    if(mv){ if(mv.content.indexOf('viewport-fit')<0) mv.content+=', viewport-fit=cover'; }
    else{ var m=document.createElement('meta'); m.name='viewport'; m.content='width=device-width, initial-scale=1, viewport-fit=cover'; document.head.appendChild(m); }
    var st=document.createElement('style');
    st.textContent=
      ':root{--sat:env(safe-area-inset-top,0px);--sab:env(safe-area-inset-bottom,0px);--sal:env(safe-area-inset-left,0px);--sar:env(safe-area-inset-right,0px);}' +
      'html,body{overflow-x:hidden;}';
    document.head.appendChild(st);
    console.log('[EEnigmaSafeArea] viewport-fit=cover + variables --sat/--sab/--sal/--sar activas');
})();