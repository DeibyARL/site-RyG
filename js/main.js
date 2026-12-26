// [MÓDULO: CONFIGURACIÓN EDITABLE]
// >>> CAMBIA AQUÍ TU WHATSAPP (58 + número sin el 0 inicial, sin +) <<<
const WHATSAPP = '584120000000';  // código de país + número, sin "+"
const TASA_INICIAL = 948.9664;    // solo se usa si la tabla config está vacía
const SUPABASE_URL = 'https://ovtqvboqqrxvmccthebx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_qC4CgO-rOHnyW-BUDfRLKg_aKFptQe8'; // clave pública
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const CLAVE = 'rg_carrito';

// [MÓDULO: CATEGORÍAS BASE] (novedades y ofertas se llenan con las casillas de cada producto)
const CATEGORIAS_INICIALES = ['Damas', 'Caballeros', 'Niños', 'Accesorios', 'Novedades', 'Ofertas']
  .map(nombre => ({ id: nombre.toLowerCase().replace('ñ', 'n'), nombre, portada: '' }));
const VIRTUALES = ['novedades', 'ofertas'];

// [MÓDULO: CATÁLOGO INICIAL]
const ROPA = ['S', 'M', 'L', 'XL'], PANTALON = ['28', '30', '32', '34', '36'];
const P = (id, nombre, precio, categoria, tallas, extra = {}) =>
  ({ id, nombre, precio, categoria, tallas, oferta: false, precioOferta: 0, destacado: false, nuevo: false, foto: '', colores: [], stock: null, ...extra });
const CATALOGO_INICIAL = [
  P(1, 'Blusa Aura', 22, 'damas', ROPA, { destacado: true, nuevo: true }),
  P(2, 'Vestido Siena', 38, 'damas', ROPA, { destacado: true, nuevo: true }),
  P(3, 'Jeans Classic Fit', 35, 'caballeros', PANTALON, { destacado: true }),
  P(4, 'Camisa Oxford Essential', 29, 'caballeros', ROPA, { destacado: true }),
  P(5, 'Polo Urban', 24, 'caballeros', ROPA, { oferta: true }),
  P(6, 'Pantalón Chino', 33, 'caballeros', PANTALON),
  P(7, 'Bolso Minimal', 27, 'accesorios', ['Única'], { nuevo: true }),
  P(8, 'Cinturón Classic', 18, 'accesorios', ['S/M', 'L/XL'], { oferta: true })
];

