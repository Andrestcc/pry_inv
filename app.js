/* =========================================================
   ELCONT INVENTARIO · Materiales y Despachos/Salidas (MVP)
   JavaScript puro + localStorage · sin dependencias
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Constantes ---------- */
  const KEY_MAT = 'elcont_inventario_materiales_v2';
  const KEY_DES = 'elcont_inventario_despachos_v2';
  const KEY_OLD = 'elcont_inventario_materiales_v1'; // versión anterior (se descarta)

  const CATEGORIAS = ['Material eléctrico', 'Consumible', 'Herramienta', 'Lubricante/Químico'];
  const UNIDADES = ['Und', 'Metro', 'Litro', 'Kg', 'Caja', 'Par'];
  const RESPONSABLES = [
    'Cuadrilla 01 - Mantenimiento',
    'Cuadrilla 02 - Instalaciones Eléctricas',
    'Cuadrilla 03 - Obras Civiles',
    'Supervisor de Campo'
  ];
  const BADGE = {
    'Disponible': 'bg-emerald-100 text-emerald-600',
    'Stock bajo': 'bg-amber-100 text-amber-600',
    'Agotado': 'bg-red-100 text-red-600',
    'Completo': 'bg-emerald-100 text-emerald-600',
    'Parcial': 'bg-amber-100 text-amber-600'
  };
  const CAMPOS = ['codigo', 'nombre', 'categoria', 'unidad', 'ubicacion', 'stock', 'minimo'];
  const ETIQUETAS = {
    codigo: 'Código', nombre: 'Nombre', categoria: 'Categoría', unidad: 'Unidad',
    ubicacion: 'Ubicación', stock: 'Stock actual', minimo: 'Stock mínimo'
  };
  const VISTAS = {
    materiales: { grupo: 'Configuración', nombre: 'Gestión de Materiales' },
    despachos: { grupo: 'Operaciones', nombre: 'Despachos/Salidas' }
  };

  /* ---------- Utilidades ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  let _contador = 0;
  const uid = () => 'm' + Date.now().toString(36) + (++_contador).toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const icon = (paths, cls = 'w-4 h-4') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICON_EDIT = icon('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', 'w-[18px] h-[18px]');
  const ICON_MORE = '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';

  function fechaHora(iso) {
    const d = new Date(iso);
    return {
      fecha: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
      hora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    };
  }
  const fechaHoraTexto = (iso) => { const f = fechaHora(iso); return `${f.fecha} ${f.hora}`; };
  const fechaHoraCorta = (iso) => { const f = fechaHora(iso); return `${f.fecha} ${f.hora.slice(0, 5)}`; };

  const estadoDe = (m) => (m.stock === 0 ? 'Agotado' : m.stock <= m.minimo ? 'Stock bajo' : 'Disponible');
  const estadoDespacho = (d) => (d.entregada >= d.solicitada ? 'Completo' : 'Parcial');

  /* ---------- Datos iniciales ---------- */
  // Fecha local fija: [día, mes, hora, minuto, segundo] del año 2026 (con desplazamiento opcional de días)
  const ts = (f, dias = 0) => new Date(2026, f[1] - 1, f[0] + dias, f[2], f[3], f[4]).toISOString();

  function datosDePrueba() {
    const [C1, C2, C3, SUP] = RESPONSABLES;
    // [código, nombre, categoría, unidad, ubicación, stock, mínimo, fecha de última actualización, despacho asociado]
    const filas = [
      ['MAT-001', 'Cable eléctrico THW 12 AWG', 'Material eléctrico', 'Metro', 'Estante A - Nivel 2', 850, 200, [18, 8, 8, 12, 34], { sol: 150, ent: 150, r: C2 }],
      ['MAT-002', 'Cable NYY 3x6 mm²', 'Material eléctrico', 'Metro', 'Estante B - Zona 1', 420, 150, [21, 8, 14, 36, 18], { sol: 100, ent: 100, r: C2 }],
      ['MAT-003', 'Interruptor termomagnético 3x32 A', 'Material eléctrico', 'Und', 'Estante A - Nivel 4', 24, 8, [26, 8, 10, 5, 47], { sol: 6, ent: 6, r: C2 }],
      ['MAT-004', 'Tubo conduit PVC SAP 3/4" x 3 m', 'Material eléctrico', 'Und', 'Sección B - Zona 2', 130, 40, [31, 8, 16, 21, 9], null],
      ['MAT-005', 'Cinta aislante vinílica 3/4"', 'Consumible', 'Und', 'Estante B - Nivel 1', 75, 25, [3, 9, 9, 48, 52], { sol: 20, ent: 20, r: C1 }],
      ['MAT-006', 'Electrodo de soldadura E6011 3/32"', 'Consumible', 'Kg', 'Estante B - Nivel 3', 48, 15, [8, 9, 13, 27, 31], { sol: 10, ent: 10, r: C3 }],
      ['MAT-007', 'Pernos hexagonales 1/2" x 3" (caja x 50)', 'Consumible', 'Caja', 'Estante C - Nivel 3', 22, 6, [11, 9, 11, 14, 6], { sol: 4, ent: 4, r: C3 }],
      ['MAT-008', 'Guantes dieléctricos clase 0', 'Consumible', 'Par', 'Estante D - Nivel 2', 18, 6, [16, 9, 15, 39, 44], null],
      ['MAT-009', 'Aceite hidráulico ISO 68', 'Lubricante/Químico', 'Litro', 'Estante E - Nivel 1', 18, 20, [21, 9, 8, 55, 20], { sol: 25, ent: 25, r: C1 }],
      ['MAT-010', 'Grasa multipropósito EP-2', 'Lubricante/Químico', 'Kg', 'Estante E - Nivel 2', 36, 12, [30, 9, 12, 2, 13], { sol: 8, ent: 8, r: C1 }],
      ['MAT-011', 'Taladro percutor 1/2" 750 W', 'Herramienta', 'Und', 'Sección A - Zona 1', 0, 2, [5, 10, 14, 47, 58], { sol: 3, ent: 1, r: SUP }],
      ['MAT-012', 'Amoladora angular 4 1/2" 850 W', 'Herramienta', 'Und', 'Sección A - Zona 2', 6, 2, [9, 10, 9, 18, 36], null],
      ['MAT-013', 'Disco de corte para metal 4 1/2"', 'Consumible', 'Und', 'Estante C - Nivel 1', 140, 50, [14, 10, 16, 33, 25], { sol: 40, ent: 40, r: C3 }],
      ['MAT-014', 'Desengrasante industrial biodegradable', 'Lubricante/Químico', 'Litro', 'Estante E - Nivel 3', 60, 20, [20, 10, 10, 41, 3], { sol: 12, ent: 12, r: C1 }],
      ['MAT-015', 'Multímetro digital True RMS', 'Herramienta', 'Und', 'Sección A - Zona 3', 5, 2, [23, 10, 13, 9, 49], null],
      ['MAT-016', 'Alambre de amarre N° 16', 'Consumible', 'Kg', 'Estante C - Nivel 4', 85, 25, [28, 10, 16, 47, 21], { sol: 15, ent: 15, r: C3 }]
    ];

    const materiales = [];
    const despachos = [];
    let correlativo = 0;

    filas.forEach(([codigo, nombre, categoria, unidad, ubicacion, stock, minimo, f, d]) => {
      const m = { id: uid(), codigo, nombre, categoria, unidad, ubicacion, stock, minimo, actualizado: ts(f), historial: [] };

      if (d) {
        correlativo += 1;
        const numero = `DES-${pad(correlativo, 4)}`;
        const inicial = stock + d.ent;
        m.historial.push({ fecha: ts(f, -7), accion: 'Registro', detalle: `Material registrado con stock inicial de ${inicial} ${unidad}.` });
        m.historial.push({ fecha: ts(f), accion: 'Despacho', detalle: `${numero} · Salida de ${d.ent} ${unidad} para ${d.r} (stock: ${inicial} → ${stock}).` });
        despachos.push({
          id: uid(), numero, materialId: m.id, codigo, nombre, unidad,
          solicitada: d.sol, entregada: d.ent, responsable: d.r, fecha: ts(f)
        });
      } else {
        m.historial.push({ fecha: ts(f), accion: 'Registro', detalle: `Material registrado con stock inicial de ${stock} ${unidad}.` });
      }
      materiales.push(m);
    });

    return { materiales, despachos };
  }

  /* ---------- Persistencia (localStorage) ---------- */
  let items = [];      // materiales
  let despachos = [];  // despachos

  function guardar() {
    try {
      localStorage.setItem(KEY_MAT, JSON.stringify(items));
      localStorage.setItem(KEY_DES, JSON.stringify(despachos));
    } catch (e) {
      toast('No se pudo guardar en el navegador (almacenamiento lleno o bloqueado).', 'error');
    }
  }

  function leer(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : null;
    } catch (e) { return null; }
  }

  function cargar() {
    try { localStorage.removeItem(KEY_OLD); } catch (e) { /* sin acceso: se ignora */ }
    const mats = leer(KEY_MAT);
    const dess = leer(KEY_DES);
    if (mats === null) {
      const semilla = datosDePrueba();
      items = semilla.materiales;
      despachos = semilla.despachos;
      guardar();
      return;
    }
    items = mats;
    despachos = dess || [];
    if (dess === null) guardar();
  }

  /* ---------- Estado de la interfaz ---------- */
  const state = {
    search: '', perPage: 10, page: 1, fEstado: '', fCategoria: '',
    editingId: null, menuId: null, highlightId: null, onConfirm: null
  };
  const stateD = { search: '', perPage: 10, page: 1, fEstado: '', highlightId: null };
  let vistaActual = 'materiales';

  /* ---------- Referencias DOM ---------- */
  const el = {
    tbody: $('#tbody'), empty: $('#empty'), info: $('#page-info'), pager: $('#pager'),
    search: $('#search'), perPage: $('#per-page'),
    btnFilter: $('#btn-filter'), panel: $('#filter-panel'), filterCount: $('#filter-count'),
    fEstado: $('#f-estado'), fCategoriaFiltro: $('#f-categoria-filtro'),
    menu: $('#row-menu'),
    modalMaterial: $('#modal-material'), form: $('#material-form'),
    alert: $('#form-alert'), alertList: $('#form-alert-list'),
    modalHistory: $('#modal-history'), modalConfirm: $('#modal-confirm')
  };
  const f = {
    codigo: $('#f-codigo'), nombre: $('#f-nombre'), categoria: $('#f-categoria'), unidad: $('#f-unidad'),
    ubicacion: $('#f-ubicacion'), stock: $('#f-stock'), minimo: $('#f-minimo')
  };
  const dv = {
    tbody: $('#d-tbody'), empty: $('#d-empty'), info: $('#d-page-info'), pager: $('#d-pager'),
    search: $('#d-search'), perPage: $('#d-per-page'),
    btnFilter: $('#d-btn-filter'), panel: $('#d-filter-panel'), filterCount: $('#d-filter-count'),
    fEstado: $('#d-f-estado')
  };
  const dm = {
    modal: $('#modal-despacho'), form: $('#despacho-form'),
    alert: $('#d-form-alert'), alertList: $('#d-form-alert-list')
  };
  const fd = {   // campos editables (con validación)
    material: $('#fd-material'), solicitada: $('#fd-solicitada'),
    entregada: $('#fd-entregada'), responsable: $('#fd-responsable')
  };
  const fdRO = { ubicacion: $('#fd-ubicacion'), stock: $('#fd-stock') }; // campos de solo lectura

  /* ---------- Avisos (toasts) ---------- */
  function toast(msg, tipo = 'ok') {
    const colores = { ok: 'bg-emerald-600', error: 'bg-red-600', info: 'bg-slate-800' };
    const t = document.createElement('div');
    t.className = `pointer-events-auto max-w-sm rounded-lg px-4 py-3 text-[13px] font-medium text-white shadow-lg ${colores[tipo] || colores.info}`;
    t.setAttribute('role', 'status');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; }, 3600);
    setTimeout(() => t.remove(), 4000);
  }

  /* ---------- Paginador compartido ---------- */
  function listaPaginas(actual, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const base = [...new Set([1, total, actual - 1, actual, actual + 1])]
      .filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
    const out = [];
    base.forEach((n, i) => { if (i && n - base[i - 1] > 1) out.push('…'); out.push(n); });
    return out;
  }

  function dibujarPager(cont, page, paginas, total) {
    const btn = (label, p, { active = false, disabled = false, aria = '' } = {}) => `
      <button type="button" ${disabled ? 'disabled' : `data-page="${p}"`} ${aria ? `aria-label="${aria}"` : ''}
        ${active ? 'aria-current="page"' : ''}
        class="min-w-8 h-8 px-2 rounded-lg text-[13px] font-medium ${
          active ? 'bg-brand text-white' : disabled ? 'text-slate-300 cursor-not-allowed' : 'text-slate-700 hover:bg-slate-100'}">${label}</button>`;
    cont.innerHTML = total === 0 ? '' : [
      btn('‹', page - 1, { disabled: page === 1, aria: 'Página anterior' }),
      ...listaPaginas(page, paginas).map((p) =>
        p === '…' ? '<span class="px-1 text-slate-400">…</span>' : btn(p, p, { active: p === page })),
      btn('›', page + 1, { disabled: page === paginas, aria: 'Página siguiente' })
    ].join('');
  }

  /* =========================================================
     VISTA: GESTIÓN DE MATERIALES
     ========================================================= */
  function filtrados() {
    const q = norm(state.search);
    return items.filter((m) => {
      if (q && !norm(m.codigo).includes(q) && !norm(m.nombre).includes(q)) return false;
      if (state.fEstado && estadoDe(m) !== state.fEstado) return false;
      if (state.fCategoria && m.categoria !== state.fCategoria) return false;
      return true;
    });
  }

  function filaHTML(m, n) {
    const est = estadoDe(m);
    const { fecha, hora } = fechaHora(m.actualizado);
    const flash = m.id === state.highlightId ? ' row-flash' : '';
    return `
      <tr class="${flash}" data-id="${esc(m.id)}">
        <td class="px-4 py-3 text-center text-slate-600">${n}</td>
        <td class="px-4 py-3">
          <div class="flex items-center justify-center gap-2">
            <button type="button" data-action="edit" class="p-1.5 rounded-lg text-slate-800 hover:bg-slate-100" aria-label="Editar ${esc(m.codigo)}" title="Editar">${ICON_EDIT}</button>
            <button type="button" data-action="menu" class="p-1.5 rounded-lg text-slate-800 hover:bg-slate-100" aria-label="Más acciones para ${esc(m.codigo)}" aria-haspopup="true" title="Más acciones">${ICON_MORE}</button>
          </div>
        </td>
        <td class="px-4 py-3 text-center">
          <span class="inline-block rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap ${BADGE[est]}">${est}</span>
        </td>
        <td class="px-4 py-3 text-center font-medium whitespace-nowrap">${esc(m.codigo)}</td>
        <td class="px-4 py-3 font-semibold text-slate-900">${esc(m.nombre)}</td>
        <td class="px-4 py-3 whitespace-nowrap">${esc(m.categoria)}</td>
        <td class="px-4 py-3 whitespace-nowrap">${esc(m.ubicacion)}</td>
        <td class="px-4 py-3 text-center font-bold text-slate-900">${m.stock}</td>
        <td class="px-4 py-3 text-center">${esc(m.unidad)}</td>
        <td class="px-4 py-3 text-center text-slate-600 whitespace-nowrap leading-snug">${fecha}<br>${hora}</td>
      </tr>`;
  }

  function renderMateriales() {
    const lista = filtrados();
    const total = lista.length;
    const paginas = Math.max(1, Math.ceil(total / state.perPage));
    state.page = Math.min(Math.max(1, state.page), paginas);
    const ini = (state.page - 1) * state.perPage;
    const tramo = lista.slice(ini, ini + state.perPage);

    el.tbody.innerHTML = tramo.map((m, i) => filaHTML(m, ini + i + 1)).join('');
    el.empty.classList.toggle('hidden', total > 0);
    state.highlightId = null;

    el.info.textContent = total
      ? `Mostrando ${ini + 1}–${ini + tramo.length} de ${total} ${total === 1 ? 'material' : 'materiales'}`
      : 'Sin resultados';
    dibujarPager(el.pager, state.page, paginas, total);

    const activos = (state.fEstado ? 1 : 0) + (state.fCategoria ? 1 : 0);
    el.filterCount.textContent = activos;
    el.filterCount.classList.toggle('hidden', activos === 0);
  }

  /* =========================================================
     VISTA: DESPACHOS / SALIDAS
     ========================================================= */
  // Datos del material vigentes (si el material ya no existe, se usa la copia guardada en el despacho)
  function datosMat(d) {
    const m = items.find((x) => x.id === d.materialId);
    return m ? { codigo: m.codigo, nombre: m.nombre, unidad: m.unidad }
             : { codigo: d.codigo, nombre: d.nombre, unidad: d.unidad };
  }

  function despachosFiltrados() {
    const q = norm(stateD.search);
    return despachos.filter((d) => {
      const m = datosMat(d);
      if (q && !norm(d.numero).includes(q) && !norm(m.codigo).includes(q)
        && !norm(m.nombre).includes(q) && !norm(d.responsable).includes(q)) return false;
      if (stateD.fEstado && estadoDespacho(d) !== stateD.fEstado) return false;
      return true;
    });
  }

  function filaDespachoHTML(d, n) {
    const m = datosMat(d);
    const est = estadoDespacho(d);
    const flash = d.id === stateD.highlightId ? ' row-flash' : '';
    return `
      <tr class="${flash}">
        <td class="px-4 py-3 text-center text-slate-600">${n}</td>
        <td class="px-4 py-3 text-center font-medium whitespace-nowrap">${esc(d.numero)}</td>
        <td class="px-4 py-3 text-center">
          <span class="inline-block rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap ${BADGE[est]}">${est}</span>
        </td>
        <td class="px-4 py-3 text-center font-medium whitespace-nowrap">${esc(m.codigo)}</td>
        <td class="px-4 py-3 font-semibold text-slate-900">${esc(m.nombre)}</td>
        <td class="px-4 py-3 text-center">${d.solicitada}</td>
        <td class="px-4 py-3 text-center font-bold text-slate-900">${d.entregada}</td>
        <td class="px-4 py-3 text-center">${esc(m.unidad)}</td>
        <td class="px-4 py-3 whitespace-nowrap">${esc(d.responsable)}</td>
        <td class="px-4 py-3 text-center text-slate-600 whitespace-nowrap">${fechaHoraCorta(d.fecha)}</td>
      </tr>`;
  }

  function renderDespachos() {
    const lista = despachosFiltrados();
    const total = lista.length;
    const paginas = Math.max(1, Math.ceil(total / stateD.perPage));
    stateD.page = Math.min(Math.max(1, stateD.page), paginas);
    const ini = (stateD.page - 1) * stateD.perPage;
    const tramo = lista.slice(ini, ini + stateD.perPage);

    dv.tbody.innerHTML = tramo.map((d, i) => filaDespachoHTML(d, ini + i + 1)).join('');
    dv.empty.classList.toggle('hidden', total > 0);
    stateD.highlightId = null;

    dv.info.textContent = total
      ? `Mostrando ${ini + 1}–${ini + tramo.length} de ${total} ${total === 1 ? 'despacho' : 'despachos'}`
      : 'Sin resultados';
    dibujarPager(dv.pager, stateD.page, paginas, total);

    const activos = stateD.fEstado ? 1 : 0;
    dv.filterCount.textContent = activos;
    dv.filterCount.classList.toggle('hidden', activos === 0);
  }

  const renderTodo = () => { renderMateriales(); renderDespachos(); };

  /* ---------- Modales (utilidades) ---------- */
  function abrirModal(modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
  }
  function cerrarModal(modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    if (!$$('[role="dialog"].flex, [role="alertdialog"].flex').length) {
      document.body.classList.remove('overflow-hidden');
    }
  }

  /* ---------- Manejo de errores de formulario (compartido) ---------- */
  function limpiarErrores(campos, prefijo, alertEl, listEl) {
    Object.keys(campos).forEach((k) => {
      campos[k].classList.remove('is-invalid');
      const p = $(`[data-err="${prefijo}${k}"]`);
      if (p) { p.textContent = ''; p.classList.add('hidden'); }
    });
    alertEl.classList.add('hidden');
    listEl.innerHTML = '';
  }

  // lista: [{ k: campo, msg: texto }]  → cada mensaje va en la alerta; el campo muestra el primero
  function mostrarErrores(lista, campos, prefijo, alertEl, listEl) {
    limpiarErrores(campos, prefijo, alertEl, listEl);
    const vistos = new Set();
    let primero = null;
    lista.forEach(({ k, msg }) => {
      const li = document.createElement('li');
      li.textContent = msg;
      listEl.appendChild(li);
      if (vistos.has(k)) return;
      vistos.add(k);
      campos[k].classList.add('is-invalid');
      const p = $(`[data-err="${prefijo}${k}"]`);
      if (p) { p.textContent = msg; p.classList.remove('hidden'); }
      if (!primero) primero = campos[k];
    });
    alertEl.classList.remove('hidden');
    alertEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (primero) primero.focus({ preventScroll: true });
  }

  function enlazarLimpieza(campos, prefijo) {
    Object.keys(campos).forEach((k) => {
      const limpiar = () => {
        campos[k].classList.remove('is-invalid');
        const p = $(`[data-err="${prefijo}${k}"]`);
        if (p) { p.textContent = ''; p.classList.add('hidden'); }
      };
      campos[k].addEventListener('input', limpiar);
      campos[k].addEventListener('change', limpiar);
    });
  }

  /* ---------- Materiales: validación ---------- */
  function validarEntero(raw, nombre) {
    const t = String(raw).trim();
    if (t === '') return `${nombre} es obligatorio.`;
    if (!/^-?\d+(\.\d+)?$/.test(t)) return `${nombre} debe ser un número válido.`;
    const n = Number(t);
    if (n < 0) return `${nombre} no puede ser negativo.`;
    if (!Number.isInteger(n)) return `${nombre} debe ser un número entero.`;
    return '';
  }

  function validar(v, idEdicion) {
    const errs = [];
    const codigo = v.codigo.trim().toUpperCase();

    if (!codigo) errs.push({ k: 'codigo', msg: 'El código es obligatorio.' });
    else if (items.some((m) => m.codigo.toUpperCase() === codigo && m.id !== idEdicion)) {
      errs.push({ k: 'codigo', msg: `El código "${codigo}" ya existe. Usa un código distinto.` });
    }
    if (!v.nombre.trim()) errs.push({ k: 'nombre', msg: 'El nombre del material es obligatorio.' });
    if (!v.categoria) errs.push({ k: 'categoria', msg: 'Selecciona una categoría.' });
    if (!v.unidad) errs.push({ k: 'unidad', msg: 'Selecciona una unidad de medida.' });
    if (!v.ubicacion.trim()) errs.push({ k: 'ubicacion', msg: 'La ubicación es obligatoria.' });

    const e1 = validarEntero(v.stock, idEdicion ? 'El stock actual' : 'El stock inicial');
    if (e1) errs.push({ k: 'stock', msg: e1 });
    const e2 = validarEntero(v.minimo, 'El stock mínimo');
    if (e2) errs.push({ k: 'minimo', msg: e2 });
    return errs;
  }

  /* ---------- Materiales: registrar / editar ---------- */
  function abrirFormulario(id = null) {
    state.editingId = id;
    const m = id ? items.find((x) => x.id === id) : null;
    limpiarErrores(f, '', el.alert, el.alertList);

    $('#material-title').textContent = m ? 'Editar material' : 'Registrar material';
    $('#submit-label').textContent = m ? 'Guardar cambios' : 'Registrar material';
    $('#submit-plus').classList.toggle('hidden', !!m);
    $('#stock-label').textContent = m ? 'Stock actual' : 'Stock inicial';

    f.codigo.value = m ? m.codigo : '';
    f.nombre.value = m ? m.nombre : '';
    f.categoria.value = m ? m.categoria : '';
    f.unidad.value = m ? m.unidad : '';
    f.ubicacion.value = m ? m.ubicacion : '';
    f.stock.value = m ? m.stock : '';
    f.minimo.value = m ? m.minimo : '';

    abrirModal(el.modalMaterial);
    setTimeout(() => f.codigo.focus(), 30);
  }

  function guardarFormulario(e) {
    e.preventDefault();
    const v = {};
    CAMPOS.forEach((k) => { v[k] = f[k].value; });

    const errs = validar(v, state.editingId);
    if (errs.length) { mostrarErrores(errs, f, '', el.alert, el.alertList); return; }
    limpiarErrores(f, '', el.alert, el.alertList);

    const datos = {
      codigo: v.codigo.trim().toUpperCase(),
      nombre: v.nombre.trim().replace(/\s+/g, ' '),
      categoria: v.categoria,
      unidad: v.unidad,
      ubicacion: v.ubicacion.trim().replace(/\s+/g, ' '),
      stock: Number(v.stock),
      minimo: Number(v.minimo)
    };
    const ahora = new Date().toISOString();

    if (!state.editingId) {
      const nuevo = {
        id: uid(), ...datos, actualizado: ahora,
        historial: [{ fecha: ahora, accion: 'Registro', detalle: `Material registrado con stock inicial de ${datos.stock} ${datos.unidad}.` }]
      };
      items.push(nuevo);
      guardar();

      // Mostrar el nuevo registro: limpiar búsqueda/filtros e ir a la última página
      state.search = ''; el.search.value = '';
      state.fEstado = ''; el.fEstado.value = '';
      state.fCategoria = ''; el.fCategoriaFiltro.value = '';
      state.page = Math.ceil(items.length / state.perPage);
      state.highlightId = nuevo.id;

      cerrarModal(el.modalMaterial);
      renderMateriales();
      toast(`Material ${nuevo.codigo} registrado correctamente.`);
    } else {
      const m = items.find((x) => x.id === state.editingId);
      const cambios = [];
      CAMPOS.forEach((k) => {
        if (m[k] !== datos[k]) cambios.push(`${ETIQUETAS[k]}: ${m[k]} → ${datos[k]}`);
      });
      cerrarModal(el.modalMaterial);
      if (!cambios.length) { toast('No hay cambios que guardar.', 'info'); return; }

      Object.assign(m, datos, { actualizado: ahora });
      m.historial.push({ fecha: ahora, accion: 'Edición', detalle: cambios.join(' · ') });
      guardar();
      state.highlightId = m.id;
      renderTodo();
      toast(`Material ${m.codigo} actualizado.`);
    }
  }

  /* ---------- Materiales: historial y eliminación ---------- */
  function abrirHistorial(id) {
    const m = items.find((x) => x.id === id);
    if (!m) return;
    const colores = { Registro: 'bg-emerald-500', Despacho: 'bg-amber-500' };
    $('#history-sub').textContent = `${m.codigo} · ${m.nombre}`;
    const lista = [...(m.historial || [])].reverse();
    $('#history-list').innerHTML = lista.length
      ? lista.map((h) => `
        <li class="flex gap-3">
          <span class="mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full ${colores[h.accion] || 'bg-brand'}"></span>
          <div class="min-w-0">
            <p class="text-[13px] font-bold text-slate-900">${esc(h.accion)}
              <span class="ml-1 font-normal text-slate-500">${fechaHoraTexto(h.fecha)}</span></p>
            <p class="mt-0.5 text-[13px] text-slate-600 break-words">${esc(h.detalle)}</p>
          </div>
        </li>`).join('')
      : '<li class="text-[13px] text-slate-500">Este material aún no tiene movimientos registrados.</li>';
    abrirModal(el.modalHistory);
  }

  function confirmar({ titulo, mensaje, boton, onConfirm }) {
    $('#confirm-title').textContent = titulo;
    $('#confirm-msg').textContent = mensaje;
    $('#confirm-ok').textContent = boton;
    state.onConfirm = onConfirm;
    abrirModal(el.modalConfirm);
  }

  function pedirEliminar(id) {
    const m = items.find((x) => x.id === id);
    if (!m) return;
    const nDes = despachos.filter((d) => d.materialId === id).length;
    const extra = nDes ? ` Sus ${nDes} ${nDes === 1 ? 'despacho registrado se conservará' : 'despachos registrados se conservarán'} en Despachos/Salidas.` : '';
    confirmar({
      titulo: '¿Eliminar este material?',
      mensaje: `Se eliminará ${m.codigo} · ${m.nombre} junto con su historial.${extra} Esta acción no se puede deshacer.`,
      boton: 'Eliminar',
      onConfirm: () => {
        items = items.filter((x) => x.id !== id);
        guardar(); renderTodo();
        toast(`Material ${m.codigo} eliminado.`);
      }
    });
  }

  /* ---------- Menú flotante de fila ---------- */
  function abrirMenuFila(id, boton) {
    state.menuId = id;
    const r = boton.getBoundingClientRect();
    el.menu.classList.remove('hidden');
    const w = el.menu.offsetWidth, h = el.menu.offsetHeight;
    let left = r.left, top = r.bottom + 4;
    if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
    if (top + h > window.innerHeight - 8) top = r.top - h - 4;
    el.menu.style.left = `${Math.max(8, left)}px`;
    el.menu.style.top = `${Math.max(8, top)}px`;
  }
  function cerrarMenuFila() { el.menu.classList.add('hidden'); state.menuId = null; }

  /* ---------- Paneles de filtros ---------- */
  function alternarPanel(panel, btn, forzar) {
    const abrir = typeof forzar === 'boolean' ? forzar : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !abrir);
    btn.setAttribute('aria-expanded', String(abrir));
  }
  function cerrarPaneles() {
    alternarPanel(el.panel, el.btnFilter, false);
    alternarPanel(dv.panel, dv.btnFilter, false);
  }

  /* =========================================================
     DESPACHOS: formulario, validación y guardado
     ========================================================= */
  function actualizarInfoMaterial() {
    const m = items.find((x) => x.id === fd.material.value);
    fdRO.ubicacion.value = m ? m.ubicacion : '';
    fdRO.stock.value = m ? `${m.stock} ${m.unidad}` : '';
    fdRO.stock.style.color = m && m.stock === 0 ? '#DC2626' : '';
    fdRO.stock.style.fontWeight = m ? '600' : '';
    const hint = m ? `Cantidad en ${m.unidad}` : 'Ingrese cantidad';
    fd.solicitada.placeholder = hint;
    fd.entregada.placeholder = hint;
  }

  function abrirDespacho() {
    limpiarErrores(fd, 'd-', dm.alert, dm.alertList);
    const orden = [...items].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
    fd.material.innerHTML = '<option value="">Seleccione material</option>' +
      orden.map((m) => `<option value="${esc(m.id)}">${esc(m.codigo)} · ${esc(m.nombre)}</option>`).join('');
    fd.material.value = '';
    fd.solicitada.value = '';
    fd.entregada.value = '';
    fd.responsable.value = '';
    actualizarInfoMaterial();
    abrirModal(dm.modal);
    setTimeout(() => fd.material.focus(), 30);
  }

  function validarPositivo(raw, nombre) {
    const t = String(raw).trim();
    if (t === '') return { msg: `${nombre} es obligatoria.` };
    if (!/^-?\d+(\.\d+)?$/.test(t)) return { msg: `${nombre} debe ser un número válido.` };
    const n = Number(t);
    if (n <= 0) return { msg: `${nombre} debe ser mayor a 0.` };
    if (!Number.isInteger(n)) return { msg: `${nombre} debe ser un número entero.` };
    return { n };
  }

  function validarDespacho(v) {
    const errs = [];
    const m = items.find((x) => x.id === v.material);

    if (!v.material) errs.push({ k: 'material', msg: 'Selecciona un material o herramienta.' });
    else if (!m) errs.push({ k: 'material', msg: 'El material seleccionado ya no existe en el catálogo.' });

    const sol = validarPositivo(v.solicitada, 'La cantidad solicitada');
    if (sol.msg) errs.push({ k: 'solicitada', msg: sol.msg });

    const ent = validarPositivo(v.entregada, 'La cantidad entregada');
    if (ent.msg) errs.push({ k: 'entregada', msg: ent.msg });

    if (m && ent.n !== undefined && ent.n > m.stock) {
      errs.push({ k: 'entregada', msg: `Stock insuficiente en almacén. Disponible: ${m.stock} ${m.unidad}.` });
    }
    if (sol.n !== undefined && ent.n !== undefined && ent.n > sol.n) {
      errs.push({ k: 'entregada', msg: 'La cantidad entregada no puede superar la cantidad solicitada.' });
    }

    if (!v.responsable) errs.push({ k: 'responsable', msg: 'Selecciona un responsable o cuadrilla.' });
    return { errs, m, solicitada: sol.n, entregada: ent.n };
  }

  function siguienteNumero() {
    const max = despachos.reduce((a, d) => {
      const n = parseInt(String(d.numero).replace(/\D/g, ''), 10);
      return Number.isFinite(n) && n > a ? n : a;
    }, 0);
    return `DES-${pad(max + 1, 4)}`;
  }

  function guardarDespacho(e) {
    e.preventDefault();
    const v = {};
    Object.keys(fd).forEach((k) => { v[k] = fd[k].value; });

    const r = validarDespacho(v);
    if (r.errs.length) { mostrarErrores(r.errs, fd, 'd-', dm.alert, dm.alertList); return; }
    limpiarErrores(fd, 'd-', dm.alert, dm.alertList);

    const { m, solicitada, entregada } = r;
    const iso = new Date().toISOString();
    const numero = siguienteNumero();
    const reg = {
      id: uid(), numero, materialId: m.id, codigo: m.codigo, nombre: m.nombre, unidad: m.unidad,
      solicitada, entregada, responsable: v.responsable, fecha: iso
    };

    // Descontar stock, recalcular estado y actualizar la fecha del material
    const antes = m.stock;
    m.stock -= entregada;
    m.actualizado = iso;
    m.historial.push({
      fecha: iso, accion: 'Despacho',
      detalle: `${numero} · Salida de ${entregada} ${m.unidad} para ${v.responsable} (stock: ${antes} → ${m.stock}).`
    });
    despachos.push(reg);
    guardar();

    // Mostrar el nuevo despacho: limpiar búsqueda/filtros e ir a la última página
    stateD.search = ''; dv.search.value = '';
    stateD.fEstado = ''; dv.fEstado.value = '';
    stateD.page = Math.ceil(despachos.length / stateD.perPage);
    stateD.highlightId = reg.id;

    cerrarModal(dm.modal);
    renderTodo();

    const est = estadoDe(m);
    toast(`Despacho ${numero} registrado. Stock de ${m.codigo}: ${m.stock} ${m.unidad}` +
      (est === 'Disponible' ? '.' : ` (${est}).`), est === 'Disponible' ? 'ok' : 'info');
  }

  /* =========================================================
     NAVEGACIÓN ENTRE VISTAS
     ========================================================= */
  function irA(vista, { actualizarHash = true } = {}) {
    if (!VISTAS[vista]) vista = 'materiales';
    vistaActual = vista;

    Object.keys(VISTAS).forEach((k) => $('#view-' + k).classList.toggle('hidden', k !== vista));
    $$('.nav-item[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === vista));
    $('#crumb-group').textContent = VISTAS[vista].grupo;
    $('#crumb-view').textContent = VISTAS[vista].nombre;
    document.title = `ELCONT INVENTARIO · ${VISTAS[vista].nombre}`;

    cerrarMenuFila();
    cerrarPaneles();
    if (actualizarHash && location.hash.slice(1) !== vista) location.hash = vista;
    if (window.innerWidth < 1024) document.body.dataset.sidebar = 'closed';
  }

  function alternarSidebar() {
    document.body.dataset.sidebar = document.body.dataset.sidebar === 'open' ? 'closed' : 'open';
  }

  /* ---------- Inicialización ---------- */
  function poblarSelects() {
    const opts = (arr) => arr.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    f.categoria.insertAdjacentHTML('beforeend', opts(CATEGORIAS));
    f.unidad.insertAdjacentHTML('beforeend', opts(UNIDADES));
    el.fCategoriaFiltro.insertAdjacentHTML('beforeend', opts(CATEGORIAS));
    fd.responsable.insertAdjacentHTML('beforeend', opts(RESPONSABLES));
  }

  function fechaDeHoy() {
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const d = new Date();
    $('#today').textContent = `${dias[d.getDay()]}, ${d.getDate()} de ${meses[d.getMonth()]}, ${d.getFullYear()}`;
  }

  function enlazarEventos() {
    /* --- Materiales --- */
    el.search.addEventListener('input', () => { state.search = el.search.value; state.page = 1; renderMateriales(); });
    el.perPage.addEventListener('change', () => { state.perPage = Number(el.perPage.value); state.page = 1; renderMateriales(); });

    el.btnFilter.addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = el.panel.classList.contains('hidden');
      cerrarPaneles(); cerrarMenuFila();
      alternarPanel(el.panel, el.btnFilter, abrir);
    });
    el.panel.addEventListener('click', (e) => e.stopPropagation());
    el.fEstado.addEventListener('change', () => { state.fEstado = el.fEstado.value; state.page = 1; renderMateriales(); });
    el.fCategoriaFiltro.addEventListener('change', () => { state.fCategoria = el.fCategoriaFiltro.value; state.page = 1; renderMateriales(); });
    $('#btn-clear-filters').addEventListener('click', () => {
      state.fEstado = ''; state.fCategoria = '';
      el.fEstado.value = ''; el.fCategoriaFiltro.value = '';
      state.page = 1; renderMateriales();
    });

    el.tbody.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (!b) return;
      e.stopPropagation();
      const id = b.closest('tr').dataset.id;
      if (b.dataset.action === 'edit') { cerrarMenuFila(); abrirFormulario(id); }
      else if (b.dataset.action === 'menu') {
        if (state.menuId === id && !el.menu.classList.contains('hidden')) cerrarMenuFila();
        else { cerrarPaneles(); abrirMenuFila(id, b); }
      }
    });
    el.menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-menu-action]');
      if (!b) return;
      const id = state.menuId;
      cerrarMenuFila();
      if (b.dataset.menuAction === 'history') abrirHistorial(id);
      else pedirEliminar(id);
    });
    el.pager.addEventListener('click', (e) => {
      const b = e.target.closest('[data-page]');
      if (!b) return;
      state.page = Number(b.dataset.page); renderMateriales();
    });
    $('#btn-new').addEventListener('click', () => abrirFormulario());
    el.form.addEventListener('submit', guardarFormulario);
    enlazarLimpieza(f, '');

    /* --- Despachos --- */
    dv.search.addEventListener('input', () => { stateD.search = dv.search.value; stateD.page = 1; renderDespachos(); });
    dv.perPage.addEventListener('change', () => { stateD.perPage = Number(dv.perPage.value); stateD.page = 1; renderDespachos(); });
    dv.btnFilter.addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = dv.panel.classList.contains('hidden');
      cerrarPaneles();
      alternarPanel(dv.panel, dv.btnFilter, abrir);
    });
    dv.panel.addEventListener('click', (e) => e.stopPropagation());
    dv.fEstado.addEventListener('change', () => { stateD.fEstado = dv.fEstado.value; stateD.page = 1; renderDespachos(); });
    $('#d-btn-clear-filters').addEventListener('click', () => {
      stateD.fEstado = ''; dv.fEstado.value = '';
      stateD.page = 1; renderDespachos();
    });
    dv.pager.addEventListener('click', (e) => {
      const b = e.target.closest('[data-page]');
      if (!b) return;
      stateD.page = Number(b.dataset.page); renderDespachos();
    });
    $('#btn-new-desp').addEventListener('click', abrirDespacho);
    fd.material.addEventListener('change', actualizarInfoMaterial);
    dm.form.addEventListener('submit', guardarDespacho);
    enlazarLimpieza(fd, 'd-');

    /* --- Modales --- */
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => cerrarModal($('#' + b.dataset.close))));
    [el.modalHistory, el.modalConfirm].forEach((m) =>
      m.addEventListener('mousedown', (e) => { if (e.target === m) cerrarModal(m); }));
    $('#confirm-ok').addEventListener('click', () => {
      const fn = state.onConfirm; state.onConfirm = null;
      cerrarModal(el.modalConfirm);
      if (fn) fn();
    });

    /* --- Barra lateral y navegación --- */
    $('#btn-logout').addEventListener('click', () => toast('Sesión cerrada (demostración del MVP).', 'info'));
    $$('[data-toggle-sidebar]').forEach((b) => b.addEventListener('click', alternarSidebar));
    $('#backdrop').addEventListener('click', alternarSidebar);
    $$('.nav-head').forEach((h) => h.addEventListener('click', () => {
      const abierto = h.getAttribute('aria-expanded') === 'true';
      h.setAttribute('aria-expanded', String(!abierto));
      h.nextElementSibling.classList.toggle('hidden', abierto);
    }));
    $$('[data-nav]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.nav;
      if (VISTAS[v]) { irA(v); return; }
      toast(`«${b.textContent.trim()}» no está incluido en este MVP. Módulos activos: Gestión de Materiales y Despachos/Salidas.`, 'info');
    }));
    window.addEventListener('hashchange', () => {
      const v = location.hash.slice(1);
      if (VISTAS[v] && v !== vistaActual) irA(v, { actualizarHash: false });
    });

    /* --- Cierres globales --- */
    document.addEventListener('click', () => { cerrarMenuFila(); cerrarPaneles(); });
    window.addEventListener('resize', cerrarMenuFila);
    window.addEventListener('scroll', cerrarMenuFila, true);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      cerrarMenuFila(); cerrarPaneles();
      [el.modalConfirm, el.modalHistory, el.modalMaterial, dm.modal].forEach((m) => {
        if (m.classList.contains('flex')) cerrarModal(m);
      });
    });
  }

  function iniciar() {
    document.body.dataset.sidebar = window.innerWidth >= 1024 ? 'open' : 'closed';
    poblarSelects();
    fechaDeHoy();
    cargar();
    enlazarEventos();
    renderTodo();
    const inicial = location.hash.slice(1);
    irA(VISTAS[inicial] ? inicial : 'materiales', { actualizarHash: false });
  }

  iniciar();
})();