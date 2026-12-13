/* Aplica o tema salvo antes da pagina pintar, evitando piscar a tela. */
(function () {
  try {
    var tema = localStorage.getItem('vendapro.tema');
    if (tema === 'escuro' || tema === 'claro') {
      document.documentElement.setAttribute('data-tema', tema);
    }
  } catch (erro) {
    /* armazenamento indisponivel: mantem o tema claro */
  }
})();