// [MÓDULO: ALMACENAMIENTO LOCAL (solo carrito y datos del cliente)]
const guardado = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// [MÓDULO: DATOS EN SUPABASE]
let PRODUCTOS = [], CATEGORIAS = CATEGORIAS_INICIALES, tasa = TASA_INICIAL, cargado = false;
const SLUG_OK = /^[a-z0-9-]+$/;
// Solo https:// (máx. 500 caracteres) o imágenes dentro de assets/img/. Nunca base64.
const FOTO_OK = /^(https:\/\/[^\s"'<>\\]+|assets\/img\/[^"'<>\\?#]+\.(jpe?g|png|webp|gif|avif))?$/i;
const fotoOk = s => typeof s === 'string' && s.length <= 500 && !s.includes('..') && FOTO_OK.test(s);
const texto = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const cargaImagen = url => !url || new Promise(listo => {
  const img = new Image();
  img.onload = () => listo(true);
  img.onerror = () => listo(false);
  img.src = url;
});
const deFila = r => ({ id: Number(r.id), nombre: r.nombre, precio: Number(r.precio), categoria: r.categoria,
  tallas: r.tallas?.length ? r.tallas : ['Única'], oferta: !!r.oferta, precioOferta: Number(r.precio_oferta) || 0,
  destacado: !!r.destacado, nuevo: !!r.nuevo, foto: fotoOk(r.foto_url || '') ? r.foto_url || '' : '', fotoInvalida: !fotoOk(r.foto_url || ''),
  colores: r.colores ?? [], stock: r.stock ?? null });
const aFila = ({ foto, precioOferta, fotoInvalida, ...p }) => ({ ...p, precio_oferta: precioOferta || null, foto_url: foto || '' });
async function pedir(consulta) {
  const { data, error } = await consulta;
  if (error) throw error;
  return data;
}
async function cargar() {
  if (!db) throw new Error('network: no cargó la librería de Supabase');
  const [config, cats, prods] = await Promise.all([
    pedir(db.from('config').select('tasa_usd_bs').eq('id', 1).maybeSingle()),
    pedir(db.from('categorias').select('id,nombre,portada')),
    pedir(db.from('productos').select('*').order('id'))
  ]);
  tasa = Number(config?.tasa_usd_bs) || TASA_INICIAL;
  const mapa = new Map(CATEGORIAS_INICIALES.filter(c => VIRTUALES.includes(c.id)).map(c => [c.id, c]));
  cats.filter(c => SLUG_OK.test(c.id)).forEach(c => mapa.set(c.id, { id: c.id, nombre: c.nombre, portada: fotoOk(c.portada || '') ? c.portada || '' : '' }));
  const orden = c => { const i = CATEGORIAS_INICIALES.findIndex(b => b.id === c.id); return i < 0 ? 3.5 : i; };
  CATEGORIAS = [...mapa.values()].sort((a, b) => orden(a) - orden(b));
  PRODUCTOS = prods.map(deFila);
  cargado = true;
}
function mensajeError(e) {
  const t = `${e.message} ${e.code || ''}`;
  if (/failed to fetch|network/i.test(t)) return `Sin conexión con Supabase: ${e.message}`;
  const pista = /23505|duplicate/i.test(t) ? 'Ese identificador ya existe.'
    : /42501|row-level/i.test(t) ? 'Supabase bloqueó el cambio por las reglas RLS.'
    : /jwt|expired/i.test(t) ? 'Tu sesión expiró: cierra sesión y vuelve a entrar.'
    : /23503/.test(t) ? 'La categoría está en uso o no existe.'
    : /23514|22P02|23502/.test(t) ? 'El formato de algún dato no es válido.' : 'No se pudo completar.';
  return `${pista} Detalle: ${e.message}${e.code ? ` (código ${e.code})` : ''}`;
}
const validasCat = l => Array.isArray(l) && l.every(c => c && texto(c.id, 40) && SLUG_OK.test(c.id) && c.id !== 'todas' &&
  texto(c.nombre, 40) && fotoOk(c.portada || ''));
const valido = (l, cats = CATEGORIAS) => Array.isArray(l) && l.every(p =>
  p && Number.isSafeInteger(p.id) && texto(p.nombre, 60) && Number.isFinite(p.precio) && p.precio > 0 &&
  !VIRTUALES.includes(p.categoria) && cats.some(c => c.id === p.categoria) &&
  Array.isArray(p.tallas) && p.tallas.length > 0 && p.tallas.every(t => texto(t, 15)) && fotoOk(p.foto || '') &&
  (!p.precioOferta || (p.precioOferta > 0 && p.precioOferta < p.precio)) &&
  (p.colores ?? []).every(x => texto(x, 20)) && (p.stock == null || (Number.isInteger(p.stock) && p.stock >= 0)));
const precio = p => p.oferta && p.precioOferta > 0 ? p.precioOferta : p.precio;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const relleno = n => `https://placehold.co/600x750/E9E0D4/292622?text=${encodeURIComponent(n)}`;
// Si una foto no existe, muestra una imagen de prueba
document.addEventListener('error', e => {
  const i = e.target;
  if (i.dataset?.nombre && !i.dataset.fallo) { i.dataset.fallo = 1; i.src = relleno(i.dataset.nombre); }
}, true);

const $ = (s, c = document) => c.querySelector(s);
const aviso = t => { const e = $('#estado'); if (e) e.textContent = t; };
const dinero = (n, t = tasa) => `$${n.toFixed(2)} · Bs. ${(n * t).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const buscar = id => PRODUCTOS.find(p => p.id === id);

// [MÓDULO: CARRITO]
function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE)) || [];
    // No se filtra por catálogo: un fallo de red nunca debe borrar artículos
    return datos.filter(i => Number.isSafeInteger(i?.id) && typeof i.talla === 'string' && i.cantidad > 0);
  } catch { return []; }
}
let carrito = leer();
const disponible = i => {
  const p = buscar(i.id);
  return !!p && p.tallas.includes(i.talla) && (!p.colores.length || p.colores.includes(i.color));
};
const enCarrito = id => carrito.filter(i => i.id === id && disponible(i)).reduce((s, i) => s + i.cantidad, 0);
const excede = p => p.stock != null && enCarrito(p.id) > p.stock;
const hayCupo = p => p.stock == null || enCarrito(p.id) < p.stock;
const total = () => carrito.filter(disponible).reduce((s, i) => s + precio(buscar(i.id)) * i.cantidad, 0);

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="drawer" aria-labelledby="titulo-carrito">
    <div class="row"><h2 id="titulo-carrito">Tu carrito</h2><button class="link" data-close>Cerrar</button></div>
    <div id="items"></div>
    <p class="row"><strong>Total</strong><span class="price" id="total"></span></p>
    <form id="cliente" novalidate>
      <label>Nombre completo <input name="nombre" required autocomplete="name"></label>
      <label>Cédula <input name="cedula" required placeholder="V-12345678"></label>
      <label>Teléfono <input name="telefono" type="tel" required placeholder="04121234567"></label>
      <label>Entrega <select name="entrega" required><option value="">Elige una opción</option><option>Retiro en tienda</option><option>Motoboy</option><option>Agencia de envío</option></select></label>
      <fieldset data-si="retiro"><p class="notice">Retira solo después de nuestra confirmación. Los pedidos con pago en efectivo se cancelan si no se retiran en 2 días.</p></fieldset>
      <fieldset data-si="motoboy">
        <label>¿Cuándo pagas? <select name="momento" required><option>Pago online</option><option>Pago al recibir</option></select></label>
        <label>Dirección / zona <input name="direccion" required></label>
        <label>Punto de referencia <input name="referencia" required></label>
      </fieldset>
      <fieldset data-si="agencia">
        <label>Agencia <input name="agencia" list="agencias" required placeholder="Tealca, Zoom, MRW u otra"></label>
        <datalist id="agencias"><option>Tealca</option><option>Zoom</option><option>MRW</option></datalist>
        <label>Ciudad / estado <input name="ciudad" required></label>
        <label>Sucursal o dirección <input name="sucursal" required></label>
        <label>Nombre de quien recibe <input name="receptor" required></label>
        <label>Cédula de quien recibe <input name="cedulaReceptor" required placeholder="V-12345678"></label>
      </fieldset>
      <label>Forma de pago <select name="pago" required></select></label>
      <fieldset data-si="efectivo">
        <label>Moneda del efectivo <select name="moneda" required><option value="">Elige Bs. o USD</option><option>Bs.</option><option>USD</option></select></label>
        <label>¿Necesita cambio/vuelto? <select name="cambio" required><option value="">Elige Sí o No</option><option>Sí</option><option>No</option></select></label>
        <fieldset data-si="cambio">
          <label>¿Con cuánto paga? (en la moneda elegida) <input name="monto" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>
        </fieldset>
      </fieldset>
      <p id="datos-pago" class="notice"></p>
      <small class="muted">Tus datos se guardan en este dispositivo y se envían en el pedido.</small>
    </form>
    <p class="notice">Paga únicamente después de que confirmemos la disponibilidad. Esta web no realiza cobros automáticos.</p>
    <p id="error-form" role="alert"></p>
    <a id="wa-manual" class="link" target="_blank" rel="noopener" hidden>¿No se abrió WhatsApp? Toca aquí</a>
    <button class="btn" id="enviar">Enviar pedido por WhatsApp</button>
  </dialog>`);
const drawer = $('.drawer');

// [MÓDULO: DATOS DE PAGO] (edita aquí cuentas y teléfonos)
const PAGOS = {
  'Pago Móvil BNC': ['Banco: BNC (0191)', 'Titular: Representaciones R&G', 'RIF: J-401705243', 'Teléfono: 0424-9078615', 'Cuenta (transferencia): 01910044812344021683'],
  'Pago Móvil Banco de Venezuela': ['Banco: Banco de Venezuela (0102)', 'Titular: Representaciones R&G', 'RIF: J-401705243', 'Teléfono: 0424-9078615', 'Cuenta (transferencia): 01020476310001676912'],
  'Binance USDT': ['Usuario: Representaciones RyG', 'ID Binance: 861168649'],
  'Efectivo': []
};

// [MÓDULO: DATOS DEL CLIENTE, ENTREGA Y PAGO]
const form = $('#cliente'), campos = form.elements;
const previos = guardado('rg_cliente', {});
const poner = () => Object.entries(previos).forEach(([k, v]) => { if (campos[k]) campos[k].value = v; });
const cliente = () => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
function actualizarEntrega() {
  const entrega = campos.entrega.value;
  const alRecibir = entrega === 'Motoboy' && campos.momento.value === 'Pago al recibir';
  const opciones = Object.keys(PAGOS).filter(n => alRecibir ? n === 'Efectivo' : entrega === 'Retiro en tienda' || n !== 'Efectivo');
  const elegido = campos.pago.value || previos.pago; // restaura el pago guardado
  campos.pago.innerHTML = '<option value="">Elige una opción</option>' + opciones.map(n => `<option>${n}</option>`).join('');
  campos.pago.value = opciones.includes(elegido) ? elegido : alRecibir ? 'Efectivo' : '';
  const activos = { retiro: entrega === 'Retiro en tienda', motoboy: entrega === 'Motoboy', agencia: entrega === 'Agencia de envío', efectivo: campos.pago.value === 'Efectivo', cambio: campos.pago.value === 'Efectivo' && campos.cambio.value === 'Sí' };
  form.querySelectorAll('[data-si]').forEach(el => {
    const activo = activos[el.dataset.si];
    el.hidden = !activo;
    // Los campos ocultos no se validan ni se envían
    el.disabled = !activo;
  });
  $('#datos-pago').textContent = (PAGOS[campos.pago.value] || []).join('\n');
}
poner(); actualizarEntrega();
form.addEventListener('input', () => {
  $('#error-form').textContent = '';
  actualizarEntrega();
  Object.assign(previos, cliente());
  delete previos.cambio; delete previos.monto; // el vuelto se pregunta en cada pedido
  escribir('rg_cliente', previos);
});
form.addEventListener('submit', e => e.preventDefault());

// [MÓDULO: VALIDACIÓN Y REGISTRO DEL PEDIDO]
function fallo(campo, texto) {
  $('#error-form').textContent = texto;
  campo.focus({ preventScroll: true });
  campo.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return false;
}
function validarPedido() {
  actualizarEntrega();
  $('#error-form').textContent = '';
  // :disabled incluye los campos dentro de fieldsets ocultos
  const activos = [...form.querySelectorAll('input, select')].filter(el => !el.matches(':disabled'));
  for (const el of activos) {
    let v = el.value.trim();
    if (el.name === 'telefono') v = v.replace(/[\s().-]/g, '').replace(/^\+?58(?=\d{10}$)/, '0');
    if (el.name.startsWith('cedula')) v = v.replace(/[\s.]/g, '').toUpperCase().replace(/^(\d)/, 'V-$1');
    if (el.tagName === 'INPUT') el.value = v;
    const nombre = el.labels[0].firstChild.textContent.trim();
    if (!v) return fallo(el, `Completa el campo «${nombre}».`);
    if (el.name.startsWith('cedula') && !/^[VE]-?\d{5,9}$/.test(v)) return fallo(el, `Revisa «${nombre}». Ejemplo: V-12345678.`);
    if (el.name === 'telefono' && !/^\+?\d{10,15}$/.test(v)) return fallo(el, 'Revisa el teléfono. Ejemplo: 04121234567.');
  }
  if (campos.cambio.value === 'Sí' && campos.pago.value === 'Efectivo') {
    const debe = Number((campos.moneda.value === 'USD' ? total() : total() * tasa).toFixed(2));
    if (!(Number(campos.monto.value) >= debe)) return fallo(campos.monto, `El monto debe cubrir el total (${debe.toFixed(2)} ${campos.moneda.value}).`);
  }
  return true;
}
let ultimoRegistrado = '';
// Se guarda sin esperar la respuesta, para que el celular no bloquee la ventana de WhatsApp
function registrarPedido(firma, detalle) {
  if (!db || firma === ultimoRegistrado) return;
  ultimoRegistrado = firma;
  const usd = Number(total().toFixed(2));
  db.from('pedidos').insert({ total_usd: usd, total_bs: Number((usd * tasa).toFixed(2)), detalle })
    .then(({ error }) => { if (error) { ultimoRegistrado = ''; console.warn('Pedido no registrado:', error.message); } });
}

function pintarCarrito() {
  $('#items').innerHTML = carrito.map((i, n) => {
    if (!cargado) return '';
    const p = buscar(i.id);
    if (!disponible(i)) return `<div class="item"><p>${esc(p?.nombre || 'Producto')} (talla ${esc(i.talla)}) ya no está disponible y no se incluirá en el pedido.</p>
      <button class="link" data-del="${n}">Quitar</button></div>`;
    return `<div class="item">
      <div class="row"><strong>${esc(p.nombre)}</strong><span>${dinero(precio(p) * i.cantidad)}</span></div>
      <p>Talla: ${esc(i.talla)}${i.color ? ` · Color: ${esc(i.color)}` : ''}</p>
      ${excede(p) ? `<p class="notice">Solo quedan ${p.stock}. Reduce la cantidad para enviar el pedido.</p>` : ''}
      <div class="row">
        <span class="qty">
          <button data-n="${n}" data-d="-1" aria-label="Restar uno">−</button>
          <b>&nbsp;${i.cantidad}&nbsp;</b>
          <button data-n="${n}" data-d="1" aria-label="Sumar uno">+</button>
        </span>
        <button class="link" data-del="${n}">Eliminar</button>
      </div></div>`;
  }).join('') || (carrito.length
    ? '<p>No pudimos cargar el catálogo todavía. Tus artículos siguen guardados; recarga la página.</p>'
    : '<p>Tu carrito está vacío. <a href="catalogo.html"><u>Ver catálogo</u></a></p>');
  $('#total').textContent = dinero(total());
  $('#enviar').disabled = !cargado || !carrito.some(disponible) || PRODUCTOS.some(excede);
  document.querySelectorAll('[data-count]').forEach(e =>
    e.textContent = carrito.reduce((s, i) => s + i.cantidad, 0));
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(carrito)); } catch {}
  pintarCarrito();
}

