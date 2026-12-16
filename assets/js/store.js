let all=[],activeCat="",cart={};
const MR_ALL_WA="6287713538205";
const fmt=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const flash=p=>p.flash_sale&&p.promo_start&&p.promo_end&&new Date(p.promo_start)<=new Date()&&new Date(p.promo_end)>new Date()&&Number(p.old_price)>Number(p.price)&&Number(p.price)>0;
const statusInfo=p=>({ready:["READY","ready"],ordered:["🟡 SUDAH DIPESAN","ordered"],processing:["🔵 SEDANG DIPROSES","processing"],shipped:["🚚 SEDANG DIKIRIM","shipped"],sold:["✓ TERJUAL","sold"]}[p.product_status||"ready"]||["READY","ready"]);
function wa(p,price){return "https://wa.me/"+MR_ALL_WA+"?text="+encodeURIComponent(`Halo MR ALL IN, saya tertarik ${p.name} — ${fmt(price)}. Masih tersedia?`)}
function productKind(p){const s=((p.category||"")+" "+(p.name||"")).toLowerCase();if(/ssd|nvme|m\.2/.test(s))return "ssd";if(/hdd|hard.?disk|hardisk/.test(s))return "hdd";if(/ram|memory|sodimm|ddr[345]/.test(s))return "ram";if(/laptop|notebook|thinkpad|pavilion|vivobook|latitude|ideapad/.test(s))return "laptop";if(/vga|gpu|geforce|\brtx\b|\bgtx\b|radeon|graphics card/.test(s))return "gpu";if(/motherboard|mother board|mainboard|mobo/.test(s))return "motherboard";if(/processor|\bcpu\b|ryzen|core i[3579]|xeon/.test(s))return "cpu";if(/monitor|display|led.?monitor/.test(s))return "monitor";if(/keyboard|mouse|mousepad|headset/.test(s))return "peripheral";if(/\bpc\b|komputer|desktop|workstation/.test(s))return "pc";return "hardware"}
function productSpecs(p){const s=String(p.name||"")+" "+String(p.category||"");const found=[];const add=v=>{if(v&&!found.includes(v))found.push(v)};const cap=s.match(/\b\d+(?:[.,]\d+)?\s?(?:TB|GB)\b/i);if(cap)add(cap[0].replace(/\s+/g,"").toUpperCase());const ddr=s.match(/\bDDR[345]\b/i);if(ddr)add(ddr[0].toUpperCase());if(/NVMe/i.test(s))add("NVMe");if(/SATA/i.test(s))add("SATA");const cpu=s.match(/\b(?:Core\s?i[3579]|i[3579]|Ryzen\s?[3579])\s?(?:Gen\s?\d+)?\b/i);if(cpu)add(cpu[0].replace(/\s+/g," ").trim());return found.slice(0,4)}
function productVisual(p){const k=productKind(p);const art={hdd:'<rect x="31" y="18" width="98" height="104" rx="13"/><circle cx="80" cy="66" r="31"/><circle cx="80" cy="66" r="7"/><path d="M80 66 104 43M43 104h74"/>',ssd:'<rect x="20" y="48" width="122" height="42" rx="8"/><rect x="31" y="57" width="30" height="24" rx="3"/><rect x="68" y="57" width="30" height="24" rx="3"/><path d="M112 48v-8m10 8v-8M31 90v9m12-9v9m12-9v9"/>',ram:'<rect x="19" y="48" width="124" height="48" rx="7"/><rect x="30" y="57" width="21" height="28" rx="3"/><rect x="57" y="57" width="21" height="28" rx="3"/><rect x="84" y="57" width="21" height="28" rx="3"/><rect x="111" y="57" width="21" height="28" rx="3"/><path d="M31 96v9m12-9v9m12-9v9m12-9v9m12-9v9m12-9v9m12-9v9m12-9v9"/>',laptop:'<rect x="35" y="25" width="90" height="67" rx="7"/><path d="M22 101h116l-10 12H32zM43 34h74v48H43z"/>',gpu:'<rect x="18" y="38" width="126" height="68" rx="9"/><circle cx="61" cy="72" r="23"/><circle cx="105" cy="72" r="23"/><circle cx="61" cy="72" r="6"/><circle cx="105" cy="72" r="6"/><path d="M144 55h8v34h-8"/>',motherboard:'<rect x="29" y="17" width="103" height="108" rx="7"/><rect x="54" y="42" width="45" height="45" rx="5"/><path d="M107 30h14v14h-14zM108 97h14v14h-14zM39 99h10v16H39zM99 49h23M99 58h23M99 67h23"/>',cpu:'<rect x="42" y="29" width="76" height="76" rx="9"/><rect x="56" y="43" width="48" height="48" rx="5"/><path d="M55 18v11m17-11v11m17-11v11m17-11v11M55 105v11m17-11v11m17-11v11m17-11v11M31 45h11m-11 18h11m-11 18h11m76-36h11m-11 18h11m-11 18h11"/>',monitor:'<rect x="24" y="22" width="126" height="78" rx="8"/><path d="M87 100v18m-27 5h54M33 31h108v60H33z"/>',peripheral:'<rect x="53" y="18" width="53" height="94" rx="24"/><path d="M79 19v27m-26-8h53M66 61h27M79 112v10m-9 0h18"/>',pc:'<rect x="43" y="14" width="81" height="118" rx="10"/><path d="M58 28h51v62H58z"/><circle cx="83" cy="105" r="5"/><path d="M65 40h37m-37 10h37m-37 10h37"/>',hardware:'<rect x="29" y="24" width="102" height="94" rx="12"/><circle cx="80" cy="70" r="27"/><path d="M80 43v54M53 70h54M61 51l38 38m0-38L61 89"/>'};return '<div class="product-placeholder kind-'+k+'"><span class="placeholder-glow"></span><svg viewBox="0 0 160 145" role="img" aria-label="Ilustrasi '+k+'"><g stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="rgba(39,217,255,.08)">'+art[k]+'</g></svg><small>MR ALL IN • '+k.toUpperCase()+'</small></div>'}
function safeImageUrl(value){try{const u=new URL(String(value||""),location.href);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
function card(p){
 const sale=flash(p),price=Number(p.price),old=sale?Number(p.old_price):0,d=sale&&old?Math.max(0,Math.round((1-price/old)*100)):0,si=statusInfo(p),visual=productVisual(p),specs=productSpecs(p),available=Number(p.stock)>0&&(p.product_status||"ready")==="ready",imageUrl=safeImageUrl(p.image_url);
 const photo=imageUrl?'<img loading="lazy" src="'+safeText(imageUrl)+'" alt="'+safeText(p.name)+'" onerror="this.hidden=true;this.nextElementSibling.hidden=false"> ':"";
 return '<article class="card"><a class="product-pic" href="#produk"><div class="shine"></div>'+photo+'<div class="product-fallback" '+(imageUrl?"hidden":"")+'>'+visual+'</div>'+(sale?'<span class="sale">-'+d+'%</span>':"")+'<span class="stockbadge status-'+si[1]+'">'+safeText(si[0])+'</span></a><div class="cardbody"><small>'+safeText(p.category||"Hardware")+'</small><h3>'+safeText(p.name)+'</h3>'+(specs.length?'<div class="spec-tags">'+specs.map(x=>'<span>'+safeText(x)+'</span>').join("")+'</div>':"")+'<div class="price">'+fmt(price)+'</div>'+(sale?'<del>'+fmt(old)+'</del>':"")+'<div class="stockline"><span>'+(available?"● Stok tersedia":"● Tidak tersedia untuk checkout")+'</span>'+(available?'<b>'+Number(p.stock)+' unit</b>':"")+'</div><div class="product-actions"><button class="add-cart" type="button" data-cart-add="'+safeText(p.id)+'" '+(available?"":"disabled")+'>＋ Keranjang</button><a class="buy" target="_blank" rel="noopener" href="'+wa(p,price)+'">Tanya via WA <b>→</b></a></div></div></article>';
}
function safeText(s){return String(s??"").replace(/[&<>'"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[m]))}
function renderCart(){const entries=Object.values(cart);const count=entries.reduce((n,x)=>n+x.qty,0);document.querySelector("#cartCount").textContent=count;document.querySelector("#cartTotal").textContent=fmt(entries.reduce((n,x)=>n+x.qty*Number(x.product.price||0),0));document.querySelector("#cartCheckout").disabled=!entries.length;const host=document.querySelector("#cartItems");if(!entries.length){host.innerHTML='<p class="cart-empty">Keranjang masih kosong. Yuk pilih hardware!</p>';return}host.innerHTML=entries.map(({product:p,qty})=>'<article class="cart-row"><div class="cart-row-info"><b>'+safeText(p.name)+'</b><small>'+fmt(p.price)+' / unit</small></div><div class="cart-controls"><button type="button" data-cart-minus="'+safeText(p.id)+'" aria-label="Kurangi">−</button><b>'+qty+'</b><button type="button" data-cart-plus="'+safeText(p.id)+'" aria-label="Tambah">＋</button><button type="button" data-cart-remove="'+safeText(p.id)+'" class="cart-remove">Hapus</button></div><strong>'+fmt(Number(p.price)*qty)+'</strong></article>').join("")}
function addToCart(id){const p=all.find(x=>String(x.id)===String(id));if(!p||Number(p.stock)<=0||(p.product_status||"ready")!=="ready")return;const current=cart[id]?.qty||0;if(current>=Number(p.stock)){alert("Jumlah melebihi stok tersedia.");return}cart[id]={product:p,qty:current+1};renderCart();document.querySelector("#cartOpen").classList.add("cart-pulse");setTimeout(()=>document.querySelector("#cartOpen").classList.remove("cart-pulse"),350)}
function openCart(){document.querySelector("#cartOverlay").hidden=false;document.body.classList.add("cart-lock")}
function closeCart(){document.querySelector("#cartOverlay").hidden=true;document.body.classList.remove("cart-lock")}
document.addEventListener("click",e=>{const add=e.target.closest("[data-cart-add]");if(add){addToCart(add.dataset.cartAdd);return}const plus=e.target.closest("[data-cart-plus]");if(plus){addToCart(plus.dataset.cartPlus);return}const minus=e.target.closest("[data-cart-minus]");if(minus){const item=cart[minus.dataset.cartMinus];if(item){item.qty--;if(item.qty<=0)delete cart[minus.dataset.cartMinus];renderCart()}return}const remove=e.target.closest("[data-cart-remove]");if(remove){delete cart[remove.dataset.cartRemove];renderCart()}});
document.querySelector("#cartOpen").addEventListener("click",openCart);document.querySelector("#cartClose").addEventListener("click",closeCart);document.querySelector("#cartOverlay").addEventListener("click",e=>{if(e.target.id==="cartOverlay")closeCart()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeCart()});
document.querySelector("#checkoutForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const entries=Object.values(cart);
  if(!entries.length)return;
  const name=document.querySelector("#checkoutName").value.trim();
  const phone=document.querySelector("#checkoutPhone").value.trim();
  const note=document.querySelector("#checkoutNote").value.trim();
  const status=document.querySelector("#checkoutStatus");
  const button=document.querySelector("#cartCheckout");
  const result=document.querySelector("#checkoutResult");
  if(name.length<1||phone.length<6){status.textContent="Nama dan nomor WhatsApp wajib diisi.";return}
  button.disabled=true;button.textContent="Menyimpan pesanan...";status.textContent="Memeriksa harga dan stok di database...";
  result.hidden=true;
  try{
    const payload=entries.map(x=>({product_id:Number(x.product.id),quantity:x.qty}));
    const {data,error}=await sb.rpc("mr_all_create_order",{
      p_customer_name:name,p_customer_phone:phone,p_items:payload,p_customer_note:note||null,p_customer_email:null
    });
    if(error)throw error;
    const order=Array.isArray(data)?data[0]:data;
    if(!order?.order_number)throw new Error("Pesanan tersimpan tetapi nomor pesanan tidak terbaca. Hubungi admin.");
    status.textContent="Menyiapkan pembayaran langsung MR ALL...";
    const {data: prepared, error: prepareError}=await sb.rpc("mr_all_prepare_manual_payment",{
      p_order_number:order.order_number,p_customer_phone:phone
    });
    if(prepareError)throw new Error("Pesanan "+order.order_number+" sudah tersimpan, tetapi sesi pembayaran gagal disiapkan: "+prepareError.message+". Hubungi admin dan jangan checkout ulang.");
    const payment=Array.isArray(prepared)?prepared[0]:prepared;
    if(!payment?.upload_token)throw new Error("Sesi pembayaran tidak terbentuk. Hubungi admin dengan nomor pesanan "+order.order_number+".");
    const lines=entries.map((x,i)=>`${i+1}. ${x.product.name} — ${x.qty} x ${fmt(x.product.price)}`);
    const message="Halo MR ALL IN, saya sudah membuat pesanan "+order.order_number+".\\nNama: "+name+"\\nNo. WA: "+phone+"\\n\\n"+lines.join("\\n")+"\\n\\nSubtotal: "+fmt(order.order_total)+"\\nSaya akan mengirim bukti pembayaran melalui website.";
    const waUrl="https://wa.me/"+MR_ALL_WA+"?text="+encodeURIComponent(message);
    cart={};renderCart();document.querySelector("#checkoutForm").reset();
    result.innerHTML='<strong>Pesanan berhasil dibuat!</strong><p>Nomor pesanan: <b>'+safeText(order.order_number)+'</b></p><p>Subtotal: <b>'+fmt(payment.subtotal)+'</b></p><form id="manualPaymentForm" class="checkout-form"><label>Metode pembayaran<select id="manualPaymentMethod" required><option value="">Pilih metode pembayaran</option><option value="qris_shopee">QRIS Shopee</option><option value="qris_dana">QRIS DANA Bisnis</option><option value="bca_transfer">Transfer BCA</option></select></label><div id="manualPaymentDetails"></div><label>Upload bukti pembayaran (JPG/PNG/WebP, maks. 5 MB)<input id="manualPaymentProof" type="file" accept="image/jpeg,image/png,image/webp" required></label><button class="cart-checkout" type="submit">Kirim Bukti Pembayaran</button><p id="manualPaymentStatus" role="status" aria-live="polite"></p></form><p><a href="'+waUrl+'" target="_blank" rel="noopener">Kirim detail pesanan ke WhatsApp MR ALL IN ↗</a></p>';
    result.hidden=false;status.textContent="Pesanan tersimpan. Pilih metode pembayaran dan unggah bukti.";
    const methodSelect=document.querySelector("#manualPaymentMethod"),details=document.querySelector("#manualPaymentDetails");
    const qrisPayloads={qris_shopee:"00020101021126610016ID.CO.SHOPEE.WWW01189360091800242656350208242656350303UMI51440014ID.CO.QRIS.WWW0215ID10266465424680303UMI5204572253033605802ID5917MR ALL ELEKTRONIK6008SURABAYA61056028162070703A016304F1E0",qris_dana:"00020101021126570011ID.DANA.WWW011893600915319037733102091903773310303UMI51440014ID.CO.QRIS.WWW0215ID10254461349890303UMI5204573253033605802ID5924MR ALL STORE, Elektronik6013Kota Surabaya6105602856304191F"};
    const loadQr=()=>new Promise((resolve,reject)=>{
      if(window.QRCode){resolve();return}
      const sources=["https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js","https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"];
      const trySource=index=>{
        if(index>=sources.length){reject(new Error("Library QR tidak dapat dimuat. Coba transfer BCA atau muat ulang halaman."));return}
        const script=document.createElement("script");script.src=sources[index];
        script.onload=()=>window.QRCode?resolve():trySource(index+1);
        script.onerror=()=>{script.remove();trySource(index+1)};
        document.head.appendChild(script);
      };
      trySource(0);
    });
    methodSelect.addEventListener("change",async()=>{
      const method=methodSelect.value,fee=(method!=="bca_transfer"&&Number(payment.subtotal)>500000)?Math.round(Number(payment.subtotal)*0.02):0;
      const due=Number(payment.subtotal)+fee;
      if(!method){details.innerHTML="";return}
      if(method==="bca_transfer"){details.innerHTML='<div class="checkout-result"><b>Transfer BCA</b><p>Bank BCA<br>Nomor rekening: <b>1991800391</b><br>Atas nama: <b>Rafli Al Akbar Ridhoi</b></p></div>';}
      else{details.innerHTML='<div class="checkout-result"><b>'+ (method==="qris_shopee"?"QRIS Shopee":"QRIS DANA Bisnis")+'</b><p>Scan QR berikut menggunakan aplikasi pembayaran. Pastikan nominal sesuai.</p><div id="manualQr" style="background:#fff;padding:12px;display:inline-block;border-radius:10px"></div></div>';try{await loadQr();new QRCode(document.querySelector("#manualQr"),{text:qrisPayloads[method],width:220,height:220,correctLevel:QRCode.CorrectLevel.M});}catch(err){details.insertAdjacentHTML("beforeend",'<p>'+safeText(err.message)+'</p>')}}
      details.insertAdjacentHTML("beforeend",'<p>Subtotal: '+fmt(payment.subtotal)+'<br>Biaya admin: '+fmt(fee)+'<br><b>Total transfer: '+fmt(due)+'</b>'+(method==="bca_transfer"?"":"<br><small>Biaya admin QRIS 2% hanya untuk subtotal di atas Rp500.000.</small>")+'</p>');
    });
    document.querySelector("#manualPaymentForm").addEventListener("submit",async ev=>{
      ev.preventDefault();const submit=ev.submitter,method=methodSelect.value,file=document.querySelector("#manualPaymentProof").files[0],msg=document.querySelector("#manualPaymentStatus");
      if(!method||!file){msg.textContent="Pilih metode dan unggah bukti pembayaran.";return}
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){msg.textContent="File harus JPG/PNG/WebP dan maksimal 5 MB.";return}
      submit.disabled=true;msg.textContent="Mengunggah bukti pembayaran...";
      try{
        const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
        const path=payment.upload_token+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await sb.storage.from("mr-all-payment-proofs").upload(path,file,{contentType:file.type,upsert:false});
        if(uploadError)throw uploadError;
        const {data:submitted,error:submitError}=await sb.rpc("mr_all_submit_manual_payment",{p_upload_token:payment.upload_token,p_method:method,p_proof_path:path});
        if(submitError)throw submitError;
        const saved=Array.isArray(submitted)?submitted[0]:submitted;
        msg.textContent="Bukti berhasil dikirim. Total tercatat "+fmt(saved.amount_due)+". Pembayaran menunggu verifikasi admin.";
        document.querySelector("#manualPaymentForm").querySelectorAll("input,select,button").forEach(el=>el.disabled=true);
      }catch(err){msg.textContent="Gagal mengirim bukti: "+(err.message||"Kesalahan tidak diketahui")+". Jangan membuat pesanan baru; hubungi admin jika bukti sudah terunggah." ;submit.disabled=false}
    });
  }catch(err){status.textContent="Gagal membuat pesanan: "+(err.message||"Terjadi kesalahan")}
  finally{button.textContent="Buat Pesanan ↗";button.disabled=Object.keys(cart).length===0}
});renderCart();
async function load(){const params=new URLSearchParams(location.search);const initialQuery=params.get("q");if(initialQuery)document.querySelector("#search").value=initialQuery;const {data,error}=await sb.from("products").select("*,categories(name)").eq("active",true).order("created_at",{ascending:false});if(error){document.querySelector("#products").innerHTML=`<div class="empty">Gagal memuat produk: ${error.message}</div>`;return}all=(data||[]).map(p=>{const legacy=Number(p.old_price)>0&&Number(p.old_price)<Number(p.price);return {...p,...(legacy?{price:p.old_price,old_price:p.price}:{}),category:p.categories?.name||"Hardware"};});renderCats();if(params.get("category")){const target=all.find(p=>p.category.toLowerCase()===params.get("category").toLowerCase());if(target)setCategory(target.category)}render();document.querySelector("#waHero").href="https://wa.me/"+MR_ALL_WA+"?text="+encodeURIComponent("Halo MR ALL IN, saya mau konsultasi hardware.");}
function setCategory(category){activeCat=category;document.querySelectorAll("#catBar [data-c]").forEach(b=>b.classList.toggle("active",b.dataset.c===category));render()}
function renderCats(){
 const cats=[...new Set(all.map(p=>p.category))];
 document.querySelector("#catBar").innerHTML='<button class="cat active" data-c="">Semua</button>'+cats.map(c=>'<button class="cat" data-c="'+safeText(c)+'">'+safeText(c)+'</button>').join("");
 document.querySelector("#categoryCards").innerHTML=cats.map(c=>{
  const s=String(c).toLowerCase(),icon=s.includes("ssd")?"▰":s.includes("hdd")||s.includes("hard")?"◉":s.includes("ram")?"▥":s.includes("vga")||s.includes("gpu")?"▧":s.includes("laptop")?"▰":s.includes("mother")?"▦":s.includes("pc")||s.includes("komputer")?"▣":"⌘";
  return '<button class="category-card" type="button" data-category="'+safeText(c)+'"><span class="category-icon">'+icon+'</span><b>'+safeText(c)+'</b><small>'+all.filter(p=>p.category===c).length+' produk</small><i class="category-arrow">↗</i></button>';
 }).join("");
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(b){setCategory(b.dataset.c);return}const c=e.target.closest("[data-category]");if(c){setCategory(c.dataset.category);document.querySelector("#produk").scrollIntoView({behavior:"smooth"});}});

function render(){
 const query=(document.querySelector("#search")?.value||"").trim().toLowerCase();
 const filtered=all.filter(p=>(!activeCat||p.category===activeCat)&&(!query||[p.name,p.category,p.description].some(v=>String(v||"").toLowerCase().includes(query))));
 const productHost=document.querySelector("#products");
 const flashHost=document.querySelector("#flash");
 const count=document.querySelector("#resultCount");
 if(count)count.textContent=filtered.length+" produk";
 if(productHost)productHost.innerHTML=filtered.length?filtered.map(card).join(""):'<div class="empty">Produk tidak ditemukan.</div>';
 const promos=all.filter(flash);
 if(flashHost)flashHost.innerHTML=promos.length?promos.map(card).join(""):'<div class="empty">Belum ada produk Flash Sale saat ini.</div>';
 tick(promos);
}
function tick(fs){if(!fs.length){document.querySelector("#countdown").textContent="SIAPKAN PROMO";return}const end=new Date(Math.min(...fs.map(x=>new Date(x.promo_end).getTime())));clearInterval(window._timer);window._timer=setInterval(()=>{let d=end-Date.now();if(d<=0){clearInterval(window._timer);load();return}let h=String(Math.floor(d/36e5)).padStart(2,"0"),m=String(Math.floor(d%36e5/6e4)).padStart(2,"0"),s=String(Math.floor(d%6e4/1e3)).padStart(2,"0");document.querySelector("#countdown").textContent=`${h}:${m}:${s}`},1000)}
document.querySelector("#search").addEventListener("input",render);load();

const trackForm=document.querySelector("#trackOrderForm");
trackForm?.addEventListener("submit",async e=>{
 e.preventDefault();
 const orderNumber=document.querySelector("#trackOrderNumber").value.trim();
 const phone=document.querySelector("#trackOrderPhone").value.trim();
 const status=document.querySelector("#trackOrderStatus");
 const result=document.querySelector("#trackOrderResult");
 const button=document.querySelector("#trackOrderButton");
 button.disabled=true;status.textContent="Memeriksa data pesanan...";result.hidden=true;result.innerHTML="";
 if(!orderNumber||phone.length<9){status.textContent="Isi nomor pesanan dan nomor WhatsApp yang valid.";button.disabled=false;return}
 try{
  const {data,error}=await sb.rpc("mr_all_track_order",{p_order_number:orderNumber,p_customer_phone:phone});
  if(error)throw error;
  const row=Array.isArray(data)?data[0]:data;
  if(!row){status.textContent="Pesanan tidak ditemukan. Pastikan nomor pesanan benar dan nomor WhatsApp sama dengan saat checkout (08..., +62..., atau 62...).";result.innerHTML="<p>Belum ada pesanan yang cocok. Periksa kembali kedua nomor, lalu coba lagi.</p>";result.hidden=false;return}
  const labels={pending:"Menunggu konfirmasi",confirmed:"Dikonfirmasi",processing:"Sedang diproses",shipped:"Sedang dikirim",completed:"Selesai",cancelled:"Dibatalkan"};
  const payment={unpaid:"Belum dibayar",pending:"Menunggu pembayaran",paid:"Sudah dibayar",refunded:"Dikembalikan"};
  const items=Array.isArray(row.items)?row.items:[];
  result.innerHTML='<strong>Pesanan '+safeText(row.order_number)+'</strong><p>Status: <b>'+safeText(labels[row.order_status]||row.order_status)+'</b></p><p>Pembayaran: '+safeText(payment[row.payment_status]||row.payment_status)+'</p><p>Total: <b>'+fmt(row.total)+'</b></p><p>Dibuat: '+safeText(new Date(row.created_at).toLocaleString("id-ID"))+'</p><div class="order-lines">'+items.map(x=>'<div class="order-line"><span>'+safeText(x.product_name)+' × '+Number(x.quantity||0)+'</span><b>'+fmt(x.line_total)+'</b></div>').join("")+'</div>';
  result.hidden=false;status.textContent="Status pesanan berhasil ditemukan.";
 }catch(err){status.textContent="Pelacakan gagal: "+(err.message||"Terjadi kesalahan koneksi/database");result.innerHTML="<p>Data belum bisa dimuat. Coba beberapa saat lagi. Jika masalah berlanjut, hubungi admin MR ALL IN.</p>";result.hidden=false}
 finally{button.disabled=false}
});

/* Customer Google sign-in. Guest checkout remains available. */
(function(){
 const button=document.querySelector("#customerAuthButton");
 if(!button)return;
 const setButton=(label,disabled)=>{button.textContent=label;button.disabled=!!disabled};
 function renderCustomerSession(session){
  const user=session?.user;
  if(user){
   const display=user.user_metadata?.full_name||user.user_metadata?.name||"Akun pelanggan";
   setButton("Keluar · "+String(display).slice(0,18),false);
   button.title=user.email||"Akun pelanggan";
   button.dataset.signedIn="true";
  }else{
   setButton("Masuk Google",false);
   button.title="Masuk menggunakan akun Google";
   button.dataset.signedIn="false";
  }
 }
 async function refreshCustomerAuth(){
  try{const {data,error}=await sb.auth.getSession();if(error)throw error;renderCustomerSession(data.session)}
  catch(err){setButton("Login belum tersedia",false);button.title=err.message||"Periksa konfigurasi Google OAuth"}
 }
 button.addEventListener("click",async function(){
  if(button.disabled)return;
  if(button.dataset.signedIn==="true"){
   if(!window.confirm("Keluar dari akun pelanggan?"))return;
   setButton("Keluar...",true);
   try{const {error}=await sb.auth.signOut();if(error)throw error;renderCustomerSession(null)}
   catch(err){setButton("Gagal keluar",false);button.title=err.message||"Gagal keluar"}
   return;
  }
  setButton("Menghubungkan Google...",true);
  try{
   const redirectTo=location.origin+location.pathname;
   const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo}});
   if(error)throw error;
  }catch(err){
   setButton("Masuk Google",false);
   button.title="Login gagal: "+(err.message||"Periksa konfigurasi Google OAuth");
   window.alert("Login Google belum berhasil. Pastikan provider Google dan URL redirect sudah diatur di Supabase.\n\n"+(err.message||"Terjadi kesalahan."));
  }
 });
 sb.auth.onAuthStateChange(function(_event,session){renderCustomerSession(session)});
 refreshCustomerAuth();
})();
