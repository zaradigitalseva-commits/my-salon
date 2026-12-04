function tabButtons(tabs){return '<div class="tabs">'+tabs.map(t=>'<button class="'+(dashTab===t[0]?'active':'')+'" onclick="setTab(\''+t[0]+'\')">'+t[1]+'</button>').join("")+'</div><div id="tabContent"></div>'}
window.setTab=t=>{if(window._ownerServiceUnsubscribe){window._ownerServiceUnsubscribe();window._ownerServiceUnsubscribe=null}dashTab=t;showDashboard()};
async function showDashboard(){if(!user)return;document.body.classList.add("dashboard-open");$("dashboard").classList.remove("hidden");$("dashboard").scrollIntoView({behavior:"smooth"});$("dashTitle").textContent=role==="admin"?"Super Admin Dashboard":role==="owner"?"Shop Owner Dashboard":"Customer Dashboard";$("roleTag").textContent=String(role||"customer").toUpperCase();$("dashIntro").textContent=role==="admin"?"Super Admin · "+user.email:role==="pending-owner"?"Registration status: "+(mySalon.status||"PENDING_PAYMENT"):"नमस्ते "+(user.displayName||user.email);if(role==="admin")return adminDashboard();if(role==="owner")return ownerDashboard();if(role==="pending-owner")return pendingOwnerDashboard();return customerDashboard()}
async function adminDashboard(){
 if(window._adminSalonUnsubscribe){window._adminSalonUnsubscribe();window._adminSalonUnsubscribe=null;}
 const tabs=[["overview","Overview"],["registrations","New Registrations"],["all","All Salons"],["live","LIVE Salons"],["expired","Expired Salons"],["inactive","Rejected / Suspended"]];
 $("dashBody").innerHTML=tabButtons(tabs);
 const c=$("tabContent");
 c.innerHTML='<div class="panel">Salon records लोड हो रहे हैं…</div>';
 try{
  let records=[];
  const count=fn=>records.filter(x=>fn(x.d)).length;
  const statusOf=d=>String(d.status||"UNKNOWN").toUpperCase();
  const isPending=d=>["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW"].includes(statusOf(d));
  const isSubmitted=d=>["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(String(d.paymentStatus||"").toUpperCase());
  const isRejectedOrSuspended=d=>["REJECTED","SUSPENDED"].includes(statusOf(d));
  const expiryDateOf=d=>d.expiresAt&&typeof d.expiresAt.toDate==="function"?d.expiresAt.toDate():d.expiresAt instanceof Date?d.expiresAt:(typeof d.expiresAt==="string"||typeof d.expiresAt==="number")?new Date(d.expiresAt):null;
  const isExpired=d=>["LIVE","ACTIVE","APPROVED"].includes(statusOf(d))&&(()=>{const x=expiryDateOf(d);return !!x&&Number.isFinite(x.getTime())&&x.getTime()<=Date.now()})();
  const buildCards=()=>'<div class="grid" style="margin:12px 0">'+[
   ["Total Salons",records.length],["New Approval",count(isPending)],["LIVE Salons",count(isLive)],
   ["Expired",count(isExpired)],["Rejected",count(d=>statusOf(d)==="REJECTED")],["Suspended",count(d=>statusOf(d)==="SUSPENDED")]
  ].map(x=>'<div class="card"><p class="muted">'+x[0]+'</p><h2 style="margin:4px 0">'+x[1]+'</h2></div>').join("")+'</div>';
  const draw=()=>{
   const q=($("adminSearch")?.value||"").trim().toLowerCase();
   const list=records.filter(({d})=>{
    if(dashTab==="registrations"&&!(isPending(d)||isSubmitted(d)))return false;
    if(dashTab==="live"&&!isLive(d))return false;
    if(dashTab==="expired"&&!isExpired(d))return false;
    if(dashTab==="inactive"&&!isRejectedOrSuspended(d))return false;
    return !q||["name","ownerName","phone","area","city","state"].some(k=>String(d[k]||"").toLowerCase().includes(q));
   }).sort((a,b)=>(b.d.createdAt?.seconds||0)-(a.d.createdAt?.seconds||0));
   const rows=list.map(({id,d})=>{
    const status=isExpired(d)?"EXPIRED":statusOf(d),payment=String(d.paymentStatus||"MANUAL_PAYMENT").toUpperCase();
    const pending=isPending(d),renewalReview=isSubmitted(d)&&!pending;
    const canApprove=pending||renewalReview;
    const digits=String(d.phone||"").replace(/\\D/g,"");
    const wa="https://wa.me/91"+digits+"?text="+encodeURIComponent("MY SALON: "+(d.name||"")+" | Owner: "+(d.ownerName||"")+" | Mobile: "+(d.phone||"")+" | "+[d.area,d.city,d.state].filter(Boolean).join(", "));
    const image=d.imageUrl||d.logoUrl||"";
    return '<div class="item">'+(image?'<img alt="Salon photo" loading="lazy" style="width:100%;max-width:180px;aspect-ratio:16/9;object-fit:cover;border-radius:10px" src="'+esc(image)+'">':"")+
     '<h4>'+esc(d.name||"Unnamed Salon")+' <span class="badge">'+esc(status)+'</span></h4>'+
     '<p><b>Owner:</b> '+esc(d.ownerName||"—")+' · <b>Mobile:</b> '+esc(d.phone||"—")+'</p>'+
     '<p><b>Address:</b> '+esc([d.address,d.area,d.city,d.state].filter(Boolean).join(", ")||"—")+'</p>'+
     '<p><b>Payment:</b> '+(payment==="VERIFIED"?"Admin द्वारा प्राप्त":pending?"WhatsApp पर भुगतान बाकी":renewalReview?"Renewal जाँच बाकी":"—")+
     (d.expiresAt?' · <b>Expiry:</b> '+dateText(d.expiresAt):"")+'</p>'+
     '<div class="actions">'+(d.phone?'<a class="btn alt" href="'+wa+'" target="_blank" rel="noopener">WhatsApp Owner</a>':"")+
     (canApprove?'<button class="btn adminApproveBtn" data-id="'+id+'">'+(renewalReview?"Renewal मंज़ूर करें":"भुगतान मिला — Approve / LIVE")+'</button>':"")+
     (pending||renewalReview?'<button class="btn alt adminRejectBtn" data-id="'+id+'">Reject</button>':"")+
     (isLive(d)?'<button class="btn alt adminSuspendBtn" data-id="'+id+'">Suspend</button>':"")+
     (status==="SUSPENDED"?'<button class="btn adminRestoreBtn" data-id="'+id+'">Restore</button>':"")+'</div></div>';
   }).join("");
   const empty=dashTab==="registrations"?"अभी कोई नई registration या renewal मंज़ूरी के लिए बाकी नहीं है।":dashTab==="live"?"अभी कोई LIVE salon नहीं है।":dashTab==="expired"?"अभी कोई Expired salon नहीं है।":dashTab==="inactive"?"Rejected या Suspended salon नहीं हैं।":"कोई salon record नहीं मिला।";
   $("adminRows").innerHTML=rows||'<div class="panel">'+empty+'</div>';
   $("adminRows").querySelectorAll(".adminApproveBtn").forEach(b=>b.onclick=()=>adminApprove(b.dataset.id));
   $("adminRows").querySelectorAll(".adminRejectBtn").forEach(b=>b.onclick=()=>adminReject(b.dataset.id));
   $("adminRows").querySelectorAll(".adminSuspendBtn").forEach(b=>b.onclick=()=>adminSuspend(b.dataset.id));
   $("adminRows").querySelectorAll(".adminRestoreBtn").forEach(b=>b.onclick=()=>adminRestore(b.dataset.id));
  };
  c.innerHTML=(dashTab==="overview"?'<div id="adminCards">'+buildCards()+'</div>':"")+
   '<div class="panel"><label for="adminSearch"><b>Salon खोजें</b></label><input id="adminSearch" placeholder="Salon name, owner, mobile, area या city"><p class="muted small">Admin WhatsApp पर भुगतान प्राप्त होने की पुष्टि करके Approve / LIVE कर सकता है।</p><button class="btn alt" id="refreshAdmin">Refresh list</button></div><div id="adminRows" class="list"></div>';
  $("adminSearch").oninput=draw;
  $("refreshAdmin").onclick=()=>showDashboard();
  const snap=await db.collection("salons").get();
  records=snap.docs.map(x=>({id:x.id,d:x.data()||{}}));
  syncPublicSalonsOnce().catch(err=>console.warn("Public listing sync failed:",err));
  const cards=$("adminCards");if(cards)cards.innerHTML=buildCards();
  draw();
  window._adminSalonUnsubscribe=db.collection("salons").onSnapshot(liveSnap=>{
   records=liveSnap.docs.map(x=>({id:x.id,d:x.data()||{}}));
   const node=$("adminCards");if(node)node.innerHTML=buildCards();
   draw();
  },err=>{console.error("Admin live updates failed",err);const node=$("adminRows");if(node)node.insertAdjacentHTML("afterbegin",'<div class="panel" style="color:#a32323">Live updates बंद हैं: '+esc(err.message)+'</div>')});
 }catch(err){
  console.error("Admin salon list error",err);
  c.innerHTML='<div class="panel"><h3>Salon records लोड नहीं हुए</h3><p>'+esc(err.message)+'</p><button class="btn" id="retryAdmin">Retry</button></div>';
  $("retryAdmin").onclick=()=>showDashboard();
 }
}
window.adminApprove=async id=>{
 try{
  const ref=db.collection("salons").doc(id),snap=await ref.get();
  if(!snap.exists)return alert("Salon record नहीं मिला।");
  const d=snap.data()||{},status=String(d.status||"").toUpperCase();
  const pending=["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED"].includes(status);
  const renewal=["LIVE","ACTIVE","APPROVED"].includes(status)&&["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(String(d.paymentStatus||"").toUpperCase());
  if(!pending&&!renewal)return alert("यह Salon approval के लिए pending नहीं है।");
  if(!confirm("क्या WhatsApp पर बात करके भुगतान प्राप्त हो गया है? मंज़ूरी के बाद Salon LIVE होगा।"))return;
  const durationInput=prompt("Salon कितने दिनों के लिए LIVE करना है? दिनों की संख्या लिखें:", "30");
  if(durationInput===null)return;
  const durationDays=Number(durationInput.trim());
  if(!Number.isInteger(durationDays)||durationDays<1||durationDays>3650)return alert("1 से 3650 दिनों के बीच सही अवधि लिखें।");
  const now=new Date();
  const oldExpiry=d.expiresAt&&typeof d.expiresAt.toDate==="function"?d.expiresAt.toDate():d.expiresAt instanceof Date?d.expiresAt:(typeof d.expiresAt==="string"||typeof d.expiresAt==="number")?new Date(d.expiresAt):null;
  // Early renewal: add the new period after the existing expiry, so unused days are preserved.
  const start=oldExpiry&&Number.isFinite(oldExpiry.getTime())&&oldExpiry>now?new Date(oldExpiry):new Date(now);
  start.setDate(start.getDate()+durationDays);
  const expiresAt=firebase.firestore.Timestamp.fromDate(start),batch=db.batch();
  const updated={...d,status:"LIVE",paymentStatus:"VERIFIED",activatedAt:firebase.firestore.Timestamp.fromDate(now),expiresAt};
  batch.update(ref,{status:"LIVE",paymentStatus:"VERIFIED",activatedAt:firebase.firestore.Timestamp.fromDate(now),expiresAt,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  batch.set(db.collection("publicSalons").doc(id),publicSalonData(id,updated));
  await batch.commit();
  alert("Salon "+durationDays+" दिनों के लिए LIVE कर दिया गया।");
  showDashboard();
 }catch(err){alert("Approval नहीं हुआ: "+err.message)}
};
window.adminReject=async id=>{
 try{
  const ref=db.collection("salons").doc(id),snap=await ref.get();
  if(!snap.exists)return alert("Salon record नहीं मिला।");
  const d=snap.data()||{},status=String(d.status||"").toUpperCase();
  const renewal=["LIVE","ACTIVE","APPROVED"].includes(status);
  if(!confirm(renewal?"क्या Renewal request अस्वीकार करनी है?":"क्या इस Salon registration को Reject करना है?"))return;
  await ref.update({...(!renewal?{status:"REJECTED"}:{}),paymentStatus:"REJECTED",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  alert(renewal?"Renewal request अस्वीकार कर दी गई।":"Salon registration Reject कर दी गई।");
  showDashboard();
 }catch(err){alert("Reject नहीं हुआ: "+err.message)}
};
window.adminSuspend=async id=>{if(!confirm("क्या इस Salon को अस्थायी रूप से Suspend करना है?"))return;try{const batch=db.batch();batch.update(db.collection("salons").doc(id),{status:"SUSPENDED",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});batch.delete(db.collection("publicSalons").doc(id));await batch.commit();showDashboard()}catch(err){alert("Suspend नहीं हुआ: "+err.message)}};
window.adminRestore=async id=>{try{const ref=db.collection("salons").doc(id),snap=await ref.get();if(!snap.exists)return alert("Salon record नहीं मिला।");const d=snap.data()||{},expiry=d.expiresAt&&typeof d.expiresAt.toDate==="function"?d.expiresAt.toDate():d.expiresAt instanceof Date?d.expiresAt:(typeof d.expiresAt==="string"||typeof d.expiresAt==="number")?new Date(d.expiresAt):null;if(expiry&&Number.isFinite(expiry.getTime())&&expiry.getTime()<=Date.now())return alert("इस Salon की अवधि समाप्त हो चुकी है। पहले Renewal payment जाँचकर Approve / LIVE करें।");if(!confirm("क्या इस Salon को Restore करना है?"))return;const batch=db.batch();batch.update(ref,{status:"LIVE",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});batch.set(db.collection("publicSalons").doc(id),publicSalonData(id,{...d,status:"LIVE"}));await batch.commit();alert("Salon Restore हो गया।");showDashboard()}catch(err){alert("Restore नहीं हुआ: "+err.message)}};
async function pendingOwnerDashboard(){
 const msg="MY SALON registration\\nSalon: "+(mySalon.name||"")+"\\nOwner: "+(mySalon.ownerName||"")+"\\nMobile: "+(mySalon.phone||"")+"\\nArea: "+(mySalon.area||"")+"\\nCity: "+(mySalon.city||"")+"\\nState: "+(mySalon.state||"")+"\\nAddress: "+(mySalon.address||"Not provided");
 $("dashBody").innerHTML='<div class="panel"><h3>Waiting for Approval / मंज़ूरी का इंतज़ार</h3><div class="status">आपका Salon registration जमा हो गया है। Admin WhatsApp पर आपसे संपर्क करके भुगतान लेगा। भुगतान मिलने और Admin की मंज़ूरी के बाद आपका Salon तुरंत LIVE होगा।</div><p><b>Salon:</b> '+esc(mySalon.name)+'</p><p><b>Status:</b> WAITING FOR APPROVAL</p><p>Admin WhatsApp: <a href="https://wa.me/919112170192" target="_blank" rel="noopener">+91 91121 70192</a></p><a class="btn" href="https://wa.me/919112170192?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">Send Salon Details on WhatsApp</a></div>';
}
async function ownerDashboard(){
 const tabs=[["overview","Overview"],["services","Services"],["offers","Offers"],["appointments","Appointments"],["customers","Customers"],["payment","Renewal"]];
 $("dashBody").innerHTML=tabButtons(tabs);
 const c=$("tabContent");
 if(dashTab==="overview"){
  const suspended=String(mySalon.status||"").toUpperCase()==="SUSPENDED";
  const expiryDate=mySalon.expiresAt&&typeof mySalon.expiresAt.toDate==="function"?mySalon.expiresAt.toDate():mySalon.expiresAt?new Date(mySalon.expiresAt):null;
  const expiryValid=expiryDate&&Number.isFinite(expiryDate.getTime());
  const remainingMs=expiryValid?expiryDate.getTime()-Date.now():null;
  const remainingDays=expiryValid?Math.ceil(remainingMs/86400000):null;
  const expired=!isLive(mySalon),daysText=remainingDays===null?"Admin ने अवधि तय नहीं की":remainingDays<=0?"समय समाप्त":remainingDays===1?"1 दिन बाकी":remainingDays+" दिन बाकी";
  const rechargeUrl="https://wa.me/919112170192?text="+encodeURIComponent("MY SALON Recharge Request\nSalon: "+(mySalon.name||"")+"\nOwner: "+(mySalon.ownerName||"")+"\nMobile: "+(mySalon.phone||"")+"\nकृपया मेरा Salon दोबारा LIVE करें।");
  const expiryPanel=suspended?'<div class="status"><b>Salon Suspended</b><br>Admin ने Salon अस्थायी रूप से बंद किया है। कृपया Admin से संपर्क करें।</div>':
   remainingDays!==null&&remainingDays<=0?'<div class="status" style="border-left:4px solid #c62828;padding:14px;background:#fff0ef"><h3>Recharge Please</h3><p>आपके Salon की अवधि समाप्त हो गई है। Salon अब LIVE नहीं है। दोबारा चालू कराने के लिए Admin से संपर्क करें।</p><a class="btn" href="'+rechargeUrl+'" target="_blank" rel="noopener">WhatsApp पर Recharge करें</a></div>':
   remainingDays!==null&&remainingDays<=2?'<div class="status" style="border-left:4px solid #d97706;padding:14px;background:#fff7e8"><h3>Recharge Please</h3><p>आपका Salon '+remainingDays+' दिन में बंद हो जाएगा। कृपया समय समाप्त होने से पहले Admin से Recharge कराएँ।</p><a class="btn" href="'+rechargeUrl+'" target="_blank" rel="noopener">WhatsApp पर Recharge करें</a></div>':
   '<div class="status" style="padding:14px"><b>Salon LIVE अवधि</b><p style="margin:6px 0">Expiry: '+(expiryValid?esc(expiryDate.toLocaleString("en-IN")):"Admin से अवधि तय कराएँ")+'</p><h3 style="margin:4px 0">'+esc(daysText)+'</h3></div>';
  c.innerHTML='<div class="panel"><h3>'+esc(mySalon.name)+'</h3><p>Status: <b>'+esc(expired?"EXPIRED":mySalon.status)+'</b></p>'+expiryPanel+
  '<p>Contact: '+esc(mySalon.phone||"Not set")+' · WhatsApp: '+esc(mySalon.whatsapp||"Not set")+'</p><div class="field"><label>Contact mobile</label><input id="ownerPhone" maxlength="10" inputmode="numeric" value="'+esc(mySalon.phone||"")+'"></div><div class="field"><label>WhatsApp number</label><input id="ownerWa" maxlength="15" value="'+esc(mySalon.whatsapp||"")+'"></div><div class="field"><label>Salon address</label><input id="ownerAddress" maxlength="200" value="'+esc(mySalon.address||"")+'"></div><div class="field"><label>About / Our success secret</label><textarea id="ownerDesc" maxlength="500">'+esc(mySalon.description||"")+'</textarea></div><div class="field"><label>Opening hours</label><textarea id="ownerHours" maxlength="180">'+esc(mySalon.openingHours||"Monday to Saturday - 9am to 6pm / Sunday - Closed")+'</textarea></div><div class="field"><label>Salon cover image</label><input id="ownerImageFile" type="file" accept="image/jpeg,image/png,image/webp"><small class="muted">800×450 WebP · 100 KB तक compress होगा</small><img id="ownerImagePreview" alt="Salon image preview" loading="lazy" decoding="async" style="width:100%;max-width:260px;aspect-ratio:16/9;object-fit:cover;border-radius:12px;'+(mySalon.imageUrl?'':'display:none;')+'" src="'+esc(mySalon.imageUrl||"")+'"></div><div class="field"><label>Facebook page URL (optional)</label><input id="ownerFacebook" type="url" value="'+esc(mySalon.facebookUrl||"")+'" placeholder="https://facebook.com/..."></div><button class="btn" id="saveSalon" '+(expired?'disabled':'')+'>Save profile</button></div>';
  let ownerImageData=mySalon.imageUrl||"";$("ownerImageFile").onchange=async ev=>{const file=ev.target.files&&ev.target.files[0];if(!file)return;try{ownerImageData=await compressSalonPhoto(file);$("ownerImagePreview").src=ownerImageData;$("ownerImagePreview").style.display="block"}catch(err){ownerImageData=mySalon.imageUrl||"";ev.target.value="";alert(err.message)}};$("saveSalon").onclick=async()=>{const phone=$("ownerPhone").value.replace(/\D/g,""),wa=$("ownerWa").value.replace(/\D/g,""),address=$("ownerAddress").value.trim(),description=$("ownerDesc").value.trim(),openingHours=$("ownerHours").value.trim(),facebookInput=$("ownerFacebook").value.trim(),facebookUrl=safeImageUrl(facebookInput);if(!/^\d{10}$/.test(phone))return alert("10 अंकों का Contact mobile जरूरी है।");if(wa&&!/^\d{10,15}$/.test(wa))return alert("WhatsApp नंबर 10 से 15 अंकों का होना चाहिए।");if(facebookInput&&!facebookUrl)return alert("Facebook URL https:// से शुरू होना चाहिए।");if(ownerImageData.startsWith("data:")&&ownerImageData.length>140000)return alert("Image 100 KB तक compress करें।");try{const batch=db.batch(),updatedAt=firebase.firestore.FieldValue.serverTimestamp(),changes={phone,whatsapp:wa,address,description,openingHours,facebookUrl,imageUrl:ownerImageData,updatedAt};batch.update(db.collection("salons").doc(mySalon.id),changes);batch.update(db.collection("publicSalons").doc(mySalon.id),changes);await batch.commit();Object.assign(mySalon,changes);alert("Profile saved — public salon details updated.");}catch(err){alert("Profile save नहीं हुआ: "+err.message)}};
  return;
 }
 if(dashTab==="services"){
  const ref=db.collection("salonServices").where("salonId","==",mySalon.id).limit(100);
  c.innerHTML='<div class="panel owner-service-editor"><div class="owner-service-heading"><div><span class="shop-kicker">YOUR SALON MENU</span><h3>Services मैनेज करें</h3><p class="muted">अधिकतम 10 Services जोड़ें। हर Service की अपनी एक फोटो ज़रूरी है। फोटो अपने-आप 800×450 WebP में 100 KB तक compress होगी।</p></div><span class="owner-service-count" id="svcCount">0 / 10</span></div><div class="owner-service-form"><div class="field"><label>Service का नाम *</label><input id="svcName" maxlength="100" placeholder="जैसे Hair Cut"></div><div class="field"><label>कीमत ₹ *</label><input id="svcPrice" type="number" min="0" step="1" placeholder="कीमत"></div><div class="field"><label>Service की जानकारी</label><textarea id="svcDesc" maxlength="500" placeholder="इस Service में क्या शामिल है?"></textarea></div><div class="field"><label>इस Service की फोटो *</label><input id="svcPhoto" type="file" accept="image/jpeg,image/png,image/webp"><small class="muted">एक Service = एक फोटो · JPG / PNG / WebP · 100 KB तक</small><img id="svcPhotoPreview" alt="Service photo preview" style="display:none;width:100%;max-width:280px;aspect-ratio:16/9;object-fit:cover;border-radius:14px;margin-top:10px"></div><div class="actions"><button class="btn" id="addSvc" '+(!isLive(mySalon)?'disabled':'')+'>+ Add Service</button><button class="btn alt" id="cancelSvcEdit" type="button" style="display:none">Cancel Edit</button></div><p id="svcStatus" class="muted small"></p></div></div><div class="owner-service-list-wrap"><div class="owner-service-list-heading"><h3>आपकी सभी Services</h3><span class="muted">Website पर यही दिखाई देंगी</span></div><div class="owner-service-grid" id="ownerServiceList">Services लोड हो रही हैं…</div></div>';
  let photoData="",serviceDocs=[];
  const photoInput=$("svcPhoto"),preview=$("svcPhotoPreview"),addButton=$("addSvc"),cancelButton=$("cancelSvcEdit");
  const resetEditor=()=>{photoData="";$("svcName").value="";$("svcPrice").value="";$("svcDesc").value="";photoInput.value="";preview.removeAttribute("src");preview.style.display="none";delete addButton.dataset.editId;addButton.textContent="+ Add Service";cancelButton.style.display="none";$("svcStatus").textContent=""};
  cancelButton.onclick=resetEditor;
  photoInput.onchange=async ev=>{const file=ev.target.files&&ev.target.files[0];if(!file)return;try{photoData=await compressSalonPhoto(file);preview.src=photoData;preview.style.display="block";$("svcStatus").textContent="फोटो compress हो गई है।"}catch(err){photoData="";photoInput.value="";preview.style.display="none";alert(err.message)}};
  const drawServices=docs=>{
   serviceDocs=docs.filter(x=>x.data().active!==false).sort((x,y)=>(y.data().createdAt?.seconds||0)-(x.data().createdAt?.seconds||0));
   $("svcCount").textContent=serviceDocs.length+" / 10";
   $("ownerServiceList").innerHTML=serviceDocs.map((x,i)=>{const d=x.data();return '<article class="owner-service-card"><div class="owner-service-image">'+(d.imageUrl?'<img src="'+esc(d.imageUrl)+'" alt="'+esc(d.name)+'" loading="lazy">':'<div class="owner-service-no-image">Photo missing</div>')+'<span class="owner-service-number">'+(i+1)+'</span></div><div class="owner-service-card-body"><h4>'+esc(d.name)+'</h4><strong class="owner-service-price">'+money(d.price)+'</strong><p>'+esc(d.description||"")+'</p><div class="actions"><button class="btn alt" data-edit="'+x.id+'">Edit</button><button class="btn alt" data-delete="'+x.id+'">Delete</button></div></div></article>'}).join("")||'<div class="owner-service-empty"><h3>अभी कोई Service नहीं जोड़ी गई</h3><p>ऊपर से पहली Service का नाम, कीमत और फोटो जोड़ें।</p></div>';
   $("ownerServiceList").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const x=serviceDocs.find(z=>z.id===b.dataset.edit);if(!x)return;const d=x.data();$("svcName").value=d.name||"";$("svcPrice").value=d.price??"";$("svcDesc").value=d.description||"";photoData=d.imageUrl||"";if(photoData){preview.src=photoData;preview.style.display="block"}else preview.style.display="none";photoInput.value="";addButton.textContent="Save Changes";addButton.dataset.editId=x.id;cancelButton.style.display="inline-flex";$("svcStatus").textContent="बदलाव करके Save Changes दबाएँ।";$("svcName").focus()});
   $("ownerServiceList").querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{const x=serviceDocs.find(z=>z.id===b.dataset.delete);if(!x||!confirm("क्या यह Service और इसकी फोटो हमेशा के लिए हटानी है?"))return;try{await db.collection("salonServices").doc(x.id).delete()}catch(err){alert("Delete नहीं हुआ: "+err.message)}});
  };
  const serviceUnsub=ref.onSnapshot(snap=>drawServices(snap.docs),err=>{$("ownerServiceList").textContent="Services लोड नहीं हुईं: "+err.message});
  if(window._ownerServiceUnsubscribe)window._ownerServiceUnsubscribe();
  window._ownerServiceUnsubscribe=serviceUnsub;
  addButton.onclick=async()=>{
   const name=$("svcName").value.trim(),price=Number($("svcPrice").value),description=$("svcDesc").value.trim(),editId=addButton.dataset.editId||"";
   if(!name||name.length>100||!Number.isFinite(price)||price<0||price>10000000)return alert("Service का नाम और सही कीमत भरें।");
   if(!photoData)return alert("इस Service की एक फोटो अपलोड करें।");
   if(!editId&&serviceDocs.length>=10)return alert("एक Salon में अधिकतम 10 Services ही जोड़ सकते हैं।");
   if(photoData.startsWith("data:")&&photoData.length>140000)return alert("फोटो 100 KB तक compress करें।");
   try{
    const payload={name,price,description,imageUrl:photoData,active:true,updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
    if(editId){await db.collection("salonServices").doc(editId).update(payload);resetEditor()}
    else{await db.collection("salonServices").add({...payload,salonId:mySalon.id,ownerUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()});resetEditor()}
    $("svcStatus").textContent="Service save हो गई। Salon Website पर Live दिखेगी।";
   }catch(err){alert("Service save नहीं हुई: "+err.message)}
  };
  return;
 }
 if(dashTab==="offers"){
  const snap=await db.collection("salonOffers").where("salonId","==",mySalon.id).limit(60).get();
  c.innerHTML='<div class="panel"><h3>Create offer / notice</h3><div class="field"><label>Offer title</label><input id="offerTitle" maxlength="120" placeholder="Offer title"></div><div class="field"><label>Details</label><textarea id="offerDetails" maxlength="500" placeholder="Details"></textarea></div><button class="btn" id="addOffer" '+(!isLive(mySalon)?'disabled':'')+'>Publish</button></div><div class="list">'+snap.docs.map(x=>'<div class="item">'+esc(x.data().title)+' <span class="badge">'+(x.data().active?"Active":"Hidden")+'</span> <button class="btn alt" onclick="toggleOffer(\''+x.id+'\','+(!x.data().active)+')" '+(!isLive(mySalon)?'disabled':'')+'>'+(x.data().active?"Hide":"Show")+'</button></div>').join("")+'</div>';
  $("addOffer").onclick=async()=>{const title=$("offerTitle").value.trim(),details=$("offerDetails").value.trim();if(!title||title.length>120)return alert("Offer title भरें।");try{await db.collection("salonOffers").add({salonId:mySalon.id,ownerUid:user.uid,title,details,active:true,createdAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()}catch(err){alert("Offer save नहीं हुआ: "+err.message)}};
  return;
 }
 if(dashTab==="appointments"){
  const snap=await db.collection("appointments").where("salonId","==",mySalon.id).limit(100).get();
  c.innerHTML='<div class="list">'+(snap.docs.map(x=>{const d=x.data();return '<div class="item"><b>'+esc(d.serviceName)+'</b><p>'+esc(d.customerName)+' · '+esc(d.customerPhone)+' · '+esc(d.dateText)+'</p><p>Status: '+esc(d.status)+'</p><div class="actions">'+(d.status==="PENDING"?'<button class="btn" onclick="bookingStatus(\''+x.id+'\',\'CONFIRMED\')">Confirm</button><button class="btn alt" onclick="bookingStatus(\''+x.id+'\',\'REJECTED\')">Reject</button>':'')+'</div></div>'}).join("")||"No appointments")+'</div>';
  return;
 }
 if(dashTab==="customers"){
  const snap=await db.collection("salonCustomers").where("salonId","==",mySalon.id).limit(100).get();
  c.innerHTML='<div class="panel"><h3>Customer CRM</h3><p class="muted">ग्राहक का नाम और मोबाइल जोड़ें।</p><input id="crmName" maxlength="80" placeholder="Customer name"><input id="crmPhone" maxlength="10" inputmode="numeric" placeholder="10 digit mobile"><button class="btn" id="addCrm" '+(!isLive(mySalon)?'disabled':'')+'>Add customer</button></div><div class="list">'+snap.docs.map(x=>'<div class="item">'+esc(x.data().name)+' · '+esc(x.data().phone)+' · Visits: '+(x.data().visitCount||0)+'</div>').join("")+'</div>';
  $("addCrm").onclick=async()=>{const name=$("crmName").value.trim(),phone=$("crmPhone").value.trim();if(!name||name.length>80||!/^\d{10}$/.test(phone))return alert("Name और 10 digit mobile जरूरी");try{await db.collection("salonCustomers").add({salonId:mySalon.id,ownerUid:user.uid,name,phone,customerUid:null,visitCount:0,createdAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()}catch(err){alert("Customer save नहीं हुआ: "+err.message)}};
  return;
 }
 if(dashTab==="payment"){
  if(String(mySalon.status||"").toUpperCase()==="SUSPENDED"){
   c.innerHTML='<div class="panel"><h3>Renewal unavailable</h3><p>यह Salon Admin द्वारा Suspend किया गया है। कृपया Admin से संपर्क करें। Restore होने के बाद Renewal जमा कर सकते हैं।</p></div>';
   return;
  }
  const p=await db.collection("publicSettings").doc("payment").get(),d=p.data()||{};
  const waiting=["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(mySalon.paymentStatus);
  c.innerHTML='<div class="panel"><h3>Renewal Payment</h3><p>₹299 / अगले 30 दिन</p><p>UPI: '+esc(d.upiId||"Admin से संपर्क करें")+'</p>'+(d.qrUrl?'<img alt="UPI QR" style="width:180px;max-height:220px;object-fit:contain" src="'+esc(d.qrUrl)+'">':"")+
  (waiting?'<div class="status">आपका Renewal Payment Admin की जाँच में है। कृपया सत्यापन का इंतज़ार करें।</div>':
  '<p>UPI भुगतान के बाद UTR और Screenshot URL देना जरूरी है।</p><div class="field"><label>UTR / Transaction ID *</label><input id="renewUtr" maxlength="40"></div><div class="field"><label>Payment screenshot URL (https) *</label><input id="renewProof" type="url"></div><button class="btn" id="renewSend">Submit payment</button>')+'</div>';
  if(waiting)return;
  $("renewSend").onclick=async()=>{const utr=$("renewUtr").value.trim(),proof=$("renewProof").value.trim();if(utr.length<6||utr.length>40||!/^https:\/\//i.test(proof))return alert("कम से कम 6 अक्षर का UTR और https Screenshot URL जरूरी है।");try{await db.collection("salons").doc(mySalon.id).update({utr,paymentProofUrl:proof,paymentStatus:"SUBMITTED_FOR_REVIEW",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});mySalon.paymentStatus="SUBMITTED_FOR_REVIEW";alert("Renewal payment Admin verification के लिए भेज दिया गया।");showDashboard()}catch(err){alert("Renewal submit नहीं हुआ: "+err.message)}};
 }
}
window.deleteService=async id=>{try{await db.collection("salonServices").doc(id).update({active:false,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()}catch(err){alert("Service hide नहीं हुई: "+err.message)}};
window.toggleOffer=async(id,active)=>{try{await db.collection("salonOffers").doc(id).update({active,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()}catch(err){alert("Offer update नहीं हुआ: "+err.message)}};
window.bookingStatus=async(id,status)=>{await db.collection("appointments").doc(id).update({status,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()};
async function customerDashboard(){const s=await db.collection("appointments").where("customerUid","==",user.uid).limit(100).get();$("dashBody").innerHTML='<div class="panel"><h3>My Customer Dashboard / मेरा ग्राहक डैशबोर्ड</h3><p><b>'+esc(user.displayName||"Customer")+'</b></p><p class="muted">'+esc(user.email||"")+'</p><h3>My Appointments / मेरी बुकिंग</h3><div class="list">'+(s.docs.map(x=>{const d=x.data();return '<div class="item"><b>'+esc(d.salonName)+'</b><p>'+esc(d.serviceName)+' · '+money(d.price)+'</p><p>'+esc(d.dateText)+' · '+esc(d.status)+'</p></div>'}).join("")||'<p class="muted">अभी आपके Google खाते से कोई appointment नहीं जुड़ी है।</p>')+'</div></div><p class="muted">यहाँ केवल इसी Google खाते की बुकिंग दिखाई जाती है।</p>'}