// [MÓDULO: TARJETAS Y CATÁLOGO]
const tarjeta = p => `
  <article class="product">
    <img src="${esc(p.foto || relleno(p.nombre))}" data-nombre="${esc(p.nombre)}" alt="${esc(p.nombre)}" width="600" height="750" loading="lazy">
    <h3>${esc(p.nombre)}</h3>
    ${p.oferta ? '<span class="tag">Oferta</span>' : ''}
    ${precio(p) < p.precio ? `<s class="antes">${dinero(p.precio)}</s>` : ''}
    <p class="price">${dinero(precio(p))}</p>
    <small class="muted">${p.colores.length ? `Colores: ${esc(p.colores.join(', '))}<br>` : ''}${p.stock != null ? `Disponibles: ${p.stock}` : 'Disponibilidad por confirmar'}</small>
    <select class="talla" aria-label="Talla de ${esc(p.nombre)}">
      ${p.tallas.length > 1 ? '<option value="">Elige tu talla</option>' : ''}
      ${p.tallas.map(t => `<option>${esc(t)}</option>`).join('')}
    </select>
    ${p.colores.length ? `<select class="color" aria-label="Color de ${esc(p.nombre)}">${p.colores.length > 1 ? '<option value="">Elige el color</option>' : ''}${p.colores.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : ''}
    <button class="btn" data-add="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? 'Agotado' : 'Agregar al carrito'}</button>
  </article>`;

let filtro = 'todas';
const catalogo = $('#catalogo');
function pintarCatalogo() {
  const lista = PRODUCTOS.filter(p =>
    filtro === 'ofertas' ? p.oferta :
    filtro === 'novedades' ? p.nuevo :
    filtro === 'todas' || p.categoria === filtro);
  const orden = $('#orden').value;
  if (orden) lista.sort((a, b) => orden === 'asc' ? precio(a) - precio(b) : precio(b) - precio(a));
  catalogo.innerHTML = lista.map(tarjeta).join('') || '<p>No hay productos en esta categoría.</p>';
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filtro));
}
async function iniciarTienda() {
  aviso('Cargando catálogo…');
  try { await cargar(); } catch (e) { return aviso(mensajeError(e) + ' Recarga la página.'); }
  aviso('');
  const destacados = $('#destacados'), portadas = $('#categorias');
  if (destacados) destacados.innerHTML = PRODUCTOS.filter(p => p.destacado).map(tarjeta).join('');
  if (portadas) portadas.innerHTML = CATEGORIAS.map(c => `
    <a href="catalogo.html?ver=${c.id}"><img src="${esc(c.portada || relleno(c.nombre))}" data-nombre="${esc(c.nombre)}" alt="" loading="lazy"><span>${esc(c.nombre)}</span></a>`).join('');
  if (catalogo) {
    const ver = new URLSearchParams(location.search).get('ver');
    if (CATEGORIAS.some(c => c.id === ver)) filtro = ver;
    $('#filtros').innerHTML = [{ id: 'todas', nombre: 'Todas' }, ...CATEGORIAS]
      .map(c => `<button type="button" data-filter="${c.id}">${esc(c.nombre)}</button>`).join('');
    $('#orden').addEventListener('change', pintarCatalogo);
    pintarCatalogo();
  }
  carrito = leer();
  pintarCarrito();
}

// [MÓDULO: EVENTOS Y WHATSAPP]
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.target === drawer) return drawer.close(); // clic fuera del panel
  if (!b) return;
  if (b.matches('[data-open-cart]')) drawer.showModal();
  if (b.matches('[data-close]')) drawer.close();
  if (b.dataset.filter) { filtro = b.dataset.filter; pintarCatalogo(); }
  if (b.dataset.add) {
    const id = Number(b.dataset.add), tarjetaEl = b.closest('.product');
    const talla = $('.talla', tarjetaEl), color = $('.color', tarjetaEl);
    for (const s of [talla, color]) {
      if (s && !s.value) {
        s.setCustomValidity('Elige una opción');
        s.reportValidity();
        s.onchange = () => s.setCustomValidity('');
        return;
      }
    }
    if (hayCupo(buscar(id))) {
      const item = carrito.find(i => i.id === id && i.talla === talla.value && (i.color || '') === (color?.value || ''));
      item ? item.cantidad++ : carrito.push({ id, talla: talla.value, color: color?.value || '', cantidad: 1 });
      guardar();
    } else alert(`Ya tienes en el carrito todas las unidades disponibles (${buscar(id).stock}).`);
    drawer.showModal();
  }
  if (b.dataset.d) {
    const n = Number(b.dataset.n);
    if (Number(b.dataset.d) > 0 && !hayCupo(buscar(carrito[n].id))) return alert('No hay más unidades disponibles.');
    carrito[n].cantidad += Number(b.dataset.d);
    if (carrito[n].cantidad < 1) carrito.splice(n, 1);
    guardar();
  }
  if (b.dataset.del) { carrito.splice(Number(b.dataset.del), 1); guardar(); }
  if (b.id === 'enviar' && cargado && carrito.some(disponible) && !PRODUCTOS.some(excede)) {
    if (!validarPedido()) return;
    const c = cliente();
    const lineas = carrito.filter(disponible).map(i => {
      const p = buscar(i.id);
      return `• ${i.cantidad} x ${p.nombre} (talla ${i.talla}${i.color ? `, color ${i.color}` : ''}): ${dinero(precio(p) * i.cantidad)}`;
    });
    const entrega = {
      'Retiro en tienda': ['Retiro solo tras confirmación. Pedidos en efectivo se cancelan si no se retiran en 2 días.'],
      'Motoboy': [`Momento del pago: ${c.momento}`, `Dirección/zona: ${c.direccion}`, `Referencia: ${c.referencia}`],
      'Agencia de envío': [`Agencia: ${c.agencia}`, `Ciudad/estado: ${c.ciudad}`, `Sucursal/dirección: ${c.sucursal}`, `Recibe: ${c.receptor}`, `Cédula de quien recibe: ${c.cedulaReceptor?.toUpperCase()}`]
    }[c.entrega];
    const mensaje = ['Hola, Representaciones R&G C.A. (RIF J-401705243). Quiero hacer este pedido:', '',
      '*CLIENTE*', `Nombre: ${c.nombre}`, `Cédula: ${c.cedula.toUpperCase()}`, `Teléfono: ${c.telefono}`, '',
      '*PRODUCTOS*', ...lineas, `Total estimado: ${dinero(total())}`, '',
      `*ENTREGA: ${c.entrega}*`, ...entrega, '',
      `*PAGO: ${c.pago}${c.moneda ? ` en ${c.moneda}` : ''}*`, ...PAGOS[c.pago],
      ...(c.cambio ? [`Necesita cambio/vuelto: ${c.cambio}`] : []),
      ...(c.monto ? [`Paga con: ${c.moneda} ${Number(c.monto).toFixed(2)}`] : []), '',
      'Espero la confirmación de disponibilidad antes de pagar.'].join('\n');
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
    registrarPedido(mensaje, { cliente: c, productos: carrito.filter(disponible).map(i => ({
      nombre: buscar(i.id).nombre, talla: i.talla, color: i.color || '', cantidad: i.cantidad, precio: precio(buscar(i.id)) })) });
    $('#wa-manual').href = url;
    $('#wa-manual').hidden = false;
    window.open(url, '_blank', 'noopener');
  }
});

document.querySelectorAll('[data-wa]').forEach(a => {
  a.href = `https://wa.me/${WHATSAPP}`;
  a.target = '_blank';
  a.rel = 'noopener';
});
// Sincroniza el carrito entre pestañas y al volver atrás
addEventListener('storage', () => { carrito = leer(); pintarCarrito(); });
addEventListener('pageshow', () => { carrito = leer(); pintarCarrito(); });
pintarCarrito();

