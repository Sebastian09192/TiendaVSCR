// Admin de productos (CRUD) con 2 modos: API real o Demo (localStorage)
(function(){
  // Lee config del proyecto si existe, si no define mínimos
  let CONFIG = { apiEnabled:false, baseUrl:'', endpoints:{
    // Mapeo a los scripts PHP existentes (backend/api/productos/*.php)
    productos_list: '../backend/api/productos/leer.php',
    productos_create: '../backend/api/productos/crear.php',
    productos_update: '../backend/api/productos/actualizar.php',
    productos_delete: '../backend/api/productos/eliminar.php'
  }, currency:'CRC', currencyLocale:'es-CR' };
  try{ // intenta importar en runtime
    // no usamos modules; solo detectamos flags si están en window.__CONFIG
    if (window.__CONFIG) CONFIG = Object.assign(CONFIG, window.__CONFIG);
  }catch{}

  function fmt(n){
    try{ return new Intl.NumberFormat(CONFIG.currencyLocale,{style:'currency',currency:CONFIG.currency}).format(+n||0); }
    catch{ return `₡${(+n||0).toFixed(0)}`; }
  }
  const $ = sel => document.querySelector(sel);
  const tbody = $('#prodTableBody');
  const btnNew = $('#btnNew');
  const modeLabel = $('#modeLabel');

  // Modal y campos
  const modalEl = $('#prodModal');
  const modal = new bootstrap.Modal(modalEl);
  const form = $('#prodForm');
  const f_id = $('#f_id'), f_name = $('#f_name'), f_desc = $('#f_desc'),
        f_price = $('#f_price'), f_cat = $('#f_cat'), f_img = $('#f_img'), f_stock = $('#f_stock'), f_file = $('#f_file');
  let editingId = null;

  // ====== Fuente de datos ======
  const Store = {
    async list(){
      if (CONFIG.apiEnabled){
          const url = (CONFIG.baseUrl||'') + CONFIG.endpoints.productos_list;
          const res = await fetch(url, {credentials:'include'});
          if(!res.ok) throw new Error('No se pudo obtener productos (API)');
  const json = await res.json();
  // algunos endpoints devuelven { productos: [...] }
  if (json && Array.isArray(json.productos)) return json.productos;
  // o bien devuelven directamente un array
  if (Array.isArray(json)) return json;
  // si viene un objeto con campos, intentar adaptarlo
  return Array.isArray(json.data) ? json.data : [];
        }else{
        // DEMO: usa localStorage "admin_products". Si está vacío, siembra con JSON mock si existe.
        const key = 'admin_products';
        const raw = localStorage.getItem(key);
        if (raw) return JSON.parse(raw);
        // intenta leer mock (opcional)
        try{
          const mock = await fetch('assets/js/data/products.json');
          const arr = await mock.json();
          localStorage.setItem(key, JSON.stringify(arr));
          return arr;
        }catch{
          const arr = [];
          localStorage.setItem(key, JSON.stringify(arr));
          return arr;
        }
      }
    },
    async create(p){
      if (CONFIG.apiEnabled){
        const url=(CONFIG.baseUrl||'')+CONFIG.endpoints.productos_create;
        // Mapear campos al backend PHP
        const body = {
          nombre: p.name,
          descripcion: p.description,
          precio: p.price,
          stock: p.stock !== undefined ? p.stock : 0,
          imagen_url: p.image,
          categoria: p.category
        };
        const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'include'});
        if(!res.ok){
          let txt = 'No se pudo crear (API)';
          try{ const j = await res.json(); if (j && j.mensaje) txt = j.mensaje; }catch{}
          throw new Error(txt);
        }
        try{ return await res.json(); }catch{ return true; }
        }else{
        const key='admin_products';
        const arr=await Store.list();
        if (arr.some(x=>x.id===p.id)) throw new Error('ID ya existe');
        arr.push(p); localStorage.setItem(key, JSON.stringify(arr)); return p;
      }
    },
    async update(id, p){
      if (CONFIG.apiEnabled){
        // El backend PHP espera un PUT/JSON a actualizar.php con el ID dentro del body
        const url=(CONFIG.baseUrl||'')+CONFIG.endpoints.productos_update;
        const body = {
          id: id,
          nombre: p.name,
          descripcion: p.description,
          precio: p.price,
          stock: p.stock !== undefined ? p.stock : 0,
          imagen_url: p.image,
          categoria: p.category
        };
        const res=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'include'});
        if(!res.ok){
          let txt = 'No se pudo actualizar (API)';
          try{ const j = await res.json(); if (j && j.mensaje) txt = j.mensaje; }catch{}
          throw new Error(txt);
        }
        try{ return await res.json(); }catch{ return true; }
      }else{
        const key='admin_products';
        const arr=await Store.list();
        const i=arr.findIndex(x=>x.id===id);
        if(i<0) throw new Error('No encontrado');
        arr[i]=Object.assign({}, arr[i], p); localStorage.setItem(key, JSON.stringify(arr)); return arr[i];
      }
    },
    async remove(id){
      if (CONFIG.apiEnabled){
  const url=(CONFIG.baseUrl||'')+CONFIG.endpoints.productos_delete;
        const res=await fetch(url,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({ id }),credentials:'include'});
        if(!res.ok){
          let txt = 'No se pudo eliminar (API)';
          try{ const j = await res.json(); if (j && j.mensaje) txt = j.mensaje; }catch{}
          throw new Error(txt);
        }
        try{ return await res.json(); }catch{ return true; }
      }else{
        const key='admin_products';
        const arr=await Store.list();
        const out=arr.filter(x=>x.id!==id);
        localStorage.setItem(key, JSON.stringify(out));
        return true;
      }
    }
  };

  // ====== UI ======
  async function render(){
    try{
      modeLabel.textContent = CONFIG.apiEnabled ? 'API real' : 'Demo local';
      const rawData = await Store.list();
      // Normalizar datos a la forma que espera la UI
      const data = (rawData || []).map(item => ({
        id: item.id ?? item.ID ?? item.producto_id ?? '',
        name: item.name ?? item.nombre ?? '',
        description: item.description ?? item.descripcion ?? '',
        price: Number(item.price ?? item.precio ?? 0) || 0,
        category: item.category ?? item.categoria ?? '',
        stock: Number(item.stock ?? 0) || 0,
        image: item.image ?? item.imagen ?? item.imagen_url ?? item.image_url ?? 'assets/img/placeholder.png'
      }));
      tbody.innerHTML = '';
      data.forEach(p=>{
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${p.id}</td>
          <td>${p.name}</td>
          <td>${p.category||''}</td>
          <td class="text-end">${fmt(p.price)}</td>
          <td><img src="${p.image||'assets/img/placeholder.png'}" alt="" style="width:48px;height:36px;object-fit:cover" onerror="this.src='assets/img/placeholder.png'"></td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-primary me-1" data-act="edit" data-id="${p.id}"><i class="fa fa-pen"></i></button>
            <button class="btn btn-sm btn-outline-danger" data-act="del" data-id="${p.id}"><i class="fa fa-trash"></i></button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }catch(err){
      tbody.innerHTML = `<tr><td colspan="6"><div class="alert alert-danger">Error: ${err.message}</div></td></tr>`;
    }
  }

  // Cargar lista de imágenes existentes
  async function loadImageList(){
    try{
      const res = await fetch('../backend/api/productos/listar_imagenes.php');
      if(!res.ok) return;
      const j = await res.json();
      const sel = $('#f_img_list');
      if(!sel) return;
      // limpiar opciones excepto la primera dos
      sel.innerHTML = '<option value="">-- Ninguna --</option><option value="upload_new">Subir nueva imagen...</option>';
      if (j && Array.isArray(j.imagenes)){
        j.imagenes.forEach(src => {
          const opt = document.createElement('option'); opt.value = src; opt.textContent = src; sel.appendChild(opt);
        });
      }
    }catch(e){ console.warn('No se pudo cargar lista de imágenes', e); }
  }

  function openNew(){
    editingId = null; form.reset();
  // cargar lista de imágenes y mostrar upload por defecto
  loadImageList();
  const uploadC = document.getElementById('uploadContainer'); if (uploadC) uploadC.style.display='block';
    $('#modalTitle').textContent = 'Nuevo producto';
    f_id.removeAttribute('readonly');
    modal.show();
  }
  async function openEdit(id){
  const data = await Store.list();
  const sid = String(id);
  const p = data.find(x=>String(x.id)===sid); if(!p) return;
    editingId = id;
    $('#modalTitle').textContent = `Editar: ${id}`;
    f_id.value = p.id; f_id.setAttribute('readonly','readonly');
    f_name.value = p.name||''; f_desc.value = p.description||'';
    f_price.value = p.price||0; f_cat.value = p.category||'';
  f_img.value = p.image||'';
  if (f_stock) f_stock.value = p.stock || 0;
  // cargar lista y seleccionar la actual si existe
  await loadImageList();
  const sel = $('#f_img_list'); if (sel){ sel.value = p.image || ''; const uploadC = document.getElementById('uploadContainer'); if (uploadC) uploadC.style.display = (sel.value === 'upload_new' ? 'block' : 'none'); }
    modal.show();
  }

  // Eventos
  btnNew.addEventListener('click', openNew);

  tbody.addEventListener('click', async (e)=>{
    const btn = e.target.closest('button[data-act]');
    if(!btn) return;
    const id = btn.getAttribute('data-id');
    const act = btn.getAttribute('data-act');
    if (act==='edit') return openEdit(id);
    if (act==='del'){
      if (!confirm('¿Eliminar este producto?')) return;
      try{ await Store.remove(id); await render(); alert('Producto eliminado'); }
      catch(err){ alert('Error: '+err.message); }
    }
  });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const payload = {
      id: f_id.value.trim(),
      name: f_name.value.trim(),
      description: f_desc.value.trim(),
  price: Number(f_price.value||0),
  stock: Number(f_stock ? f_stock.value : 0) || 0,
      category: f_cat.value,
      image: f_img.value.trim() || 'assets/img/placeholder.png'
    };
    // Si se seleccionó una imagen existente desde la lista, priorizarla
    const selImg = $('#f_img_list');
    if (selImg && selImg.value && selImg.value !== 'upload_new'){
      payload.image = selImg.value;
    }

    // Si se escogió 'upload_new' y hay un archivo seleccionado, subirlo primero
    try{
      if (selImg && selImg.value === 'upload_new' && f_file && f_file.files && f_file.files.length > 0) {
        const fd = new FormData();
        fd.append('image', f_file.files[0]);
  const upRes = await fetch('../backend/api/productos/subir_imagen.php', { method: 'POST', body: fd, credentials: 'include' });
        if (!upRes.ok) {
          let txt = 'Error al subir imagen';
          try{ const j = await upRes.json(); if (j && j.mensaje) txt = j.mensaje; }catch{}
          throw new Error(txt);
        }
        const upJson = await upRes.json();
        if (upJson && upJson.imagen_url) payload.image = upJson.imagen_url;
      }
    }catch(err){
      alert('Error al subir imagen: ' + err.message);
      return; // detener creación/actualización si falla la subida
    }
    try{
      if (editingId){
        await Store.update(editingId, payload);
        alert('Producto actualizado');
      }else{
        await Store.create(payload);
        alert('Producto creado');
      }
      modal.hide(); await render();
    }catch(err){
      alert('Error: '+err.message);
    }
  });

  // Init
  if (document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded', () => { render();
      const sel = $('#f_img_list');
      if (sel){
        sel.addEventListener('change', (e)=>{
          const uploadC = document.getElementById('uploadContainer');
          if (!uploadC) return;
          if (sel.value === 'upload_new') uploadC.style.display = 'block';
          else uploadC.style.display = 'none';
          // if an existing image selected, set f_img to that value
          const fimg = $('#f_img'); if (fimg) fimg.value = (sel.value === 'upload_new' ? fimg.value : sel.value);
        });
      }
    });
  } else {
    render();
  }
})();
