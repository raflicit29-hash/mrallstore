const MR_ALL_WA="6287713538205";
const sellForm=document.querySelector("#sellForm");
if(sellForm){
  sellForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const status=document.querySelector("#sellStatus");
    const button=sellForm.querySelector("button[type=submit]");
    const form=new FormData(sellForm);
    const photos=[...(document.querySelector("#sellPhotos").files||[])];
    const setStatus=(message,error=false)=>{status.textContent=message;status.classList.toggle("is-error",error)};
    if(!photos.length||photos.length>5){setStatus("Pilih 1 sampai 5 foto barang.",true);return}
    if(photos.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024)){setStatus("Format foto harus JPG, PNG, atau WebP dan maksimal 5 MB per foto.",true);return}
    button.disabled=true;button.textContent="Mengirim pengajuan...";
    try{
      const requestId=crypto.randomUUID();
      const photoUrls=[];
      for(let i=0;i<photos.length;i++){
        const file=photos[i];
        const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
        const path=requestId+"/"+(i+1)+"."+ext;
        const {error:uploadError}=await sb.storage.from("sell-photos").upload(path,file,{contentType:file.type,upsert:false});
        if(uploadError)throw uploadError;
        const {data}=sb.storage.from("sell-photos").getPublicUrl(path);
        photoUrls.push(data.publicUrl);
      }
      const payload={
        customer_name:String(form.get("customer_name")).trim(),
        customer_phone:String(form.get("customer_phone")).trim(),
        item_name:String(form.get("item_name")).trim(),
        category:String(form.get("category")),
        condition:String(form.get("condition")),
        description:String(form.get("description")||"").trim(),
        photo_urls:photoUrls,
        status:"new"
      };
      const {error:insertError}=await sb.from("sell_requests").insert(payload);
      if(insertError)throw insertError;
      const message=[
        "Halo MR ALL, saya mengajukan penjualan barang.",
        "",
        "Nama: "+payload.customer_name,
        "No. WhatsApp: "+payload.customer_phone,
        "Barang: "+payload.item_name,
        "Kategori: "+payload.category,
        "Kondisi: "+payload.condition,
        "Detail: "+(payload.description||"-"),
        "",
        "Foto barang:",
        ...photoUrls.map((url,i)=>(i+1)+". "+url),
        "",
        "Mohon dicek dan diberikan penawaran harga. Terima kasih."
      ].join("\n");
      setStatus("Pengajuan tersimpan. Membuka WhatsApp MR ALL...");
      window.location.href="https://wa.me/"+MR_ALL_WA+"?text="+encodeURIComponent(message);
    }catch(error){
      console.error("Sell request failed:",error);
      setStatus("Pengajuan belum terkirim: "+(error.message||"Terjadi kesalahan. Coba lagi."),true);
      button.disabled=false;button.textContent="Kirim Pengajuan & WhatsApp ↗";
    }
  });
}