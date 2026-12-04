// Cargar productos
const res = await fetch('/api/productos?q=leche');
const productos = await res.json();
// ...pintar las tarjetas en el HTML

// Login y guardar token
const r = await fetch('/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ correo, password })
});
const { token } = await r.json();
localStorage.setItem('token', token);

// Crear pedido (con token)
await fetch('/api/pedidos', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + localStorage.getItem('token')
  },
  body: JSON.stringify({ direccion_id: 1, metodo_id: 1,
    items: [{ producto_id: 5, cantidad: 2 }] })
});