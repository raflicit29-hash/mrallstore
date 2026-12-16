
let editingId = null;
const $ = s => document.querySelector(s);
const fmtAdmin = n => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const statusLabels = {ready:"READY",ordered:"DIPESAN",processing:"DIPROSES",shipped:"DIKIRIM",sold:"TERJUAL"};
const withAdminTimeout = (promise, label, ms=15000) => Promise.race([
 promise,
 new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+" tidak merespons dalam "+(ms/1000)+" detik. Coba muat ulang; jika berulang, cek koneksi Supabase.")),ms))
]);
async function init(){
 const {data:{session},error}=await sb.auth.getSession();const box=$("#authState");
 if(error){box.textContent="Gagal memeriksa sesi login: "+error.message;return}
 if(!session){box.innerHTML=`<div class="loginbox"><p>Login admin untuk mengelola toko.</p><input id="loginEmail" type="email" placeholder="Email admin" autocomplete="username"><input id="loginPassword" type="password" placeholder="Password" autocomplete="current-password"><button class="btn gold" id="passwordLoginBtn" type="button">Login dengan Password</button><button class="btn dark" id="loginBtn" type="button">Kirim Magic Link</button><button class="btn dark" id="resetBtn" type="button">Lupa Password?</button><small id="loginMsg" role="status"></small></div>`;
 $("#passwordLoginBtn").onclick=loginWithPassword;$("#loginBtn").onclick=login;$("#resetBtn").onclick=resetPassword;return;}
 if((session.user.email||"").toLowerCase()!=="raflicit29@gmail.com"){box.innerHTML=`<p class="danger">Akses ditolak. Akun ini bukan admin.</p><button class="btn dark" id="logoutBtn">Keluar</button>`;$("#logoutBtn").onclick=async()=>{await sb.auth.signOut();location.reload()};return;}
 box.innerHTML=`<span class="logged">✓ Login: ${esc(session.user.email)}</span> <button class="btn dark smallbtn" id="logoutBtn">Keluar</button>`;
 $("#logoutBtn").onclick=async()=>{await sb.auth.signOut();location.reload()};await Promise.allSettled([loadCats(),loadProducts(),loadSellRequests(),loadOrders(),loadCampaigns(),loadManualPayments()]);
}
async function loginWithPassword(){const email=$("#loginEmail").value.trim().toLowerCase(),password=$("#loginPassword").value,msg=$("#loginMsg"),btn=$("#passwordLoginBtn");if(email!=="raflicit29@gmail.com"){msg.textContent="Email admin tidak sesuai.";return}if(!password){msg.textContent="Masukkan password terlebih dahulu.";$("#loginPassword").focus();return}btn.disabled=true;msg.textContent="Memeriksa email dan password...";try{const {error}=await sb.auth.signInWithPassword({email,password});if(error){msg.textContent="Login gagal: "+error.message;return}location.reload()}catch(err){msg.textContent="Terjadi kesalahan: "+err.message}finally{btn.disabled=false}}
async function login(){const email=$("#loginEmail").value.trim().toLowerCase(),msg=$("#loginMsg"),btn=$("#loginBtn");if(email!=="raflicit29@gmail.com"){msg.textContent="Email admin tidak sesuai.";return}btn.disabled=true;msg.textContent="Mengirim Magic Link...";try{const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:new URL("admin.html",location.href).href,shouldCreateUser:false}});msg.textContent=error?"Gagal: "+error.message:"Magic Link dikirim. Periksa Inbox/Spam email."}catch(err){msg.textContent="Terjadi kesalahan: "+err.message}finally{btn.disabled=false}}
async function resetPassword(){const email=$("#loginEmail").value.trim().toLowerCase(),msg=$("#loginMsg"),btn=$("#resetBtn");if(email!=="raflicit29@gmail.com"){msg.textContent="Masukkan email admin yang benar.";$("#loginEmail").focus();return}btn.disabled=true;msg.textContent="Mengirim email reset password...";try{const resetUrl=new URL("reset-password.html",location.href).href;const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:resetUrl});msg.textContent=error?"Gagal mengirim reset: "+error.message:"Email reset dikirim. Buka email terbaru, lalu klik tautannya."}catch(err){msg.textContent="Terjadi kesalahan: "+err.message}finally{btn.disabled=false}}
async function loadCats(){const {data,error}=await sb.from("categories").select("id,name").eq("active",true).order("sort_order");if(error){alert("Gagal memuat kategori: "+error.message);return}$("#category").innerHTML=(data||[]).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
let productCache=[];
function renderCategoryChips(){
 const host=$("#productCategoryChips");if(!host)return;
 const counts=new Map();
 productCache.forEach(p=>{const key=String(p.category_id||"");const name=p.categories?.name||"Lainnya";if(!counts.has(key))counts.set(key,{name,count:0});counts.get(key).count++});
 const selected=$("#productCategoryFilter")?.value||"";
 host.innerHTML='<button type="button" class="category-chip '+(!selected?'active':'')+'" data-category-chip="">Semua <b>'+productCache.length+'</b></button>'+[...counts.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name,"id")).map(([id,c])=>'<button type="button" class="category-chip '+(selected===id?'active':'')+'" data-category-chip="'+esc(id)+'">'+esc(c.name)+' <b>'+c.count+'</b></button>').join("");
}
function renderProducts(){
 const host=$("#list");if(!host)return;
 const term=($("#productSearch")?.value||"").trim().toLowerCase();
 const category=$("#productCategoryFilter")?.value||"";
 const stockFilter=$("#productStockFilter")?.value||"";
 const sort=$("#productSort")?.value||"newest";
 const filtered=productCache.filter(p=>{
  const cat=p.categories?.name||"Hardware";
  const matchesText=!term||(String(p.name||"").toLowerCase().includes(term)||cat.toLowerCase().includes(term));
  const matchesCategory=!category||String(p.category_id)===category;
  const qty=Number(p.stock)||0;
  const matchesStock=!stockFilter||(stockFilter==="available"&&qty>3)||(stockFilter==="low"&&qty>0&&qty<=3)||(stockFilter==="empty"&&qty===0);
  return matchesText&&matchesCategory&&matchesStock;
 });
 filtered.sort((a,b)=>{
  if(sort==="name")return String(a.name||"").localeCompare(String(b.name||""),"id");
  if(sort==="price-low")return Number(a.price)-Number(b.price);
  if(sort==="price-high")return Number(b.price)-Number(a.price);
  if(sort==="stock-low")return Number(a.stock)-Number(b.stock);
  if(sort==="stock-high")return Number(b.stock)-Number(a.stock);
  return new Date(b.created_at||0)-new Date(a.created_at||0);
 });
 const meta=$("#productResultMeta");if(meta)meta.textContent="Menampilkan "+filtered.length+" dari "+productCache.length+" produk · "+new Set(filtered.map(p=>String(p.category_id))).size+" kategori";
 renderCategoryChips();
 if(!filtered.length){host.innerHTML='<div class="empty">Tidak ada barang yang cocok. Coba hapus filter atau gunakan kata kunci lain.</div>';return}
 const groups=new Map();
 filtered.forEach(p=>{const name=p.categories?.name||"Lainnya";if(!groups.has(name))groups.set(name,[]);groups.get(name).push(p)});
 host.innerHTML=[...groups.entries()].map(([name,items])=>{
  const total=items.reduce((n,p)=>n+(Number(p.stock)||0),0);
  return '<details class="inventory-category" open><summary><span><b>'+esc(name)+'</b><small>'+items.length+' produk · '+total+' unit stok</small></span><i>'+items.length+' item⌄</i></summary><div class="inventory-category-items">'+items.map(p=>{
   const qty=Number(p.stock)||0,stockClass=qty===0?"stock-empty":qty<=3?"stock-low":"stock-good";
   const thumb=p.image_url?'<img class="inventory-thumb" src="'+esc(p.image_url)+'" alt="" loading="lazy">':'<div class="inventory-thumb inventory-thumb-empty">MR</div>';
   return '<article class="admin-item inventory-product">'+thumb+'<div class="inventory-product-main"><b>'+esc(p.name)+'</b><small>'+fmtAdmin(p.price)+' · '+esc(statusLabels[p.product_status||"ready"]||"READY")+'</small><div class="inventory-tags"><span class="'+stockClass+'">Stok '+qty+'</span><span class="mini '+(p.active?"on":"off")+'">'+(p.active?"TAMPIL":"DISEMBUNYIKAN")+'</span>'+(p.flash_sale?'<span class="inventory-promo">FLASH SALE</span>':"")+'</div></div><div class="admin-actions"><button class="btn dark smallbtn" type="button" onclick="editProduct(\''+esc(p.id)+'\')">✎ Edit</button><button class="btn gold smallbtn" type="button" onclick="deleteProduct(\''+esc(p.id)+'\')">Hapus</button></div></article>';
  }).join("")+'</div></details>';
 }).join("");
}

