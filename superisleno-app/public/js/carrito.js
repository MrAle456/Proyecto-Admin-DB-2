/* public/js/carrito.js
   Carrito de compras guardado en el navegador (localStorage).
   Se usa en cualquier página con:  <script src="/js/carrito.js"></script>
   y queda disponible como  window.Carrito.

   El carrito solo guarda ids y cantidades "de referencia". El precio real y el
   stock los vuelve a leer el servidor cuando se crea el pedido.
*/
(function () {
  'use strict';

  const CLAVE = 'carrito_superisleno';
  const moneda = new Intl.NumberFormat('es-HN', { style: 'currency', currency: 'HNL' });

  // Evita errores de decimales (0.1 + 0.2) al sumar cantidades y precios
  function redondear(n, decimales = 3) {
    const f = 10 ** decimales;
    return Math.round((Number(n) + Number.EPSILON) * f) / f;
  }

  // Cuánto sube o baja la cantidad con cada clic: productos por peso de 0.5 en 0.5
  function paso(unidad) {
    return unidad === 'libra' || unidad === 'kg' ? 0.5 : 1;
  }

  function leer() {
    try {
      const datos = JSON.parse(localStorage.getItem(CLAVE) || '[]');
      return Array.isArray(datos)
        ? datos.filter((i) => i && Number(i.id) > 0 && Number(i.cantidad) > 0)
        : [];
    } catch {
      return [];
    }
  }

  let items = leer();

  function obtener() {
    return items.map((i) => ({ ...i }));
  }

  function notificar() {
    window.dispatchEvent(new CustomEvent('carrito:cambio', { detail: { items: obtener() } }));
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(items));
    } catch {
      /* si el navegador bloquea el almacenamiento, el carrito funciona solo en esta pestaña */
    }
    notificar();
  }

  function buscarItem(id) {
    return items.find((i) => i.id === Number(id));
  }

  // Agrega un producto (objeto que devuelve /api/productos). Respeta el stock disponible.
  function agregar(producto, cantidad) {
    const id = Number(producto.id);
    const stock = Number(producto.stock);
    const unidad = producto.unidad_medida;
    if (!Number.isFinite(stock) || stock <= 0) return { ok: false, mensaje: 'Producto agotado' };

    const incremento = cantidad ?? Math.min(paso(unidad), stock);
    let item = buscarItem(id);
    if (!item) {
      item = { id, cantidad: 0 };
      items.push(item);
    }
    item.nombre = producto.nombre;
    item.precio = Number(producto.precio);
    item.unidad_medida = unidad;
    item.imagen_url = producto.imagen_url || '';
    item.stock = stock;
    item.paso = paso(unidad);

    const objetivo = redondear(item.cantidad + incremento);
    if (objetivo > stock) {
      item.cantidad = stock;
      guardar();
      return { ok: false, mensaje: `Solo hay ${stock} disponibles de ${item.nombre}` };
    }
    item.cantidad = objetivo;
    guardar();
    return { ok: true };
  }

  // Quita un producto del carrito
  function quitar(id) {
    items = items.filter((i) => i.id !== Number(id));
    guardar();
    return { ok: true };
  }

  // Fija una cantidad exacta (0 o menos lo quita)
  function establecer(id, cantidad) {
    const item = buscarItem(id);
    if (!item) return { ok: false };
    const nueva = redondear(cantidad);
    if (nueva <= 0) return quitar(id);
    if (nueva > item.stock) {
      item.cantidad = item.stock;
      guardar();
      return { ok: false, mensaje: `Solo hay ${item.stock} disponibles de ${item.nombre}` };
    }
    item.cantidad = nueva;
    guardar();
    return { ok: true };
  }

  // direccion = 1 sube un paso, -1 baja un paso
  function sumar(id, direccion) {
    const item = buscarItem(id);
    if (!item) return { ok: false };
    return establecer(id, item.cantidad + direccion * item.paso);
  }

  function vaciar() {
    items = [];
    guardar();
  }

  function subtotal() {
    return redondear(items.reduce((suma, i) => suma + i.precio * i.cantidad, 0), 2);
  }

  function cantidadLineas() {
    return items.length;
  }

  // Formato que espera POST /api/pedidos
  function paraPedido() {
    return items.map((i) => ({ producto_id: i.id, cantidad: i.cantidad }));
  }

  // Compara el carrito con los productos actuales del servidor: quita agotados,
  // actualiza precios y ajusta cantidades que superan el stock.
  function sincronizar(lista) {
    const porId = new Map(lista.map((p) => [Number(p.id), p]));
    const quitados = [];
    const ajustados = [];

    items = items.filter((i) => {
      const p = porId.get(i.id);
      if (!p || Number(p.stock) <= 0) {
        quitados.push(i.nombre);
        return false;
      }
      return true;
    });

    items.forEach((i) => {
      const p = porId.get(i.id);
      i.nombre = p.nombre;
      i.imagen_url = p.imagen_url || '';
      i.unidad_medida = p.unidad_medida;
      i.paso = paso(p.unidad_medida);
      const precioNuevo = Number(p.precio);
      const stockNuevo = Number(p.stock);
      if (precioNuevo !== i.precio) {
        ajustados.push(`${i.nombre}: el precio cambió a ${moneda.format(precioNuevo)}`);
        i.precio = precioNuevo;
      }
      i.stock = stockNuevo;
      if (i.cantidad > stockNuevo) {
        i.cantidad = stockNuevo;
        ajustados.push(`${i.nombre}: cantidad ajustada al stock disponible`);
      }
    });

    guardar();
    return { quitados, ajustados };
  }

  // Si el carrito cambia en otra pestaña, esta se actualiza sola
  window.addEventListener('storage', (e) => {
    if (e.key === CLAVE) {
      items = leer();
      notificar();
    }
  });

  window.Carrito = {
    agregar,
    quitar,
    establecer,
    sumar,
    vaciar,
    obtener,
    buscar: (id) => {
      const item = buscarItem(id);
      return item ? { ...item } : null;
    },
    subtotal,
    cantidadLineas,
    paraPedido,
    sincronizar,
    dinero: (n) => moneda.format(n)
  };
})();