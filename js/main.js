// [MÓDULO: CONFIGURACIÓN EDITABLE]
const WHATSAPP = '584120000000';  // código de país + número, sin "+"
const TASA_INICIAL = 948.9664;    // Bs. por 1 USD (BCV, fecha valor 23/12/2026)
const PIN_ADMIN = '2468';         // Cámbialo. Es local/frontend, NO es seguridad de servidor.
const PRODUCTOS_PUBLICADOS = null; // Reemplaza TASA_INICIAL y esta línea con el bloque de admin.html
const CATEGORIAS_PUBLICADAS = null; // también se reemplaza con el bloque de admin.html
const CLAVE = 'rg_carrito';

// [MÓDULO: CATEGORÍAS BASE] (novedades y ofertas se llenan con las casillas de cada producto)
const CATEGORIAS_INICIALES = ['Damas', 'Caballeros', 'Accesorios', 'Novedades', 'Ofertas']
  .map(nombre => ({ id: nombre.toLowerCase(), nombre, portada: '' }));
const VIRTUALES = ['novedades', 'ofertas'];

// [MÓDULO: CATÁLOGO INICIAL]
const ROPA = ['S', 'M', 'L', 'XL'], PANTALON = ['28', '30', '32', '34', '36'];
const P = (id, nombre, precio, categoria, tallas, extra = {}) =>
  ({ id, nombre, precio, categoria, tallas, oferta: false, precioOferta: 0, destacado: false, nuevo: false, foto: '', ...extra });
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

