/* Aplica o tema salvo antes da primeira pintura (sem piscar).
   Carregado sem defer no <head>; a CSP permite porque o arquivo é do próprio site. */
(function () {
  try {
    var t = localStorage.getItem("cais-tema");
    if (t === "claro") document.documentElement.setAttribute("data-theme", "light");
    else if (t === "escuro") document.documentElement.setAttribute("data-theme", "dark");
  } catch (e) { /* sem armazenamento: segue o sistema */ }
})();