// [MÓDULO: CARRITO CON TECLADO DEL CELULAR]
const vv = window.visualViewport;
vv?.addEventListener('resize', ajustar);
vv?.addEventListener('scroll', ajustar);
function ajustar() {
  if (vv.scale > 1.05) return; // no interferir con el zoom
  drawer.style.height = drawer.style.maxHeight = `${vv.height}px`;
  drawer.style.top = `${vv.offsetTop}px`;
}

// [MÓDULO: PANEL DEL DUEÑO (admin.html)]
if ($('#admin')) iniciarAdmin(); else iniciarTienda();
function iniciarAdmin() {
  const f = $('#producto'), c = f.elements, fc = $('#categoria'), k = fc.elements;
  let ocupado = false;
  const mostrar = dentro => { $('#acceso').hidden = dentro; $('#panel').hidden = !dentro; };
  const sesion = s => $('#correo').textContent = s?.user?.email || '';
  function pintar() {
    $('#tasa').value = tasa;
    const elegida = c.categoria.value;
    c.categoria.innerHTML = CATEGORIAS.filter(x => !VIRTUALES.includes(x.id)).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('');
    if (CATEGORIAS.some(x => x.id === elegida)) c.categoria.value = elegida;
    $('#lista-cat').innerHTML = CATEGORIAS.map(x => {
      const esBase = VIRTUALES.includes(x.id);
      const total = PRODUCTOS.filter(p => x.id === 'ofertas' ? p.oferta : x.id === 'novedades' ? p.nuevo : p.categoria === x.id).length;
      return `<li class="item"><div><strong>${esc(x.nombre)}</strong> <span class="badge ${esBase ? '' : 'propia'}">${esBase ? 'Automática' : 'Editable'}</span><br>
        <small class="muted">${x.id} · ${total} producto(s)</small></div>
        <div class="acciones"><button type="button" class="btn ghost" data-cat="${x.id}">Editar</button>
        ${esBase ? '' : `<button type="button" class="btn ghost peligro" data-quitar="${x.id}">Eliminar</button>`}</div></li>`;
    }).join('');
    $('#lista').innerHTML = PRODUCTOS.map(p => `
      <li class="item producto"><img class="item-foto" src="${esc(p.foto || relleno(p.nombre))}" data-nombre="${esc(p.nombre)}" alt="">
        <div><strong>${esc(p.nombre)}</strong><br>
        <span class="badge">${esc(CATEGORIAS.find(x => x.id === p.categoria)?.nombre || p.categoria)}</span>${p.oferta ? ' <span class="badge propia">Oferta</span>' : ''}<br>
        <small>${dinero(precio(p))} · Stock: ${p.stock ?? 'sin control'}</small></div>
        <div class="acciones"><button type="button" class="btn ghost" data-editar="${p.id}">Editar</button>
        <button type="button" class="btn ghost peligro" data-borrar="${p.id}">Eliminar</button></div></li>`).join('') || '<li class="muted">Aún no hay productos.</li>';
    vista();
  }
  function vista() {
    const usd = Number((c.oferta.checked && c.precioOferta.value) || c.precio.value) || 1;
    $('#vista').textContent = `Vista previa: ${dinero(usd, Number($('#tasa').value) || tasa)}`;
    $('#previa').hidden = !c.foto.value;
    if (c.foto.value && FOTO_OK.test(c.foto.value)) $('#previa').src = c.foto.value;
  }
  const limpiar = () => { f.reset(); c.id.value = ''; $('#titulo-form').textContent = 'Nuevo producto'; vista(); };
  const limpiarCat = () => { fc.reset(); k.actual.value = ''; k.slug.readOnly = false; $('#titulo-cat').textContent = 'Nueva categoría'; };
  // Comprueba la sesión, ejecuta el cambio y vuelve a leer la base de datos
  async function ejecutar(tarea, listo) {
    if (ocupado) return void aviso('Espera: hay una operación en curso.');
    ocupado = true; aviso('Procesando…');
    try {
      const { data: { session } } = await db.auth.getSession();
      if (!session) { mostrar(false); aviso('Tu sesión expiró. Inicia sesión de nuevo.'); return false; }
      await tarea();
      try { await cargar(); pintar(); aviso(listo); }
      catch (e) { aviso(`${listo} Pero no se pudo actualizar la lista (${e.message}). Recarga la página.`); }
      return true;
    } catch (e) { aviso(mensajeError(e)); return false; }
    finally { ocupado = false; }
  }
  // Si las reglas RLS bloquean un cambio, Supabase puede devolver cero filas sin error
  async function cambiar(consulta) {
    if (!(await pedir(consulta.select())).length) throw new Error('no se modificó ningún registro. Revisa tus permisos.');
  }
  const guardarTasa = t => cambiar(db.from('config').upsert({ id: 1, tasa_usd_bs: t, updated_at: new Date().toISOString() }));
  async function entrar() {
    mostrar(true); aviso('Cargando…');
    cargarPedidos();
    try { await cargar(); pintar(); aviso(''); } catch (e) { aviso(mensajeError(e)); }
  }

  if (!db) return aviso('No cargó Supabase. Revisa tu conexión y recarga.');
  db.auth.getSession().then(({ data, error }) => { if (error) aviso(mensajeError(error)); else if (data.session) { sesion(data.session); entrar(); } });
  db.auth.onAuthStateChange(evento => { if (evento === 'SIGNED_OUT') { mostrar(false); aviso('Sesión cerrada.'); } });
  $('#acceso').addEventListener('submit', async e => {
    e.preventDefault();
    aviso('Verificando…');
    const { data, error } = await db.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    if (error) return aviso(/invalid/i.test(error.message) ? 'Correo o contraseña incorrectos.' : mensajeError(error));
    $('#password').value = '';
    sesion(data.session);
    entrar();
  });
  $('#salir').addEventListener('click', async () => {
    const { error } = await db.auth.signOut();
    if (error) aviso(mensajeError(error));
  });
  document.addEventListener('invalid', e => aviso(`Falta o no es válido: ${e.target.labels?.[0]?.firstChild.textContent.trim() || 'un campo'}.`), true);
  $('#panel').addEventListener('input', vista);
  $('#cambiar-tasa').addEventListener('submit', e => {
    e.preventDefault();
    ejecutar(() => guardarTasa(Number($('#tasa').value)), 'Tasa guardada.');
  });

  f.addEventListener('submit', async e => {
    e.preventDefault();
    const p = P(Number(c.id.value) || Date.now(), c.nombre.value.trim(), Number(c.precio.value), c.categoria.value,
      c.tallas.value.split(',').map(t => t.trim()).filter(Boolean),
      { oferta: c.oferta.checked, precioOferta: Number(c.precioOferta.value), destacado: c.destacado.checked, nuevo: c.nuevo.checked, foto: c.foto.value.trim(),
        colores: c.colores.value.split(',').map(t => t.trim()).filter(Boolean), stock: c.stock.value === '' ? null : Number(c.stock.value) });
    if (!(await cargaImagen(p.foto))) return aviso('La foto no carga: revisa la dirección o súbela de nuevo.');
    if (!valido([p])) return aviso('Revisa nombre, precio, tallas, foto y que la oferta sea menor que el precio.');
    if (await ejecutar(async () => {
      await guardarProductos([p]);
    }, 'Producto guardado.')) {
      limpiar();
      if (sinColumnas) aviso('Producto guardado SIN colores ni stock: ejecuta el SQL en Supabase y vuelve a guardarlo.');
    }
  });
  $('#cancelar').addEventListener('click', limpiar);
  $('#lista').addEventListener('click', async e => {
    const { editar, borrar } = e.target.dataset;
    const p = PRODUCTOS.find(x => x.id === Number(editar || borrar));
    if (!p) return;
    if (borrar) {
      if (confirm(`¿Eliminar «${p.nombre}»?`) && await ejecutar(() => cambiar(db.from('productos').delete().eq('id', p.id)), 'Producto eliminado.')) limpiar();
      return;
    }
    ['id', 'nombre', 'precio', 'categoria', 'foto'].forEach(n => c[n].value = p[n]);
    c.tallas.value = p.tallas.join(', ');
    c.colores.value = p.colores.join(', ');
    c.stock.value = p.stock ?? '';
    c.precioOferta.value = p.precioOferta || '';
    ['oferta', 'destacado', 'nuevo'].forEach(n => c[n].checked = p[n]);
    $('#titulo-form').textContent = 'Editar producto';
    if (p.fotoInvalida) aviso('La foto guardada no es válida. Sube una nueva antes de guardar o quedará sin foto.');
    vista(); f.scrollIntoView();
  });

  // [MÓDULO: CATEGORÍAS]
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  fc.addEventListener('submit', async e => {
    e.preventDefault();
    const id = k.actual.value || slug(k.slug.value || k.nombre.value);
    const nueva = { id, nombre: k.nombre.value.trim(), portada: k.portada.value.trim() };
    const editando = !!k.actual.value;
    if (fotoOk(nueva.portada) && !(await cargaImagen(nueva.portada))) return aviso('La portada no carga: revisa la dirección o déjala vacía.');
    if (!nueva.nombre) return aviso('Escribe el nombre visible de la categoría.');
    if (!SLUG_OK.test(id) || id === 'todas') return aviso('Identificador no válido: usa letras, números o guiones (y no «todas»).');
    if (!fotoOk(nueva.portada)) return aviso('Portada no válida: déjala vacía o usa https://… o assets/img/…');
    if (!editando && CATEGORIAS.some(x => x.id === id)) return aviso(`Ya existe una categoría con el identificador «${id}».`);
    // insert para las nuevas (avisa si está duplicada); upsert al editar (una base puede no estar aún en la tabla)
    const tabla = db.from('categorias');
    if (await ejecutar(() => cambiar(editando ? tabla.upsert(nueva) : tabla.insert(nueva)), `Categoría «${nueva.nombre}» guardada.`)) {
      limpiarCat();
      if (!VIRTUALES.includes(id)) c.categoria.value = id;
    }
  });
  $('#cancelar-cat').addEventListener('click', limpiarCat);
  $('#lista-cat').addEventListener('click', async e => {
    const { cat, quitar } = e.target.dataset;
    const x = CATEGORIAS.find(y => y.id === (cat || quitar));
    if (!x) return;
    if (quitar) {
      if (VIRTUALES.includes(x.id)) return aviso('Novedades y Ofertas son automáticas y no se eliminan.');
      if (!confirm(`¿Eliminar la categoría «${x.nombre}»?`)) return;
      const borrada = await ejecutar(async () => {
        // Consulta en vivo: nunca borrar una categoría con productos
        const usados = await pedir(db.from('productos').select('nombre').eq('categoria', x.id));
        if (usados.length) throw new Error(`«${x.nombre}» tiene ${usados.length} producto(s): ${usados.slice(0, 3).map(p => p.nombre).join(', ')}. Cámbialos de categoría o elimínalos primero.`);
        await cambiar(db.from('categorias').delete().eq('id', x.id));
      }, `Categoría «${x.nombre}» eliminada.`);
      if (borrada && k.actual.value === x.id) limpiarCat();
      return;
    }
    k.actual.value = k.slug.value = x.id;
    k.nombre.value = x.nombre; k.portada.value = x.portada; k.slug.readOnly = true;
    $('#titulo-cat').textContent = 'Editar categoría';
    fc.scrollIntoView();
  });

  // [MÓDULO: FOTOS EN SUPABASE STORAGE] máx. 900 px de ancho, JPEG
  $('#archivo').addEventListener('change', async e => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    let url = '';
    const ok = await ejecutar(async () => {
      const img = await createImageBitmap(archivo);
      const escala = Math.min(1, 900 / img.width), lienzo = document.createElement('canvas');
      lienzo.width = img.width * escala; lienzo.height = img.height * escala;
      const ctx = lienzo.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      const blob = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', 0.8));
      const ruta = `${Date.now()}.jpg`;
      await pedir(db.storage.from('productos').upload(ruta, blob, { contentType: 'image/jpeg' }));
      url = db.storage.from('productos').getPublicUrl(ruta).data.publicUrl;
    }, 'Foto subida. Pulsa «Guardar producto» para asignarla.');
    if (ok) { c.foto.value = url; vista(); }
    e.target.value = '';
  });

  // [MÓDULO: GUARDAR PRODUCTOS] si faltan las columnas colores/stock, guarda sin ellas y avisa
  let sinColumnas = false;
  async function guardarProductos(prods, opciones) {
    const filas = prods.map(aFila);
    const enviar = f => db.from('productos').upsert(f, opciones).select();
    let r = await enviar(filas);
    sinColumnas = !!r.error && ['PGRST204', '42703'].includes(r.error.code);
    if (sinColumnas) r = await enviar(filas.map(({ colores, stock, ...resto }) => resto));
    if (r.error) throw r.error;
    if (!opciones?.ignoreDuplicates && !r.data.length) throw new Error('no se modificó ningún registro. Revisa tus permisos.');
  }

  // [MÓDULO: PEDIDOS DEL DÍA]
  const ESTADOS = ['Pendiente', 'Confirmado', 'Entregado', 'Cancelado'];
  let pedidos = [], ver = 'Hoy';
  const num = n => (Number(n) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esHoy = p => new Date(p.creado_en).toDateString() === new Date().toDateString();
  const avisoPedidos = t => $('#estado-pedidos').textContent = t;
  function tarjetaPedido(p) {
    // Todo lo escrito por clientes se escapa antes de mostrarlo
    const d = p.detalle || {}, c = d.cliente || {};
    const dato = (t, v) => v ? `<br>${t}: ${esc(v)}` : '';
    const tel = String(c.telefono || '').replace(/\D/g, '').replace(/^0/, '58');
    const items = (Array.isArray(d.productos) ? d.productos : []).map(i =>
      `<li>${esc(i?.cantidad)} × ${esc(i?.nombre)} (talla ${esc(i?.talla)}${i?.color ? `, ${esc(i.color)}` : ''})</li>`).join('');
    return `<li class="item pedido">
      <p><strong>${esc(c.nombre || 'Sin nombre')}</strong> <span class="badge propia">${esc(p.estado)}</span><br>
        <small class="muted">${new Date(p.creado_en).toLocaleString('es-VE')}</small>${dato('Cédula', c.cedula)}${dato('Teléfono', c.telefono)}</p>
      <ul>${items}</ul>
      <p><strong>$${num(p.total_usd)} · Bs. ${num(p.total_bs)}</strong>
        ${dato('Entrega', c.entrega)}${dato('Momento del pago', c.momento)}${dato('Dirección', c.direccion)}${dato('Referencia', c.referencia)}
        ${dato('Agencia', c.agencia)}${dato('Ciudad', c.ciudad)}${dato('Sucursal', c.sucursal)}${dato('Recibe', c.receptor)}${dato('Cédula de quien recibe', c.cedulaReceptor)}
        ${dato('Pago', c.pago)}${dato('Moneda', c.moneda)}${dato('Necesita vuelto', c.cambio)}${dato('Paga con', c.monto)}</p>
      <div class="acciones">
        ${tel ? `<a class="btn ghost" href="https://wa.me/${tel}" target="_blank" rel="noopener">Chat de WhatsApp</a>` : ''}
        <label>Estado <select data-pedido="${Number(p.id)}">${ESTADOS.map(e => `<option ${e === p.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
      </div></li>`;
  }
  function pintarPedidos() {
    const hoy = pedidos.filter(esHoy), validos = hoy.filter(p => p.estado !== 'Cancelado');
    const suma = k => validos.reduce((s, p) => s + Number(p[k]), 0);
    $('#resumen').textContent = `Hoy: ${hoy.length} pedido(s) · $${num(suma('total_usd'))} · Bs. ${num(suma('total_bs'))} (sin cancelados)`;
    const lista = pedidos.filter(p => ver === 'Todos' || (ver === 'Hoy' ? esHoy(p) : p.estado === ver));
    $('#lista-pedidos').innerHTML = lista.map(tarjetaPedido).join('') || '<li class="muted">No hay pedidos en este filtro.</li>';
    document.querySelectorAll('[data-ver]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === ver));
  }
  async function cargarPedidos() {
    avisoPedidos('Cargando pedidos…');
    try {
      pedidos = await pedir(db.from('pedidos').select('*').order('creado_en', { ascending: false }).limit(300));
      pintarPedidos(); avisoPedidos('');
    } catch (e) {
      avisoPedidos(['42P01', 'PGRST205'].includes(e.code)
        ? 'La tabla «pedidos» aún no existe. Ejecuta el SQL en Supabase. Los pedidos siguen llegando por WhatsApp.'
        : mensajeError(e));
    }
  }
  $('#actualizar-pedidos').addEventListener('click', cargarPedidos);
  $('#filtros-pedidos').addEventListener('click', e => { if (e.target.dataset.ver) { ver = e.target.dataset.ver; pintarPedidos(); } });
  $('#lista-pedidos').addEventListener('change', async e => {
    const id = Number(e.target.dataset.pedido), estado = e.target.value;
    if (!id) return;
    try {
      await cambiar(db.from('pedidos').update({ estado }).eq('id', id));
      pedidos.find(p => p.id === id).estado = estado;
      pintarPedidos(); avisoPedidos('Estado actualizado.');
    } catch (err) { pintarPedidos(); avisoPedidos(mensajeError(err)); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#panel').hidden) cargarPedidos(); });
  db.auth.onAuthStateChange(evento => { if (evento === 'SIGNED_OUT') { pedidos = []; $('#lista-pedidos').innerHTML = ''; $('#resumen').textContent = ''; } });

  // [MÓDULO: RESPALDO]
  async function subir(cats, prods, opciones) {
    if (cats.length) await pedir(db.from('categorias').upsert(cats, opciones));
    if (prods.length) await guardarProductos(prods, opciones);
  }
  $('#exportar').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ tasa, categorias: CATEGORIAS, productos: PRODUCTOS }, null, 2)], { type: 'application/json' }));
    a.download = 'catalogo-rg.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#importar').addEventListener('change', async e => {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      const cats = d.categorias ?? CATEGORIAS;
      let sinFoto = 0;
      d.productos?.forEach(p => { if (!fotoOk(p.foto || '')) { p.foto = ''; sinFoto++; } });
      cats.forEach?.(x => { if (!fotoOk(x.portada || '')) { x.portada = ''; sinFoto++; } });
      if (!(d.tasa > 0) || !validasCat(cats) || !valido(d.productos, cats)) throw 0;
      if (confirm('Se añadirán o actualizarán productos, categorías y la tasa en la tienda publicada. ¿Continuar?'))
        await ejecutar(async () => { await subir(cats, d.productos); await guardarTasa(d.tasa); }, `Catálogo importado. Fotos no válidas omitidas: ${sinFoto}.`);
    } catch { aviso('El archivo no es un catálogo válido. No se cambió nada.'); }
    e.target.value = '';
  });
  $('#restablecer').addEventListener('click', () => {
    if (confirm('¿Cargar los productos y categorías iniciales que falten? Reaparecerán los que hayas eliminado.'))
      ejecutar(() => subir(CATEGORIAS_INICIALES, CATALOGO_INICIAL, { ignoreDuplicates: true }), 'Catálogo inicial cargado.');
  });
}
