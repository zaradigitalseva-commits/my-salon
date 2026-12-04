function tabButtons(tabs){return '<div class="tabs">'+tabs.map(t=>'<button class="'+(dashTab===t[0]?'active':'')+'" onclick="setTab(\''+t[0]+'\')">'+t[1]+'</button>').join("")+'</div><div id="tabContent"></div>'}
window.setTab=t=>{dashTab=t;showDashboard()};
async function showDashboard(){if(!user)return; $("dashboard").classList.remove("hidden");$("dashboard").scrollIntoView({behavior:"smooth"});$("dashTitle").textContent=role==="admin"?"Super Admin Dashboard":role==="owner"?"Shop Owner Dashboard":"Customer Dashboard";$("roleTag").textContent=String(role||"customer").toUpperCase();$("dashIntro").textContent=role==="admin"?"Super Admin · "+user.email:role==="pending-owner"?"Registration status: "+(mySalon.status||"PENDING_PAYMENT"):"नमस्ते "+(user.displayName||user.email);if(role==="admin")return adminDashboard();if(role==="owner")return ownerDashboard();if(role==="pending-owner")return pendingOwnerDashboard();return customerDashboard()}
async function adminDashboard(){
 if(window._adminSalonUnsubscribe){window._adminSalonUnsubscribe();window._adminSalonUnsubscribe=null;}
 const tabs=[["overview","Overview"],["registrations","Owner Registrations"],["payments","Payment Verification"],["all","All Salons"],["live","LIVE Salons"],["inactive","Rejected / Suspended"],["settings","Payment Settings"]];
 $("dashBody").innerHTML=tabButtons(tabs);
 const c=$("tabContent");
 if(dashTab==="settings"){
  try{
   const p=await db.collection("publicSettings").doc("payment").get(),d=p.data()||{};
   let qrData=String(d.qrUrl||"");
   c.innerHTML='<div class="panel"><h3>UPI & Payment Details</h3><div class="field"><label>UPI ID</label><input id="upi" value="'+esc(d.upiId||"")+'"></div><div class="field"><label>QR Image Upload</label><input id="qrFile" type="file" accept="image/*"><small class="muted">Image browser में resize और lossless PNG compress होगी (अधिकतम 450 KB)।</small></div><div id="qrPreview" style="margin:12px 0">'+(qrData?'<img alt="Current UPI QR" style="width:190px;max-height:220px;object-fit:contain;border:1px solid #ddd;border-radius:12px;padding:8px;background:#fff" src="'+esc(qrData)+'">':'<p class="muted">अभी QR इमेज सेट नहीं है।</p>')+'</div><button class="btn alt" id="removeQr" type="button">Remove QR</button><div class="field"><label>Payment Name</label><input id="payname" value="'+esc(d.payeeName||"")+'"></div><button class="btn" id="savePay">Save Settings</button></div>';
   $("qrFile").onchange=async ev=>{
    const file=ev.target.files&&ev.target.files[0];if(!file)return;
    if(!file.type.startsWith("image/")){alert("कृपया image file चुनें।");ev.target.value="";return}
    if(file.size>10*1024*1024){alert("QR image 10 MB से छोटी चुनें।");ev.target.value="";return}
    try{
     const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Image पढ़ी नहीं जा सकी।"));reader.readAsDataURL(file)});
     const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error("यह image खुल नहीं सकी।"));image.src=source});
     let compressed=null;
     for(const maxSide of [700,600,500,400]){
      const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if(blob&&blob.size<=450*1024){compressed=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Compressed image पढ़ी नहीं जा सकी।"));reader.readAsDataURL(blob)});break}
     }
     if(!compressed)throw new Error("QR image 450 KB से कम नहीं हो रही। कृपया छोटी/साफ image चुनें।");
     qrData=compressed;$("qrPreview").innerHTML='<img alt="Compressed UPI QR preview" style="width:190px;max-height:220px;object-fit:contain;border:1px solid #ddd;border-radius:12px;padding:8px;background:#fff" src="'+esc(qrData)+'"><p class="muted">Compressed QR तैयार है · '+Math.round((qrData.length*3/4)/1024)+' KB लगभग</p>';
    }catch(err){alert("QR upload नहीं हुआ: "+err.message);ev.target.value=""}
   };
   $("removeQr").onclick=()=>{qrData="";$("qrPreview").innerHTML='<p class="muted">QR हटाया गया है। Save Settings दबाने पर हटेगा।</p>';$("qrFile").value=""};
   $("savePay").onclick=async()=>{try{await db.collection("publicSettings").doc("payment").set({upiId:$("upi").value.trim(),qrUrl:qrData,payeeName:$("payname").value.trim(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});alert("Payment settings saved");}catch(err){alert("Save failed: "+err.message)}};
   return;
  }catch(err){c.textContent="Payment settings load failed: "+err.message;return}
 }
 c.innerHTML='<div class="panel">Salon records लोड हो रहे हैं…</div>';
 try{
  const snap=await db.collection("salons").get();
  let records=snap.docs.map(x=>({id:x.id,d:x.data()||{}}));
  let syncWarning="";
  // Keep Admin registrations visible immediately; public listing sync must not block this screen.
  syncPublicSalonsOnce().catch(syncErr=>console.warn("Public listing sync failed:",syncErr));
  const count=(fn)=>records.filter(x=>fn(x.d)).length;
  const isPending=d=>["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW"].includes(String(d.status||"").toUpperCase());
  const isSubmitted=d=>["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(String(d.paymentStatus||"").toUpperCase());
  const isRejectedOrSuspended=d=>["REJECTED","SUSPENDED"].includes(String(d.status||"").toUpperCase())||String(d.paymentStatus||"").toUpperCase()==="REJECTED";
  const buildCardHtml=()=>{
   const cards=[
    ["Total Salons",records.length],["Salon Approval",count(d=>isPending(d)&&!isSubmitted(d))],
    ["Payment Verification",count(isSubmitted)],["LIVE Salons",count(isLive)],
    ["Rejected",count(d=>String(d.status||"").toUpperCase()==="REJECTED")],
    ["Suspended",count(d=>String(d.status||"").toUpperCase()==="SUSPENDED")]
   ];
   return '<div class="grid" style="margin:12px 0">'+cards.map(x=>'<div class="card"><p class="muted">'+x[0]+'</p><h2 style="margin:4px 0">'+x[1]+'</h2></div>').join("")+'</div>';
  };
  const searchHtml='<div class="panel"><label for="adminSearch"><b>Salon खोजें</b></label><input id="adminSearch" placeholder="Salon name, owner, mobile, area या city"><p class="muted small">Owner खुद registration करता है। Admin केवल details और UTR जाँचकर approval देता है।</p>'+(syncWarning?'<p style="color:#a32323">'+esc(syncWarning)+'</p>':"")+'<button class="btn alt" id="refreshAdmin">Refresh list</button></div>';
  const filtered=()=>{
   const q=($("adminSearch")?.value||"").trim().toLowerCase();
   return records.filter(({d})=>{
    const status=String(d.status||"").toUpperCase();
    if(dashTab==="registrations"&&(!isPending(d)||isSubmitted(d)))return false;
    if(dashTab==="payments"&&!isSubmitted(d))return false;
    if(dashTab==="live"&&!isLive(d))return false;
    if(dashTab==="inactive"&&!isRejectedOrSuspended(d))return false;
    if(dashTab==="all"&&false)return false;
    return !q||["name","ownerName","phone","area","city","state","utr"].some(k=>String(d[k]||"").toLowerCase().includes(q));
   }).sort((a,b)=>(b.d.createdAt?.seconds||0)-(a.d.createdAt?.seconds||0));
  };
  const drawRows=()=>{
   const list=filtered();
   const rows=list.map(({id,d})=>{
    const status=String(d.status||"UNKNOWN").toUpperCase(),payment=String(d.paymentStatus||"NOT_SUBMITTED").toUpperCase();
    const canApprove=(status==="WAITING_APPROVAL"||(status==="REJECTED"&&payment==="REJECTED")||isSubmitted(d))&&["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED","LIVE","ACTIVE","APPROVED"].includes(status);
    const proof=d.paymentProofUrl&&/^https:\/\//i.test(String(d.paymentProofUrl))?'<a href="'+esc(d.paymentProofUrl)+'" target="_blank" rel="noopener noreferrer">Payment screenshot देखें</a>':'<span class="muted">Screenshot उपलब्ध नहीं</span>';
    const ownerWa="https://wa.me/91"+String(d.phone||"").replace(/\\D/g,"")+"?text="+encodeURIComponent("MY SALON registration: "+(d.name||"")+" | Owner: "+(d.ownerName||"")+" | Mobile: "+(d.phone||"")+" | "+[d.area,d.city,d.state].filter(Boolean).join(", "));return '<div class="item"><h4>'+esc(d.name||"Unnamed Salon")+' <span class="badge">'+esc(status)+'</span></h4><p>'+esc(d.ownerName||"")+' · '+esc(d.phone||"")+' · '+esc([d.area,d.city,d.state].filter(Boolean).join(", "))+'</p><p><b>Payment:</b> '+esc(payment)+' · <b>UTR:</b> '+esc(d.utr||"—")+'</p><p>'+proof+'</p><p>Plan: '+money(d.planFee||(status==="LIVE"?299:599))+' · Expiry: '+dateText(d.expiresAt)+'</p><div class="actions">'+(status==="WAITING_APPROVAL"?'<a class="btn alt" href="'+ownerWa+'" target="_blank" rel="noopener">WhatsApp Owner</a>':"")+(canApprove?'<button class="btn adminApproveBtn" data-id="'+id+'">Payment Received — Approve / LIVE</button>':"")+(isSubmitted(d)||isPending(d)?'<button class="btn alt adminRejectBtn" data-id="'+id+'">Reject</button>':"")+(status!=="SUSPENDED"&&isLive(d)?'<button class="btn alt adminSuspendBtn" data-id="'+id+'">Suspend</button>':"")+(status==="SUSPENDED"?'<button class="btn adminRestoreBtn" data-id="'+id+'">Restore</button>':"")+'</div></div>';
   }).join("");
   const empty=dashTab==="payments"?"अभी कोई UTR payment verification के लिए जमा नहीं हुआ है।":dashTab==="registrations"?"अभी कोई नई owner registration pending नहीं है।":dashTab==="live"?"अभी कोई LIVE salon नहीं है।":dashTab==="inactive"?"Rejected या Suspended salon नहीं हैं।":"कोई salon record नहीं मिला।";
   $("adminRows").innerHTML=rows||'<div class="panel">'+empty+'</div>';
   $("adminRows").querySelectorAll(".adminApproveBtn").forEach(b=>b.onclick=()=>adminApprove(b.dataset.id));
   $("adminRows").querySelectorAll(".adminRejectBtn").forEach(b=>b.onclick=()=>adminReject(b.dataset.id));
   $("adminRows").querySelectorAll(".adminSuspendBtn").forEach(b=>b.onclick=()=>adminSuspend(b.dataset.id));
   $("adminRows").querySelectorAll(".adminRestoreBtn").forEach(b=>b.onclick=()=>adminRestore(b.dataset.id));
  };
  c.innerHTML=(dashTab==="overview"?'<div id="adminCards">'+buildCardHtml()+'</div>':'')+searchHtml+'<div id="adminRows" class="list"></div>';
  $("adminSearch").oninput=drawRows;
  $("refreshAdmin").onclick=()=>showDashboard();
  drawRows();
  window._adminSalonUnsubscribe=db.collection("salons").onSnapshot(liveSnap=>{
   records=liveSnap.docs.map(x=>({id:x.id,d:x.data()||{}}));
   const cardsNode=$("adminCards");if(cardsNode)cardsNode.innerHTML=buildCardHtml();
   drawRows();
  },liveErr=>{
   console.error("Admin real-time salon updates failed",liveErr);
   const rowsNode=$("adminRows");
   if(rowsNode)rowsNode.insertAdjacentHTML("afterbegin",'<div class="panel" style="color:#a32323">Live updates बंद हैं: '+esc(liveErr.message)+'</div>');
  });
 }catch(err){
  console.error("Admin salon list error",err);
  c.innerHTML='<div class="panel"><h3>Salon records लोड नहीं हुए</h3><p>'+esc(err.message)+'</p><p>Firebase Console में my-salon-b71b1 के Firestore Rules publish और Admin login verify जाँचें।</p><button class="btn" id="retryAdmin">Retry</button></div>';
  $("retryAdmin").onclick=()=>showDashboard();
 }
}
window.adminApprove=async id=>{
 try{
  const salonRef=db.collection("salons").doc(id),snap=await salonRef.get();if(!snap.exists)return alert("Salon record नहीं मिला।");
  const d=snap.data()||{},status=String(d.status||"").toUpperCase(),firstApproval=status==="WAITING_APPROVAL"||(status==="REJECTED"&&d.paymentStatus==="REJECTED");
  if(firstApproval&&!confirm("क्या WhatsApp पर बात करके भुगतान प्राप्त हो गया है? Approve करते ही Salon LIVE होगा।"))return;
  if(!firstApproval&&(!d.utr||String(d.utr).trim().length<6||!/^https:\/\//i.test(String(d.paymentProofUrl||""))||!["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(d.paymentStatus)))return alert("Renewal के लिए UTR और payment screenshot जाँचें।");
  if(!["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED","LIVE","ACTIVE","APPROVED"].includes(status))return alert("इस status वाले Salon को approve नहीं किया जा सकता।");
  const renewing=!firstApproval&&["LIVE","ACTIVE","APPROVED"].includes(status),now=new Date(),oldExpiry=d.expiresAt&&typeof d.expiresAt.toDate==="function"?d.expiresAt.toDate():null,start=renewing&&oldExpiry&&oldExpiry>now?oldExpiry:now;
  start.setDate(start.getDate()+30);const expiresAt=firebase.firestore.Timestamp.fromDate(start),batch=db.batch();
  batch.update(salonRef,{status:"LIVE",paymentStatus:"VERIFIED",activatedAt:firebase.firestore.Timestamp.fromDate(now),expiresAt,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  batch.set(db.collection("publicSalons").doc(id),publicSalonData(id,{...d,status:"LIVE",expiresAt}));
  await batch.commit();alert("Salon 30 दिनों के लिए LIVE कर दिया गया।");showDashboard();
 }catch(err){alert("Approval नहीं हुआ: "+err.message)}
};
window.adminReject=async id=>{
 try{
  const ref=db.collection("salons").doc(id),snap=await ref.get();
  if(!snap.exists)return alert("Salon record नहीं मिला।");
  const d=snap.data()||{},status=String(d.status||"").toUpperCase();
  const renewal=["LIVE","ACTIVE","APPROVED"].includes(status);
  await ref.update({...(renewal?{}:{status:"REJECTED"}),paymentStatus:"REJECTED",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  alert(renewal?"Renewal payment अस्वीकार किया गया। Salon की मौजूदा expiry नहीं बदली।":"Registration अस्वीकार किया गया। Owner सही प्रमाण के साथ दोबारा payment भेज सकता है।");
  showDashboard();
 }catch(err){alert("Reject नहीं हुआ: "+err.message)}
};
window.adminSuspend=async id=>{if(!confirm("क्या इस Salon को अस्थायी रूप से Suspend करना है?"))return;try{const batch=db.batch();batch.update(db.collection("salons").doc(id),{status:"SUSPENDED",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});batch.delete(db.collection("publicSalons").doc(id));await batch.commit();showDashboard()}catch(err){alert("Suspend नहीं हुआ: "+err.message)}};
window.adminRestore=async id=>{if(!confirm("क्या इस Salon को Restore करना है? Expiry date फिर भी लागू रहेगी।"))return;try{const ref=db.collection("salons").doc(id),snap=await ref.get();if(!snap.exists)return alert("Salon record नहीं मिला।");const d=snap.data()||{},batch=db.batch();batch.update(ref,{status:"LIVE",updatedAt:firebase.firestore.FieldValue.serverTimestamp()});batch.set(db.collection("publicSalons").doc(id),publicSalonData(id,{...d,status:"LIVE"}));await batch.commit();alert("Salon Restore हो गया। अगर अवधि समाप्त है तो Owner को Renewal करना होगा।");showDashboard()}catch(err){alert("Restore नहीं हुआ: "+err.message)}};
async function pendingOwnerDashboard(){
 const msg="MY SALON registration\\nSalon: "+(mySalon.name||"")+"\\nOwner: "+(mySalon.ownerName||"")+"\\nMobile: "+(mySalon.phone||"")+"\\nArea: "+(mySalon.area||"")+"\\nCity: "+(mySalon.city||"")+"\\nState: "+(mySalon.state||"")+"\\nAddress: "+(mySalon.address||"Not provided");
 $("dashBody").innerHTML='<div class="panel"><h3>Waiting for Approval / मंज़ूरी का इंतज़ार</h3><div class="status">आपका Salon registration जमा हो गया है। Admin WhatsApp पर आपसे संपर्क करके भुगतान लेगा। भुगतान मिलने और Admin की मंज़ूरी के बाद आपका Salon तुरंत LIVE होगा।</div><p><b>Salon:</b> '+esc(mySalon.name)+'</p><p><b>Status:</b> WAITING FOR APPROVAL</p><p>Admin WhatsApp: <a href="https://wa.me/919112170192" target="_blank" rel="noopener">+91 91121 70192</a></p><a class="btn" href="https://wa.me/919112170192?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">Send Salon Details on WhatsApp</a></div>';
}
async function ownerDashboard(){
 const tabs=[["overview","Overview"],["services","Services"],["offers","Offers"],["appointments","Appointments"],["customers","Customers"],["payment","Renewal"]];
 $("dashBody").innerHTML=tabButtons(tabs);
 const c=$("tabContent");
 if(dashTab==="overview"){
  const expired=!isLive(mySalon),suspended=String(mySalon.status||"").toUpperCase()==="SUSPENDED";
  c.innerHTML='<div class="panel"><h3>'+esc(mySalon.name)+'</h3><p>Status: <b>'+esc(mySalon.status)+'</b> · Expires: '+dateText(mySalon.expiresAt)+'</p>'+
  (suspended?'<div class="status">Salon Admin द्वारा Suspend किया गया है। कृपया Admin से संपर्क करें; Restore होने के बाद ही Renewal करें।</div>':expired?'<div class="status">Salon की अवधि समाप्त हो गई है। Renewal payment भेजें।</div>':'')+
  '<p>Contact: '+esc(mySalon.phone||"Not set")+' · WhatsApp: '+esc(mySalon.whatsapp||"Not set")+'</p><div class="field"><label>Contact mobile</label><input id="ownerPhone" maxlength="10" inputmode="numeric" value="'+esc(mySalon.phone||"")+'"></div><div class="field"><label>WhatsApp number</label><input id="ownerWa" maxlength="15" value="'+esc(mySalon.whatsapp||"")+'"></div><div class="field"><label>Salon address</label><input id="ownerAddress" maxlength="200" value="'+esc(mySalon.address||"")+'"></div><div class="field"><label>About / Our success secret</label><textarea id="ownerDesc" maxlength="500">'+esc(mySalon.description||"")+'</textarea></div><div class="field"><label>Opening hours</label><textarea id="ownerHours" maxlength="180">'+esc(mySalon.openingHours||"Monday to Saturday - 9am to 6pm / Sunday - Closed")+'</textarea></div><div class="field"><label>Salon cover image</label><input id="ownerImageFile" type="file" accept="image/jpeg,image/png,image/webp"><small class="muted">800×450 WebP · 100 KB तक compress होगा</small><img id="ownerImagePreview" alt="Salon image preview" loading="lazy" decoding="async" style="width:100%;max-width:260px;aspect-ratio:16/9;object-fit:cover;border-radius:12px;'+(mySalon.imageUrl?'':'display:none;')+'" src="'+esc(mySalon.imageUrl||"")+'"></div><div class="field"><label>Facebook page URL (optional)</label><input id="ownerFacebook" type="url" value="'+esc(mySalon.facebookUrl||"")+'" placeholder="https://facebook.com/..."></div><button class="btn" id="saveSalon" '+(expired?'disabled':'')+'>Save profile</button></div>';
  let ownerImageData=mySalon.imageUrl||"";$("ownerImageFile").onchange=async ev=>{const file=ev.target.files&&ev.target.files[0];if(!file)return;try{ownerImageData=await compressSalonPhoto(file);$("ownerImagePreview").src=ownerImageData;$("ownerImagePreview").style.display="block"}catch(err){ownerImageData=mySalon.imageUrl||"";ev.target.value="";alert(err.message)}};$("saveSalon").onclick=async()=>{const phone=$("ownerPhone").value.replace(/\D/g,""),wa=$("ownerWa").value.replace(/\D/g,""),address=$("ownerAddress").value.trim(),description=$("ownerDesc").value.trim(),openingHours=$("ownerHours").value.trim(),facebookInput=$("ownerFacebook").value.trim(),facebookUrl=safeImageUrl(facebookInput);if(!/^\d{10}$/.test(phone))return alert("10 अंकों का Contact mobile जरूरी है।");if(wa&&!/^\d{10,15}$/.test(wa))return alert("WhatsApp नंबर 10 से 15 अंकों का होना चाहिए।");if(facebookInput&&!facebookUrl)return alert("Facebook URL https:// से शुरू होना चाहिए।");if(ownerImageData.startsWith("data:")&&ownerImageData.length>140000)return alert("Image 100 KB तक compress करें।");try{const batch=db.batch(),updatedAt=firebase.firestore.FieldValue.serverTimestamp(),changes={phone,whatsapp:wa,address,description,openingHours,facebookUrl,imageUrl:ownerImageData,updatedAt};batch.update(db.collection("salons").doc(mySalon.id),changes);batch.update(db.collection("publicSalons").doc(mySalon.id),changes);await batch.commit();Object.assign(mySalon,changes);alert("Profile saved — public salon details updated.");}catch(err){alert("Profile save नहीं हुआ: "+err.message)}};
  return;
 }
 if(dashTab==="services"){
  const snap=await db.collection("salonServices").where("salonId","==",mySalon.id).limit(100).get();
  c.innerHTML='<div class="panel"><h3>Add service / product</h3><div class="field"><label>Service name</label><input id="svcName" maxlength="100" placeholder="Service name"></div><div class="field"><label>Price ₹</label><input id="svcPrice" type="number" min="0" step="1" placeholder="Price ₹"></div><div class="field"><label>Description</label><textarea id="svcDesc" maxlength="500" placeholder="Description"></textarea></div><button class="btn" id="addSvc" '+(!isLive(mySalon)?'disabled':'')+'>Add</button></div><div class="list" style="margin-top:12px">'+snap.docs.map(x=>'<div class="item"><b>'+esc(x.data().name)+'</b> · '+money(x.data().price)+' · '+(x.data().active?'Active':'Hidden')+' <button class="btn alt" onclick="deleteService(\''+x.id+'\')" '+(!isLive(mySalon)?'disabled':'')+'>Hide</button></div>').join("")+'</div>';
  $("addSvc").onclick=async()=>{const name=$("svcName").value.trim(),price=Number($("svcPrice").value),description=$("svcDesc").value.trim();if(!name||name.length>100||!Number.isFinite(price)||price<0||price>10000000)return alert("Service name और सही price भरें।");try{await db.collection("salonServices").add({salonId:mySalon.id,ownerUid:user.uid,name,price,description,active:true,createdAt:firebase.firestore.FieldValue.serverTimestamp()});showDashboard()}catch(err){alert("Service save नहीं हुई: "+err.message)}};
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
