(function () {
  'use strict';

  function normalizar(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  document.querySelectorAll('[data-search-target]').forEach((input) => {
    const tbody = document.querySelector(input.dataset.searchTarget);
    const sinResultados = document.querySelector(input.dataset.searchEmpty);

    if (!tbody || !sinResultados) {
      console.error('El buscador administrativo no encuentra su tabla o mensaje vacío.', input);
      return;
    }

    function filtrar() {
      const termino = normalizar(input.value.trim());
      const filas = Array.from(tbody.querySelectorAll('tr'));
      const filasDeDatos = filas.filter((fila) => !fila.querySelector('td[colspan]'));
      let coincidencias = 0;

      filasDeDatos.forEach((fila) => {
        const coincide = normalizar(fila.textContent).includes(termino);
        fila.hidden = !coincide;
        if (coincide) coincidencias += 1;
      });

      sinResultados.classList.toggle(
        'd-none',
        !termino || filasDeDatos.length === 0 || coincidencias > 0
      );
    }

    input.addEventListener('input', filtrar);
    new MutationObserver(filtrar).observe(tbody, { childList: true });
    filtrar();
  });
})();
