require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.use('/api', require('./routes/auth'));
app.use('/api/productos', require('./routes/productos'));
app.use('/api/categorias', require('./routes/categorias'));
app.use('/api/usuarios', require('./routes/usuarios'));
app.use('/api/direcciones', require('./routes/direcciones'));
app.use('/api/zonas_entrega', require('./routes/zonas_entrega'));
app.use('/api/banco', require('./routes/banco'));
app.use('/api/metodo', require('./routes/metodo'));
app.use('/api/pagos', require('./routes/pagos'));
app.use('/api/entregas', require('./routes/entregas'));
app.use('/api/imagenes', require('./routes/imagenes'));
app.use('/api/pedidos', require('./routes/pedidos'));
app.use('/api/checkout', require('./routes/checkout'));


app.listen(process.env.PORT, () =>
  console.log(`Servidor en http://localhost:${process.env.PORT}`));