// [MÓDULO: ALMACENAMIENTO, TASA Y VALIDACIÓN]
const guardado = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const huella = JSON.stringify([TASA_INICIAL, PRODUCTOS_PUBLICADOS, ...(CATEGORIAS_PUBLICADAS ? [CATEGORIAS_PUBLICADAS] : [])]);
if (guardado('rg_version') !== huella) {
  try { localStorage.removeItem('tasa_usd_bs'); localStorage.removeItem('rg_productos'); localStorage.removeItem('rg_categorias'); } catch {}
  escribir('rg_version', huella);
}
const FOTO_OK = /^(assets\/img\/[^"'<>\\]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)?$/;
const validasCat = l => Array.isArray(l) && new Set(l.map(c => c?.id)).size === l.length &&
  CATEGORIAS_INICIALES.every(b => l.some(c => c?.id === b.id)) && l.every(c =>
  c && /^[a-z0-9-]+$/.test(c.id) && c.id !== 'todas' && typeof c.nombre === 'string' && c.nombre.trim() &&
  typeof c.portada === 'string' && FOTO_OK.test(c.portada));
const baseCat = CATEGORIAS_PUBLICADAS ?? CATEGORIAS_INICIALES;
const localCat = guardado('rg_categorias', baseCat);
let CATEGORIAS = validasCat(localCat) ? localCat : baseCat;
const valido = (l, cats = CATEGORIAS) => Array.isArray(l) && new Set(l.map(p => p?.id)).size === l.length && l.every(p =>
  p && Number.isSafeInteger(p.id) && typeof p.nombre === 'string' && p.nombre.trim() &&
  p.precio > 0 && typeof p.precio === 'number' && !VIRTUALES.includes(p.categoria) && cats.some(c => c.id === p.categoria) &&
  Array.isArray(p.tallas) && p.tallas.length && p.tallas.every(t => typeof t === 'string') &&
  typeof p.foto === 'string' && FOTO_OK.test(p.foto) &&
  (!p.precioOferta || (typeof p.precioOferta === 'number' && p.precioOferta > 0 && p.precioOferta < p.precio)));
const base = PRODUCTOS_PUBLICADOS ?? CATALOGO_INICIAL;
const local = guardado('rg_productos', base);
let PRODUCTOS = valido(local) ? local : base;
let tasa = Number(guardado('tasa_usd_bs', TASA_INICIAL)) || TASA_INICIAL;
const precio = p => p.oferta && p.precioOferta > 0 ? p.precioOferta : p.precio;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const relleno = n => `https://placehold.co/600x750/E9E0D4/292622?text=${encodeURIComponent(n)}`;
// Si una foto no existe, muestra una imagen de prueba
document.addEventListener('error', e => {
  const i = e.target;
  if (i.dataset?.nombre && !i.dataset.fallo) { i.dataset.fallo = 1; i.src = relleno(i.dataset.nombre); }
}, true);

const $ = (s, c = document) => c.querySelector(s);
const dinero = (n, t = tasa) => `$${n.toFixed(2)} · Bs. ${(n * t).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const buscar = id => PRODUCTOS.find(p => p.id === id);

// [MÓDULO: CARRITO]
function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE)) || [];
    return datos.filter(i => buscar(i.id)?.tallas.includes(i.talla) && i.cantidad > 0);
  } catch { return []; }
}
let carrito = leer();
const total = () => carrito.reduce((s, i) => s + precio(buscar(i.id)) * i.cantidad, 0);

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="drawer" aria-labelledby="titulo-carrito">
    <div class="row"><h2 id="titulo-carrito">Tu carrito</h2><button class="link" data-close>Cerrar</button></div>
    <div id="items"></div>
    <p class="row"><strong>Total</strong><span class="price" id="total"></span></p>
    <label>Método de pago preferido
      <select id="pago">
        <option>Pago al retirar en tienda</option>
        <option>Pago Móvil</option>
        <option>Cashea</option>
      </select>
    </label>
    <p class="muted">Los datos de Pago Móvil o las condiciones de Cashea se coordinan por WhatsApp después de confirmar stock.</p>
    <form id="cliente">
      <label>Nombre completo <input name="nombre" required autocomplete="name" pattern=".*\\S+\\s+\\S+.*" title="Nombre y apellido"></label>
      <label>Cédula <input name="cedula" required placeholder="V-12345678" pattern="\\s*[VEve]-?[0-9]{6,9}\\s*" title="Ejemplo: V-12345678 o E-12345678"></label>
      <label>Teléfono <input name="telefono" type="tel" required placeholder="04121234567" autocomplete="tel-national" pattern="04[0-9]{2}-?[0-9]{7}" title="Ejemplo: 04121234567"></label>
      <small class="muted">Estos datos se guardan en este dispositivo y se envían en tu pedido.</small>
    </form>
    <p class="notice">Tu pedido estará sujeto a confirmación de disponibilidad. No se realizará ningún cobro automático.</p>
    <button class="btn" id="enviar">Enviar pedido por WhatsApp</button>
  </dialog>`);
const drawer = $('.drawer');

// [MÓDULO: DATOS DEL CLIENTE]
const form = $('#cliente');
Object.entries(guardado('rg_cliente', {})).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
const cliente = () => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
form.addEventListener('input', () => escribir('rg_cliente', cliente()));
form.addEventListener('submit', e => e.preventDefault());

function pintarCarrito() {
  $('#items').innerHTML = carrito.map((i, n) => {
    const p = buscar(i.id);
    return `<div class="item">
      <div class="row"><strong>${esc(p.nombre)}</strong><span>${dinero(precio(p) * i.cantidad)}</span></div>
      <p>Talla: ${esc(i.talla)}</p>
      <div class="row">
        <span class="qty">
          <button data-n="${n}" data-d="-1" aria-label="Restar uno">−</button>
          <b>&nbsp;${i.cantidad}&nbsp;</b>
          <button data-n="${n}" data-d="1" aria-label="Sumar uno">+</button>
        </span>
        <button class="link" data-del="${n}">Eliminar</button>
      </div></div>`;
  }).join('') || '<p>Tu carrito está vacío. <a href="catalogo.html"><u>Ver catálogo</u></a></p>';
  $('#total').textContent = dinero(total());
  $('#enviar').disabled = !carrito.length;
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
    <select aria-label="Talla de ${esc(p.nombre)}">
      ${p.tallas.length > 1 ? '<option value="">Elige tu talla</option>' : ''}
      ${p.tallas.map(t => `<option>${esc(t)}</option>`).join('')}
    </select>
    <button class="btn" data-add="${p.id}">Agregar al carrito</button>
  </article>`;

const destacados = $('#destacados');
if (destacados) destacados.innerHTML = PRODUCTOS.filter(p => p.destacado).map(tarjeta).join('');

const catalogo = $('#catalogo');
let filtro = new URLSearchParams(location.search).get('ver');
if (!CATEGORIAS.some(c => c.id === filtro)) filtro = 'todas';
// Portadas en Inicio y botones de filtro
const portadas = $('#categorias');
if (portadas) portadas.innerHTML = CATEGORIAS.map(c => `
  <a href="catalogo.html?ver=${c.id}"><img src="${esc(c.portada || relleno(c.nombre))}" data-nombre="${esc(c.nombre)}" alt="" loading="lazy"><span>${esc(c.nombre)}</span></a>`).join('');
const filtros = $('#filtros');
if (filtros) filtros.innerHTML = [{ id: 'todas', nombre: 'Todas' }, ...CATEGORIAS]
  .map(c => `<button type="button" data-filter="${c.id}">${esc(c.nombre)}</button>`).join('');
function pintarCatalogo() {
  const lista = PRODUCTOS.filter(p =>
    filtro === 'ofertas' ? p.oferta :
    filtro === 'novedades' ? p.nuevo :
    filtro === 'todas' || p.categoria === filtro);
  const orden = $('#orden').value;
  if (orden) lista.sort((a, b) => orden === 'asc' ? precio(a) - precio(b) : precio(b) - precio(a));
  catalogo.innerHTML = lista.map(tarjeta).join('') || '<p>No hay productos aquí. Pulsa «Todas».</p>';
  document.querySelectorAll('[data-filter]').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.filter === filtro));
}
if (catalogo) {
  $('#orden').addEventListener('change', pintarCatalogo);
  pintarCatalogo();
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
    const id = Number(b.dataset.add);
    const select = $('select', b.closest('.product'));
    if (!select.value) {
      select.setCustomValidity('Elige una talla');
      select.reportValidity();
      select.onchange = () => select.setCustomValidity('');
      return;
    }
    const item = carrito.find(i => i.id === id && i.talla === select.value);
    item ? item.cantidad++ : carrito.push({ id, talla: select.value, cantidad: 1 });
    guardar();
    drawer.showModal();
  }
  if (b.dataset.d) {
    const n = Number(b.dataset.n);
    carrito[n].cantidad += Number(b.dataset.d);
    if (carrito[n].cantidad < 1) carrito.splice(n, 1);
    guardar();
  }
  if (b.dataset.del) { carrito.splice(Number(b.dataset.del), 1); guardar(); }
  if (b.id === 'enviar' && carrito.length) {
    if (!form.reportValidity()) return;
    const c = cliente();
    const lineas = carrito.map(i => {
      const p = buscar(i.id);
      return `• ${i.cantidad} x ${p.nombre} (talla ${i.talla}): ${dinero(precio(p) * i.cantidad)}`;
    });
    const mensaje = ['Hola, R&G. Quiero hacer este pedido para retirar en tienda:', '',
      `Nombre: ${c.nombre}`, `Cédula: ${c.cedula.toUpperCase()}`, `Teléfono: ${c.telefono}`, '', ...lineas, '',
      `Total estimado: ${dinero(total())}`, `Pago preferido: ${$('#pago').value}`, '',
      'Entiendo que no hay cobro automático.',
      'Quedo atento(a) a la confirmación de disponibilidad.'].join('\n');
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener');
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
addEventListener('storage', e => { if (['tasa_usd_bs', 'rg_productos', 'rg_categorias'].includes(e.key)) location.reload(); });
if ($('#admin')) iniciarAdmin();
function iniciarAdmin() {
  const f = $('#producto'), c = f.elements;
  const aviso = t => $('#estado').textContent = t;
  const guardar = (lista, t = tasa, cats = CATEGORIAS) => {
    if (!validasCat(cats) || !valido(lista, cats)) { aviso('Datos no válidos: revisa precios (la oferta debe ser menor), tallas y foto.'); return false; }
    if (!escribir('rg_categorias', cats) || !escribir('rg_productos', lista) || !escribir('tasa_usd_bs', t)) {
      escribir('rg_categorias', CATEGORIAS);
      escribir('rg_productos', PRODUCTOS);
      aviso('No se pudo guardar: el almacenamiento está lleno o bloqueado. Usa rutas assets/img/.');
      return false;
    }
    PRODUCTOS = lista; tasa = t; CATEGORIAS = cats; pintar();
    aviso('Guardado en este navegador. Falta publicar para que lo vean los clientes.');
    return true;
  };
  function pintar() {
    $('#tasa').value = tasa;
    $('#lista').innerHTML = PRODUCTOS.map(p => `
      <li class="item"><strong>${esc(p.nombre)}</strong><br><small>${dinero(precio(p))}</small>
        <div class="acciones"><button type="button" class="btn ghost" data-editar="${p.id}">Editar</button>
        <button type="button" class="btn ghost" data-borrar="${p.id}">Eliminar</button></div></li>`).join('');
    const elegida = c.categoria.value;
    c.categoria.innerHTML = CATEGORIAS.filter(x => !VIRTUALES.includes(x.id)).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('');
    if (CATEGORIAS.some(x => x.id === elegida)) c.categoria.value = elegida;
    $('#lista-cat').innerHTML = CATEGORIAS.map(x => `
      <li class="item"><strong>${esc(x.nombre)}</strong> <small>?ver=${x.id}</small>
        <div class="acciones"><button type="button" class="btn ghost" data-cat="${x.id}">Editar</button>
        ${CATEGORIAS_INICIALES.some(b => b.id === x.id) ? '<small>Categoría base</small>' : `<button type="button" class="btn ghost" data-quitar="${x.id}">Eliminar</button>`}</div></li>`).join('');
    $('#codigo').value = `const CATEGORIAS_PUBLICADAS = ${JSON.stringify(CATEGORIAS)};\nconst TASA_INICIAL = ${tasa};\nconst PRODUCTOS_PUBLICADOS = ${JSON.stringify(PRODUCTOS)};`;
    vista();
  }
  function vista() {
    const t = Number($('#tasa').value) || tasa;
    const usd = Number((c.oferta.checked && c.precioOferta.value) || c.precio.value) || 1;
    $('#vista').textContent = `Vista previa: ${dinero(usd, t)}`;
    const img = $('#previa');
    img.hidden = !c.foto.value;
    if (c.foto.value && FOTO_OK.test(c.foto.value)) img.src = c.foto.value;
  }
  const limpiar = () => { f.reset(); c.id.value = ''; $('#titulo-form').textContent = 'Nuevo producto'; vista(); };

  // Categorías: el identificador (slug) no cambia al renombrar, así no se rompen los enlaces
  const fc = $('#categoria'), k = fc.elements;
  const limpiarCat = () => { fc.reset(); k.actual.value = ''; k.slug.readOnly = false; $('#titulo-cat').textContent = 'Nueva categoría'; };
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  fc.addEventListener('submit', e => {
    e.preventDefault();
    const id = k.actual.value || slug(k.slug.value || k.nombre.value);
    const nueva = { id, nombre: k.nombre.value.trim(), portada: k.portada.value.trim() };
    if (!k.actual.value && (!id || id === 'todas' || CATEGORIAS.some(x => x.id === id))) return aviso('Ese identificador ya existe o no es válido.');
    const lista = k.actual.value ? CATEGORIAS.map(x => x.id === id ? nueva : x) : [...CATEGORIAS, nueva];
    if (guardar(PRODUCTOS, tasa, lista)) limpiarCat();
  });
  $('#cancelar-cat').addEventListener('click', limpiarCat);
  $('#lista-cat').addEventListener('click', e => {
    const { cat, quitar } = e.target.dataset;
    const x = CATEGORIAS.find(y => y.id === (cat || quitar));
    if (!x) return;
    if (quitar) {
      const usados = PRODUCTOS.filter(p => p.categoria === x.id).length;
      if (usados) return aviso(`«${x.nombre}» tiene ${usados} producto(s). Cámbialos de categoría antes de eliminarla.`);
      if (confirm(`¿Eliminar la categoría «${x.nombre}»?`) && guardar(PRODUCTOS, tasa, CATEGORIAS.filter(y => y !== x))) limpiarCat();
      return;
    }
    k.actual.value = k.slug.value = x.id;
    k.nombre.value = x.nombre; k.portada.value = x.portada; k.slug.readOnly = true;
    $('#titulo-cat').textContent = 'Editar categoría';
    fc.scrollIntoView();
  });

  $('#acceso').addEventListener('submit', e => {
    e.preventDefault();
    if ($('#pin').value !== PIN_ADMIN) return void aviso('PIN incorrecto.');
    $('#acceso').hidden = true; $('#panel').hidden = false; aviso(''); pintar();
  });
  $('#panel').addEventListener('input', vista);
  $('#cambiar-tasa').addEventListener('submit', e => { e.preventDefault(); guardar(PRODUCTOS, Number($('#tasa').value)); });
  f.addEventListener('submit', e => {
    e.preventDefault();
    const id = Number(c.id.value) || Date.now();
    const p = P(id, c.nombre.value.trim(), Number(c.precio.value), c.categoria.value,
      c.tallas.value.split(',').map(t => t.trim()).filter(Boolean),
      { oferta: c.oferta.checked, precioOferta: Number(c.precioOferta.value), destacado: c.destacado.checked, nuevo: c.nuevo.checked, foto: c.foto.value.trim() });
    const existe = PRODUCTOS.some(x => x.id === id);
    if (guardar(existe ? PRODUCTOS.map(x => x.id === id ? p : x) : [...PRODUCTOS, p])) limpiar();
  });
  $('#cancelar').addEventListener('click', limpiar);
  $('#lista').addEventListener('click', e => {
    const { editar, borrar } = e.target.dataset;
    const p = PRODUCTOS.find(x => x.id === Number(editar || borrar));
    if (!p) return;
    if (borrar) {
      if (confirm(`¿Eliminar «${p.nombre}»?`) && guardar(PRODUCTOS.filter(x => x !== p))) limpiar();
      return;
    }
    ['id', 'nombre', 'precio', 'categoria', 'foto'].forEach(k => c[k].value = p[k]);
    c.tallas.value = p.tallas.join(', ');
    c.precioOferta.value = p.precioOferta || '';
    ['oferta', 'destacado', 'nuevo'].forEach(k => c[k].checked = p[k]);
    $('#titulo-form').textContent = 'Editar producto';
    vista(); f.scrollIntoView();
  });
  // Foto local: se reduce a máx. 600 px de ancho y se comprime en JPEG
  $('#archivo').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, 600 / img.width), lienzo = document.createElement('canvas');
      lienzo.width = img.width * k; lienzo.height = img.height * k;
      const ctx = lienzo.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      c.foto.value = lienzo.toDataURL('image/jpeg', 0.7);
      aviso(`Foto comprimida: ${Math.round(c.foto.value.length / 1024)} KB. El navegador admite unos 5 MB en total; pulsa «Guardar producto».`);
      vista();
    } catch { aviso('No se pudo leer esa imagen. Prueba con JPG o PNG.'); }
    e.target.value = '';
  });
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
      if (!(d.tasa > 0) || !validasCat(cats) || !valido(d.productos, cats)) throw 0;
      if (confirm('¿Reemplazar el catálogo actual con este archivo?') && guardar(d.productos, Number(d.tasa), cats)) { limpiar(); limpiarCat(); }
    } catch { aviso('El archivo no es un catálogo válido. No se cambió nada.'); }
    e.target.value = '';
  });
  $('#restablecer').addEventListener('click', () => {
    if (confirm('¿Volver a los productos, categorías y tasa iniciales? Exporta antes si quieres conservar los cambios.') && guardar(CATALOGO_INICIAL, TASA_INICIAL, CATEGORIAS_INICIALES)) { limpiar(); limpiarCat(); }
  });
  $('#copiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#codigo').value); aviso('Bloque copiado.'); }
    catch { $('#codigo').select(); aviso('Selecciona y copia el texto manualmente.'); }
  });
}
