(function(){
  function inj(){
    var b = document.getElementById("prime-section-hub-footer-badge") || document.getElementById("ai-section-hub-footer-badge");
    if(!b) return;
    var f = document.querySelector("footer,.footer,#footer,[role='contentinfo']");
    if(f) {
      f.appendChild(b);
    } else {
      b.style.position = "relative";
      b.style.borderTop = "1px solid #e5e7eb";
      b.style.background = "#ffffff";
      document.body.appendChild(b);
    }
  }
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inj);
  } else {
    inj();
  }
})();
