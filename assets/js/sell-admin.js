const sellStatusNames={new:"BARU",reviewing:"SEDANG DIPERIKSA",offered:"SUDAH DITAWARI",accepted:"DISETUJUI",rejected:"DITOLAK",received:"BARANG DITERIMA"};
const sellMoney=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
function sellEsc(v){return String(v??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]))}
function sellPhone(v){let n=String(v||"").replace(/\D/g,"");if(n.startsWith("0"))n="62"+n.slice(1);else if(n.startsWith("8"))n="62"+n;return n}
async function loadSellRequests(){
 const host=document.querySelector("#sellRequests");if(!host)return;
 host.innerHTML='<div class="empty">Memuat pengajuan...</div>';
 const {data,error}=await sb.from("sell_requests").select("*").order("created_at",{ascending:false});
 if(error){host.innerHTML='<div class="empty">Tidak bisa memuat pengajuan: '+sellEsc(error.message)+'. Pastikan SQL admin setup sudah dijalankan dan login memakai akun admin.</div>';return}
 if(!data?.length){host.innerHTML='<div class="empty">Belum ada pengajuan jual barang.</div>';return}
 host.innerHTML=data.map(r=>{
  const photos=Array.isArray(r.photo_urls)?r.photo_urls:[];
  return `<article class="sell-admin-card">
   <div class="sell-admin-head"><div><b>${sellEsc(r.item_name)}</b><small>${sellEsc(r.customer_name)} • ${sellEsc(r.customer_phone)} • ${new Date(r.created_at).toLocaleString("id-ID")}</small></div><span class="mini on">${sellEsc(sellStatusNames[r.status]||r.status)}</span></div>
   <div class="sell-admin-meta"><span>${sellEsc(r.category)}</span><span>${sellEsc(r.condition)}</span></div>
   <p>${sellEsc(r.description||"Tidak ada keterangan tambahan.")}</p>
   <div class="sell-admin-photos">${photos.map((u,i)=>`<a href="${sellEsc(u)}" target="_blank" rel="noopener"><img src="${sellEsc(u)}" alt="Foto barang ${i+1}" loading="lazy"></a>`).join("")}</div>
   <div class="sell-admin-controls">
    <label>Penawaran harga (Rp)<input type="number" min="0" step="1000" id="offer-${sellEsc(r.id)}" value="${r.offer_price??""}" placeholder="Contoh: 250000"></label>
    <label>Status<select id="status-${sellEsc(r.id)}">${Object.entries(sellStatusNames).map(([v,l])=>`<option value="${v}" ${r.status===v?"selected":""}>${l}</option>`).join("")}</select></label>
    <label class="sell-admin-note">Catatan admin<textarea id="note-${sellEsc(r.id)}" rows="2" placeholder="Catatan pengecekan / alasan penawaran...">${sellEsc(r.admin_note||"")}</textarea></label>
   </div>
   <div class="sell-admin-actions"><button class="btn gold smallbtn" type="button" onclick="saveSellRequest('${sellEsc(r.id)}')">Simpan perubahan</button><button class="btn dark smallbtn" type="button" onclick="sendSellOffer('${sellEsc(r.id)}','${sellEsc(r.customer_phone)}','${sellEsc(r.customer_name)}','${sellEsc(r.item_name)}')">Kirim penawaran via WhatsApp ↗</button></div>
  </article>`
 }).join("");
}
async function saveSellRequest(id){
 const offerRaw=document.querySelector("#offer-"+CSS.escape(id)).value;
 const status=document.querySelector("#status-"+CSS.escape(id)).value;
 const note=document.querySelector("#note-"+CSS.escape(id)).value.trim();
 const offer=offerRaw===""?null:Number(offerRaw);
 if(offer!==null&&(!Number.isFinite(offer)||offer<0)){alert("Harga penawaran tidak valid.");return}
 const patch={offer_price:offer,status,admin_note:note};
 const {error}=await sb.from("sell_requests").update(patch).eq("id",id);
 if(error){alert("Gagal menyimpan: "+error.message);return}
 alert("Perubahan pengajuan tersimpan.");await loadSellRequests();
}
async function sendSellOffer(id,phone,name,item){
 const offerRaw=document.querySelector("#offer-"+CSS.escape(id)).value;
 const offer=Number(offerRaw);
 if(!offerRaw||!Number.isFinite(offer)||offer<=0){alert("Isi harga penawaran terlebih dahulu.");return}
 const status=document.querySelector("#status-"+CSS.escape(id)).value;
 const note=document.querySelector("#note-"+CSS.escape(id)).value.trim();
 const {error}=await sb.from("sell_requests").update({offer_price:offer,status:"offered",admin_note:note}).eq("id",id);
 if(error){alert("Gagal menyimpan penawaran: "+error.message);return}
 const msg="Halo "+name+", terkait pengajuan barang "+item+" ke MR ALL IN, setelah kami periksa penawaran harga dari kami adalah "+sellMoney(offer)+".\n\n"+(note?"Catatan: "+note+"\n\n":"")+"Jika setuju, silakan balas pesan ini. Terima kasih.";
 const target=sellPhone(phone);
 if(!target){alert("Nomor WhatsApp pelanggan tidak valid.");return}
 window.open("https://wa.me/"+target+"?text="+encodeURIComponent(msg),"_blank","noopener");
 await loadSellRequests();
}
document.querySelector("#refreshSell")?.addEventListener("click",loadSellRequests);