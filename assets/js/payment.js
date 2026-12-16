(function(){
const status=document.querySelector("#paymentStatus"),form=document.querySelector("#paymentForm"),button=document.querySelector("#paymentSubmit");
let session;
try{session=JSON.parse(sessionStorage.getItem("mrall_payment_session")||"null")}catch(_){}
if(!session?.upload_token||!session?.order_number){form.hidden=true;status.textContent="Sesi pembayaran tidak ditemukan. Buka kembali pesanan dari toko atau hubungi admin.";return}
document.querySelector("#orderNumber").textContent=session.order_number;
document.querySelector("#payTotal").textContent=new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(session.subtotal||0));
form.addEventListener("submit",async function(e){
e.preventDefault();const method=form.querySelector('input[name="paymentMethod"]:checked')?.value,file=document.querySelector("#paymentProof").files[0];
if(!method||!file){status.textContent="Pilih QRIS dan unggah bukti pembayaran.";return}
if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){status.textContent="File harus JPG, PNG, atau WebP dan maksimal 5 MB.";return}
button.disabled=true;status.textContent="Mengunggah bukti pembayaran...";
try{
const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
const path=session.upload_token+"/"+crypto.randomUUID()+"."+ext;
const {error:uploadError}=await sb.storage.from("mr-all-payment-proofs").upload(path,file,{contentType:file.type,upsert:false});
if(uploadError)throw uploadError;
const {data,error}=await sb.rpc("mr_all_submit_manual_payment",{p_upload_token:session.upload_token,p_method:method,p_proof_path:path});
if(error)throw error;
const saved=Array.isArray(data)?data[0]:data;
form.hidden=true;const done=document.querySelector("#paymentDone");done.hidden=false;done.className="pay-success";done.textContent="Bukti pembayaran berhasil dikirim. Total tercatat "+new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(saved.amount_due||session.subtotal||0))+". Pembayaran menunggu verifikasi admin.";
sessionStorage.removeItem("mrall_payment_session");
}catch(err){status.textContent="Gagal mengirim bukti: "+(err.message||"Kesalahan tidak diketahui")+". Jika bukti sudah terunggah, hubungi admin sebelum mencoba lagi.";button.disabled=false}
});
})();