async function loadProducts(){
 const {data,error}=await sb.from("products").select("*,categories(name)").order("created_at",{ascending:false});
 if(error){$("#list").innerHTML='<div class="empty">'+esc(error.message)+'</div>';return}
 productCache=data||[];
 $("#pCount").textContent=productCache.length;
 $("#sCount").textContent=productCache.reduce((sum,p)=>sum+Number(p.stock||0),0);
 $("#fCount").textContent=productCache.filter(p=>p.flash_sale).length;
 const filter=$("#productCategoryFilter");
 if(filter){const current=filter.value;const cats=[...new Map(productCache.map(p=>[String(p.category_id),{id:p.category_id,name:p.categories?.name||"Lainnya"}])).values()].sort((a,b)=>a.name.localeCompare(b.name,"id"));filter.innerHTML='<option value="">Semua kategori</option>'+cats.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join("");filter.value=current}
 renderProducts();
}
$("#productSearch")?.addEventListener("input",renderProducts);
$("#productCategoryFilter")?.addEventListener("change",renderProducts);
$("#productStockFilter")?.addEventListener("change",renderProducts);
$("#productSort")?.addEventListener("change",renderProducts);
$("#productCategoryChips")?.addEventListener("click",e=>{const chip=e.target.closest("[data-category-chip]");if(!chip)return;$("#productCategoryFilter").value=chip.dataset.categoryChip||"";renderProducts();});
$("#refreshProducts")?.addEventListener("click",loadProducts);
function esc(s){return String(s??"").replace(/[&<>'"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[m]))}
function resetForm(){editingId=null;$("#formTitle").textContent="Tambah Produk";$("#saveBtn").textContent="+ Simpan Produk";$("#cancelBtn").style.display="none";$("#form").reset();$("#active").checked=true;$("#status").value="ready"}
async function editProduct(id){const {data,error}=await sb.from("products").select("*").eq("id",id).single();if(error){alert(error.message);return}editingId=id;$("#formTitle").textContent="Edit Produk";$("#saveBtn").textContent="Simpan Perubahan";$("#cancelBtn").style.display="inline-flex";const hasPromo=Number(data.old_price)>0;const normalPrice=hasPromo?Math.max(Number(data.price),Number(data.old_price)):Number(data.price);const promoPrice=hasPromo?Math.min(Number(data.price),Number(data.old_price)):"";$("#name").value=data.name??"";$("#price").value=normalPrice;$("#promo").value=promoPrice;$("#stock").value=data.stock??"";$("#image").value=data.image_url??"";$("#category").value=data.category_id;$("#flash").checked=!!data.flash_sale;$("#active").checked=data.active!==false;$("#status").value=data.product_status||"ready";$("#start").value=data.promo_start?new Date(data.promo_start).toISOString().slice(0,16):"";$("#end").value=data.promo_end?new Date(data.promo_end).toISOString().slice(0,16):"";window.scrollTo({top:0,behavior:"smooth"})}
async function deleteProduct(id){if(!confirm("Hapus produk ini? Data produk akan dihapus dari katalog."))return;const {error}=await sb.from("products").delete().eq("id",id);if(error)alert(error.message);else{if(editingId===id)resetForm();await loadProducts()}}
$("#form").addEventListener("submit",async e=>{e.preventDefault();const start=$("#start").value?new Date($("#start").value).toISOString():null,end=$("#end").value?new Date($("#end").value).toISOString():null;const normalPrice=Number($("#price").value),promoInput=Number($("#promo").value)||0;if(promoInput>0&&promoInput>=normalPrice){alert("Harga promo harus lebih rendah dari harga normal.");return}const hasPromo=promoInput>0;const product={name:$("#name").value.trim(),price:hasPromo?promoInput:normalPrice,old_price:hasPromo?normalPrice:null,stock:+$("#stock").value,category_id:$("#category").value,image_url:$("#image").value.trim()||null,flash_sale:$("#flash").checked&&hasPromo,promo_start:start,promo_end:end,active:$("#active").checked,product_status:$("#status").value};if(product.flash_sale&&(!start||!end||new Date(end)<=new Date(start))){alert("Tanggal Flash Sale belum benar.");return}if(product.stock<=0&&product.product_status==="ready")product.product_status="sold";const query=editingId?sb.from("products").update(product).eq("id",editingId):sb.from("products").insert(product);const {error}=await query;if(error)alert("Gagal menyimpan produk: "+error.message);else{alert(editingId?"Perubahan tersimpan ✓":"Produk tersimpan ✓");resetForm();await loadProducts()}});
$("#cancelBtn").onclick=resetForm;
init();

const orderStatusLabel={pending:"MENUNGGU KONFIRMASI",confirmed:"DIKONFIRMASI",processing:"DIPROSES",shipped:"DIKIRIM",completed:"SELESAI",cancelled:"DIBATALKAN"};
const paymentStatusLabel={unpaid:"BELUM DIBAYAR",pending:"MENUNGGU PEMBAYARAN",paid:"LUNAS",refunded:"DIREFUND"};
async function loadOrders(){
 const host=$("#ordersList");if(!host)return;
 host.innerHTML='<div class="empty">Menghubungi database pesanan...</div>';
 try{
  const {data:orders,error}=await withAdminTimeout(sb.from("orders").select("id,order_number,customer_name,customer_phone,customer_note,status,payment_status,total,created_at").order("created_at",{ascending:false}).limit(100), "Permintaan tabel orders");
  if(error)throw error;
  if(!orders?.length){host.innerHTML='<div class="empty">Belum ada pesanan masuk.</div>';return}
  const ids=orders.map(o=>o.id);
  const {data:items,error:itemError}=await withAdminTimeout(sb.from("order_items").select("id,order_id,product_name,unit_price,quantity,line_total").in("order_id",ids), "Permintaan tabel order_items");
  if(itemError)throw itemError;
  const itemIds=(items||[]).map(i=>i.id);
  let warranties=[],warrantyReady=true;
  if(itemIds.length){
   const {data:warrantyData,error:warrantyError}=await withAdminTimeout(sb.from("warranties").select("id,order_item_id,warranty_months,serial_number,start_date,end_date,status").in("order_item_id",itemIds),"Permintaan data garansi");
   if(warrantyError){warrantyReady=false;console.warn("Data garansi belum tersedia:",warrantyError.message)}
   else warranties=warrantyData||[];
  }
  const warrantyByItem=Object.fromEntries(warranties.map(w=>[String(w.order_item_id),w]));
  const byOrder={};
  (items||[]).forEach(item=>(byOrder[item.order_id]??=[]).push(item));
  host.innerHTML=orders.map(o=>{
   const warrantyAllowed=["confirmed","processing","shipped","completed"].includes(o.status);
  const lines=(byOrder[o.id]||[]).map(i=>{
    const w=warrantyByItem[String(i.id)];
    const warrantyState=w?(w.status==="active"?"Aktif sampai "+(w.end_date||"—"):w.status==="void"?"Tanpa garansi":w.status):"Belum diatur";
    const warrantyLock=warrantyAllowed?"":' disabled title="Garansi hanya bisa dicatat setelah pesanan dikonfirmasi"';
    return '<div class="order-line order-line-warranty"><span>'+esc(i.product_name)+' × '+i.quantity+'</span><b>'+fmtAdmin(i.line_total)+'</b><div class="warranty-controls"><small>Garansi: '+esc(warrantyState)+(warrantyAllowed?"":' · Menunggu pesanan dikonfirmasi')+'</small><label>Bulan<input type="number" min="0" max="120" step="1" data-warranty-months="'+esc(i.id)+'" value="'+(w?Number(w.warranty_months):0)+'"'+warrantyLock+'></label><label>Serial (opsional)<input type="text" maxlength="120" data-warranty-serial="'+esc(i.id)+'" value="'+esc(w?.serial_number||"")+'"'+warrantyLock+'></label><button type="button" class="btn dark smallbtn" data-warranty-save="'+esc(i.id)+'"'+warrantyLock+'>Simpan garansi</button></div></div>';
   }).join("");
   const date=new Date(o.created_at).toLocaleString("id-ID");
   const actions=o.status==="pending"?'<button class="btn gold smallbtn" data-order-confirm="'+esc(o.id)+'">Konfirmasi & potong stok</button><button class="btn dark smallbtn" data-order-cancel="'+esc(o.id)+'">Batalkan</button>':(o.status==="confirmed"||o.status==="processing")?'<button class="btn dark smallbtn" data-order-cancel="'+esc(o.id)+'">Batalkan & kembalikan stok</button>':"";
   const workflow=o.status==="cancelled"?"":'<div class="order-workflow"><label>Status<select data-order-status="'+esc(o.id)+'" '+(o.status==="pending"?"disabled":"")+'>'+["pending","confirmed","processing","shipped","completed"].map(v=>'<option value="'+v+'" '+(o.status===v?"selected":"")+'>'+esc(orderStatusLabel[v])+'</option>').join("")+'</select></label><label>Pembayaran<select data-payment-status="'+esc(o.id)+'">'+["unpaid","pending","paid","refunded"].map(v=>'<option value="'+v+'" '+(o.payment_status===v?"selected":"")+'>'+esc(paymentStatusLabel[v])+'</option>').join("")+'</select></label><button type="button" class="btn gold smallbtn" data-order-update="'+esc(o.id)+'">Simpan status</button></div>';
   const phone=String(o.customer_phone||"").replace(/[^0-9]/g,"");
   return '<article class="order-card"><div class="order-top"><div><b>'+esc(o.order_number)+'</b><small>'+esc(o.customer_name)+' • '+esc(o.customer_phone)+'</small><small>'+esc(date)+'</small></div><span class="order-state">'+esc(orderStatusLabel[o.status]||o.status)+'</span></div><div class="order-lines">'+lines+'</div><div class="order-bottom"><span>Pembayaran: '+esc(o.payment_status)+'</span><strong>'+fmtAdmin(o.total)+'</strong></div>'+(o.customer_note?'<p class="order-note">Catatan: '+esc(o.customer_note)+'</p>':"")+'<div class="order-actions">'+actions+'<a href="https://wa.me/'+phone+'?text='+encodeURIComponent("Halo "+o.customer_name+", terkait pesanan "+o.order_number+" dari MR ALL IN.")+'" target="_blank" rel="noopener" class="btn dark smallbtn">WhatsApp pelanggan ↗</a></div>'+workflow+'</article>';
  }).join("");
 }catch(err){
  host.innerHTML='<div class="empty">Gagal memuat pesanan: '+esc(err?.message||"Kesalahan tidak diketahui")+'. Periksa izin tabel orders dan order_items.</div>';
 }
}
$("#refreshOrders")?.addEventListener("click",loadOrders);
document.addEventListener("click",async e=>{
 const warrantyBtn=e.target.closest("[data-warranty-save]");
 if(warrantyBtn){
  const id=warrantyBtn.dataset.warrantySave;
  const months=Number(document.querySelector('[data-warranty-months="'+CSS.escape(id)+'"]').value);
  const serial=document.querySelector('[data-warranty-serial="'+CSS.escape(id)+'"]').value.trim();
  if(!Number.isInteger(months)||months<0||months>120){alert("Garansi harus 0 sampai 120 bulan.");return}
  warrantyBtn.disabled=true;
  const {error}=await sb.rpc("mr_all_admin_save_warranty",{p_order_item_id:Number(id),p_warranty_months:months,p_serial_number:serial||null,p_start_date:new Date().toISOString().slice(0,10),p_note:null});
  if(error)alert("Gagal menyimpan garansi: "+error.message);else alert("Data garansi tersimpan.");
  await loadOrders();return;
 }
 const updateBtn=e.target.closest("[data-order-update]");
 if(updateBtn){
  const id=updateBtn.dataset.orderUpdate;
  const status=document.querySelector('[data-order-status="'+CSS.escape(id)+'"]').value;
  const payment=document.querySelector('[data-payment-status="'+CSS.escape(id)+'"]').value;
  updateBtn.disabled=true;
  const {error}=await sb.rpc("mr_all_admin_update_order",{p_order_id:id,p_status:status,p_payment_status:payment});
  if(error)alert("Gagal memperbarui pesanan: "+error.message);else alert("Status pesanan dan pembayaran diperbarui.");
  await loadOrders();return;
 }
 const confirmBtn=e.target.closest("[data-order-confirm]");
 if(confirmBtn){
  if(!confirm("Konfirmasi pesanan ini? Stok setiap produk akan langsung berkurang."))return;
  confirmBtn.disabled=true;
  const {error}=await sb.rpc("mr_all_confirm_order",{p_order_id:confirmBtn.dataset.orderConfirm});
  if(error)alert("Gagal mengonfirmasi: "+error.message);else alert("Pesanan dikonfirmasi dan stok diperbarui.");
  await loadOrders();await loadProducts();return;
 }
 const cancelBtn=e.target.closest("[data-order-cancel]");
 if(cancelBtn){
  const reason=prompt("Alasan pembatalan (opsional):","Dibatalkan oleh admin");
  if(reason===null)return;
  cancelBtn.disabled=true;
  const {error}=await sb.rpc("mr_all_cancel_order",{p_order_id:cancelBtn.dataset.orderCancel,p_reason:reason});
  if(error)alert("Gagal membatalkan: "+error.message);else alert("Pesanan dibatalkan. Jika stok sudah dipotong, stok telah dikembalikan.");
  await loadOrders();await loadProducts();
 }
});


let editingCampaignId=null;
function campaignVal(id){return document.getElementById(id).value}
function campaignDate(id){const v=campaignVal(id);return v?new Date(v).toISOString():null}
function resetCampaignForm(){editingCampaignId=null;$("#campaignForm").reset();$("#campaignActive").checked=true;$("#campaignSort").value=100;$("#campaignCta").value="Tanya via WhatsApp";$("#campaignSave").textContent="Simpan Campaign";$("#campaignCancel").hidden=true}
async function loadCampaigns(){
 const host=$("#campaignList");if(!host)return;
 const {data,error}=await sb.from("mr_all_campaigns").select("*").order("sort_order").order("created_at",{ascending:false});
 if(error){host.innerHTML='<div class="empty">Gagal memuat campaign: '+esc(error.message)+'. Jalankan SQL migration mr_all_campaigns_setup.sql terlebih dahulu.</div>';return}
 host.innerHTML=(data||[]).length?(data||[]).map(x=>'<div class="admin-item"><div><b>'+esc(x.title)+'</b><small>'+esc(x.campaign_type)+' · '+(x.active?'AKTIF':'NONAKTIF')+' · '+esc(x.badge||'Tanpa label')+'</small></div><div class="admin-actions"><button class="btn dark smallbtn" type="button" data-campaign-edit="'+esc(x.id)+'">Edit</button><button class="btn gold smallbtn" type="button" data-campaign-delete="'+esc(x.id)+'">Hapus</button></div></div>').join(""):'<div class="empty">Belum ada campaign. Tambahkan promo pertama.</div>';
}
$("#campaignForm")?.addEventListener("submit",async e=>{
 e.preventDefault();
 const start=campaignDate("campaignStart"),end=campaignDate("campaignEnd");
 if(start&&end&&new Date(end)<=new Date(start)){alert("Waktu berakhir harus setelah waktu mulai.");return}
 const payload={title:campaignVal("campaignTitle").trim(),subtitle:campaignVal("campaignSubtitle").trim()||null,description:campaignVal("campaignDescription").trim()||null,campaign_type:campaignVal("campaignType"),badge:campaignVal("campaignBadge").trim()||null,image_url:campaignVal("campaignImage").trim()||null,cta_label:campaignVal("campaignCta").trim()||"Tanya via WhatsApp",whatsapp_message:campaignVal("campaignMessage").trim()||null,starts_at:start,ends_at:end,active:$("#campaignActive").checked,sort_order:Number(campaignVal("campaignSort"))||100,updated_at:new Date().toISOString()};
 const q=editingCampaignId?sb.from("mr_all_campaigns").update(payload).eq("id",editingCampaignId):sb.from("mr_all_campaigns").insert(payload);
 const {error}=await q;if(error){alert("Gagal menyimpan campaign: "+error.message);return}
 alert("Campaign tersimpan.");resetCampaignForm();await loadCampaigns();
});
$("#campaignCancel")?.addEventListener("click",resetCampaignForm);
$("#refreshCampaigns")?.addEventListener("click",loadCampaigns);
document.addEventListener("click",async e=>{
 const edit=e.target.closest("[data-campaign-edit]");
 if(edit){const {data,error}=await sb.from("mr_all_campaigns").select("*").eq("id",edit.dataset.campaignEdit).single();if(error){alert(error.message);return}
 editingCampaignId=data.id;$("#campaignTitle").value=data.title||"";$("#campaignSubtitle").value=data.subtitle||"";$("#campaignType").value=data.campaign_type||"campaign";$("#campaignBadge").value=data.badge||"";$("#campaignImage").value=data.image_url||"";$("#campaignCta").value=data.cta_label||"Tanya via WhatsApp";$("#campaignDescription").value=data.description||"";$("#campaignMessage").value=data.whatsapp_message||"";$("#campaignStart").value=data.starts_at?new Date(data.starts_at).toISOString().slice(0,16):"";$("#campaignEnd").value=data.ends_at?new Date(data.ends_at).toISOString().slice(0,16):"";$("#campaignActive").checked=!!data.active;$("#campaignSort").value=data.sort_order??100;$("#campaignSave").textContent="Simpan Perubahan";$("#campaignCancel").hidden=false;$("#campaignPanel").scrollIntoView({behavior:"smooth"});return;}
 const del=e.target.closest("[data-campaign-delete]");
 if(del){if(!confirm("Hapus campaign ini?"))return;const {error}=await sb.from("mr_all_campaigns").delete().eq("id",del.dataset.campaignDelete);if(error)alert("Gagal menghapus: "+error.message);else await loadCampaigns();}
});


const manualMethodLabels={qris_shopee:"QRIS Shopee",qris_dana:"QRIS DANA Bisnis",bca_transfer:"Transfer BCA"};
async function loadManualPayments(){
 const host=$("#manualPaymentsList");if(!host)return;
 host.innerHTML='<div class="empty">Memuat bukti pembayaran...</div>';
 try{
  const {data:payments,error}=await withAdminTimeout(sb.from("manual_order_payments").select("*").order("created_at",{ascending:false}).limit(100),"Permintaan pembayaran manual");
  if(error)throw error;
  if(!payments?.length){host.innerHTML='<div class="empty">Belum ada bukti pembayaran masuk.</div>';return}
  const orderIds=[...new Set(payments.map(p=>p.order_id))];
  const {data:orders,error:orderError}=await sb.from("orders").select("id,order_number,customer_name,customer_phone").in("id",orderIds);
  if(orderError)throw orderError;
  const orderMap=Object.fromEntries((orders||[]).map(o=>[o.id,o]));
  const rows=await Promise.all(payments.map(async p=>{
   const {data:link,error:linkError}=await sb.storage.from("mr-all-payment-proofs").createSignedUrl(p.proof_path,300);
   const o=orderMap[p.order_id]||{};
   const status=p.status==="pending"?"MENUNGGU VERIFIKASI":p.status==="approved"?"DISETUJUI":"DITOLAK";
   return '<article class="order-card"><div class="order-top"><div><b>'+esc(o.order_number||p.order_id)+'</b><small>'+esc(o.customer_name||"")+' • '+esc(o.customer_phone||"")+'</small><small>'+esc(new Date(p.created_at).toLocaleString("id-ID"))+'</small></div><span class="order-state">'+status+'</span></div><div class="order-bottom"><span>'+esc(manualMethodLabels[p.method]||p.method)+' · Subtotal '+fmtAdmin(p.subtotal)+' · Admin '+fmtAdmin(p.admin_fee)+'</span><strong>'+fmtAdmin(p.amount_due)+'</strong></div>'+(linkError?'<p class="danger">Bukti tidak dapat dibuka: '+esc(linkError.message)+'</p>':'<p><a class="btn dark smallbtn" href="'+esc(link.signedUrl)+'" target="_blank" rel="noopener">Lihat bukti pembayaran ↗</a></p>')+(p.status==="pending"?'<div class="order-actions"><button type="button" class="btn gold smallbtn" data-manual-approve="'+esc(p.id)+'">Setujui — sudah dicek</button><button type="button" class="btn dark smallbtn" data-manual-reject="'+esc(p.id)+'">Tolak bukti</button></div>':'<small>Ditinjau: '+esc(p.reviewed_at?new Date(p.reviewed_at).toLocaleString("id-ID"):"—")+' · '+esc(p.review_note||"Tanpa catatan")+'</small>')+'</article>';
  }));
  host.innerHTML=rows.join("");
 }catch(err){host.innerHTML='<div class="empty">Gagal memuat pembayaran: '+esc(err.message||"Kesalahan tidak diketahui")+'. Pastikan SQL manual_payment_setup.sql sudah dijalankan.</div>'}
}
$("#refreshManualPayments")?.addEventListener("click",loadManualPayments);
document.addEventListener("click",async e=>{
 const approve=e.target.closest("[data-manual-approve]");
 const reject=e.target.closest("[data-manual-reject]");
 const btn=approve||reject;if(!btn)return;
 const isApprove=!!approve;
 const note=isApprove?"Diverifikasi admin melalui riwayat transaksi merchant/mutasi bank.":(prompt("Alasan menolak bukti pembayaran:","Bukti tidak sesuai / transaksi belum masuk")||"Bukti pembayaran ditolak.");
 if(!isApprove&&!note.trim())return;
 if(isApprove&&!confirm("Pastikan transaksi benar-benar masuk di aplikasi merchant/mutasi BCA. Setujui pembayaran ini?"))return;
 btn.disabled=true;
 const {error}=await sb.rpc("mr_all_admin_review_manual_payment",{p_payment_id:btn.dataset.manualApprove||btn.dataset.manualReject,p_approve:isApprove,p_note:note});
 if(error)alert("Gagal meninjau pembayaran: "+error.message);
 else alert(isApprove?"Pembayaran disetujui dan status pesanan menjadi LUNAS.":"Bukti ditolak; pelanggan perlu menghubungi admin untuk pengiriman ulang.");
 await loadManualPayments();await loadOrders();
});
