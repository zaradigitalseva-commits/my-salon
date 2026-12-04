
const firebaseConfig={apiKey:"AIzaSyD-FImEhSnsYKRqq7NjHbYJQB04KLhOvIE",authDomain:"my-salon-b71b1.firebaseapp.com",projectId:"my-salon-b71b1",storageBucket:"my-salon-b71b1.firebasestorage.app",messagingSenderId:"497426584536",appId:"1:497426584536:web:c4695aa1caaa5988b318ad"};
const ADMINS=["ngogrant454@gmail.com","zaradigitalseva@gmail.com"],$=id=>document.getElementById(id),money=n=>"₹"+Number(n||0).toLocaleString("en-IN"),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let auth,db,user=null,role=null,mySalon=null,selectedSalon=null,services=[],dashTab="overview",publicListingsSynced=false;
try{if(!firebase.apps.length)firebase.initializeApp(firebaseConfig);auth=firebase.auth();db=firebase.firestore();auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(e=>console.error("Auth persistence setup failed",e))}catch(e){console.error(e)}
window.startSalonLogin=async function(event){if(event){event.preventDefault();event.stopPropagation()}const button=document.getElementById("login");if(button)button.disabled=true;try{if(!auth)throw new Error("Firebase Auth लोड नहीं हुआ। पेज refresh करें।");if(user){await auth.signOut();return}const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});await auth.signInWithRedirect(provider)}catch(e){console.error("MY SALON login error:",e);const msg=e.code==="auth/unauthorized-domain"?"Firebase Authentication → Settings → Authorized domains में my-salon-omega.vercel.app जोड़ें।":(e.message||e.code||"Unknown error");alert("Login शुरू नहीं हुआ: "+msg)}finally{if(button)button.disabled=false}};
function note(id,msg,bad=false){const el=$(id);el.textContent=msg;el.classList.remove("hidden");el.style.background=bad?"#fff0ef":"#fff3f8";el.style.color=bad?"#a32323":"#8d225d"}
function dateText(v){return v?.toDate?v.toDate().toLocaleString("en-IN"):"—"}
function isLive(d){const status=String(d.status||"").trim().toUpperCase();const expiry=d.expiresAt;let expiryMs=null;if(expiry&&typeof expiry.toDate==="function")expiryMs=expiry.toDate().getTime();else if(expiry instanceof Date)expiryMs=expiry.getTime();else if(typeof expiry==="number")expiryMs=expiry;else if(typeof expiry==="string"&&expiry.trim())expiryMs=Date.parse(expiry);const expiryValid=Number.isFinite(expiryMs);return ["LIVE","ACTIVE","APPROVED"].includes(status)&&(!expiry||!expiryValid||expiryMs>Date.now())}
function safeImageUrl(value){const v=String(value||"");if(v.length<=140000&&/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))return v;try{const url=new URL(v);return url.protocol==="https:"?url.href:""}catch{return ""}}
function blobToDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("Photo पढ़ी नहीं जा सकी।"));reader.readAsDataURL(blob)})}
function compressSalonPhoto(file){return new Promise((resolve,reject)=>{if(!file)return resolve("");if(!["image/jpeg","image/png","image/webp"].includes(file.type))return reject(new Error("केवल JPG, PNG या WebP फोटो चुनें।"));if(file.size>12*1024*1024)return reject(new Error("फोटो 12 MB से छोटी होनी चाहिए।"));const objectUrl=URL.createObjectURL(file),img=new Image();img.onload=async()=>{try{const canvas=document.createElement("canvas");canvas.width=800;canvas.height=450;const ctx=canvas.getContext("2d");const scale=Math.max(800/img.width,450/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(800-w)/2,(450-h)/2,w,h);let blob=null;for(let quality=.84;quality>=.38;quality-=.08){blob=await new Promise(resolveBlob=>canvas.toBlob(resolveBlob,"image/webp",quality));if(blob&&blob.size<=100*1024)break}URL.revokeObjectURL(objectUrl);if(!blob||blob.size>100*1024)return reject(new Error("फोटो 100 KB तक compress नहीं हुई। छोटी/कम resolution वाली फोटो चुनें।"));resolve(await blobToDataUrl(blob))}catch(err){URL.revokeObjectURL(objectUrl);reject(err)}};img.onerror=()=>{URL.revokeObjectURL(objectUrl);reject(new Error("यह फोटो खुल नहीं सकी।"))};img.src=objectUrl})}
function publicSalonData(id,d,overrides={}){
 const expiresAt=Object.prototype.hasOwnProperty.call(overrides,"expiresAt")?overrides.expiresAt:d.expiresAt;
 const data={salonId:id,name:String(d.name||""),area:String(d.area||""),city:String(d.city||""),state:String(d.state||""),imageUrl:safeImageUrl(d.imageUrl),address:String(d.address||""),phone:String(d.phone||""),description:String(d.description||""),whatsapp:String(d.whatsapp||""),openingHours:String(d.openingHours||"Monday to Saturday - 9am to 6pm / Sunday - Closed"),facebookUrl:safeImageUrl(d.facebookUrl),status:String(overrides.status||d.status||""),createdAt:d.createdAt||firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
 if(expiresAt)data.expiresAt=expiresAt;
 return data;
}
async function syncPublicSalonsOnce(){
 let cursor=null;
 while(true){
  let query=db.collection("salons").orderBy(firebase.firestore.FieldPath.documentId()).limit(400);
  if(cursor)query=query.startAfter(cursor);
  const snap=await query.get();
  if(!snap.size)break;
  const batch=db.batch();
  snap.docs.forEach(doc=>{const d=doc.data()||{},ref=db.collection("publicSalons").doc(doc.id);if(isLive(d))batch.set(ref,publicSalonData(doc.id,d));else batch.delete(ref)});
  await batch.commit();
  cursor=snap.docs[snap.docs.length-1];
  if(snap.size<400)break;
 }
 publicListingsSynced=true;
 await loadSalons();
}
let salonMap=null,salonMarkers=null,userMapMarker=null,userCoords=null,salonGeoCache={};
function mapStatus(message){const el=$("mapStatus");if(el)el.textContent=message}
function initSalonMap(){if(!window.L||!$("salonMap")){mapStatus("Map service लोड नहीं हुई। कृपया पेज refresh करें।");return false}if(!salonMap){salonMap=L.map("salonMap").setView([19.076,72.8777],10);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(salonMap);salonMarkers=L.featureGroup().addTo(salonMap)}setTimeout(()=>salonMap.invalidateSize(),150);return true}
function salonAddress(d){return [d.address,d.area,d.city,d.state,"India"].filter(Boolean).join(", ")}
function distanceKm(a,b){const rad=v=>v*Math.PI/180,R=6371,dl=rad(b.lat-a.lat),dn=rad(b.lng-a.lng),x=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
async function geocodeSalon(doc){const d=doc.data(),key=salonAddress(d);if(!key.trim()||key==="India")return null;if(salonGeoCache[key])return salonGeoCache[key];try{const response=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(key),{headers:{Accept:"application/json"}});if(!response.ok)return null;const data=await response.json();if(!data.length)return null;const point={lat:Number(data[0].lat),lng:Number(data[0].lon)};salonGeoCache[key]=point;return point}catch(e){console.warn("Salon map geocode failed",e);return null}}
async function plotSalonsOnMap(docs){
 if(!initSalonMap())return [];
 salonMarkers.clearLayers();let mapped=0,unmapped=0;mapStatus("सभी LIVE सैलून की लोकेशन मैप पर खोजी जा रही है…");
 const bounds=[],located=[];
 for(let i=0;i<docs.length;i++){
  const doc=docs[i],data=doc.data(),point=await geocodeSalon(doc);
  if(point){
   const marker=L.marker([point.lat,point.lng]).bindPopup("<b>"+esc(data.name)+"</b><br>"+esc([data.area,data.city,data.state].filter(Boolean).join(", "))+ '<br><a href="https://www.google.com/maps/dir/?api=1&destination='+point.lat+','+point.lng+'" target="_blank" rel="noopener">रास्ता देखें / Get directions</a>');
   salonMarkers.addLayer(marker);bounds.push([point.lat,point.lng]);located.push({doc,point,marker});mapped++;
  }else unmapped++;
  // Nominatim public service policy: keep uncached lookups at about one request per second.
  if(i<docs.length-1)await new Promise(resolve=>setTimeout(resolve,1050));
 }
 window.salonLocated=located;
 if(userCoords){
  if(userMapMarker)salonMap.removeLayer(userMapMarker);
  userMapMarker=L.circleMarker([userCoords.lat,userCoords.lng],{radius:9,color:"#176b91",fillColor:"#38bdf8",fillOpacity:1,weight:3}).bindPopup("आपकी वर्तमान लोकेशन").addTo(salonMap);
  bounds.push([userCoords.lat,userCoords.lng]);located.forEach(item=>item.distance=distanceKm(userCoords,item.point));located.sort((x,y)=>x.distance-y.distance);
 }
 if(bounds.length)salonMap.fitBounds(bounds,{padding:[28,28],maxZoom:13});
 mapStatus(mapped+" LIVE सैलून मैप पर दिख रहे हैं।"+(unmapped?" "+unmapped+" सैलून का पता map पर locate नहीं हो पाया।":""));
 return located;
}
function showSalonOnMap(id){const item=(window.salonLocated||[]).find(x=>x.doc.id===id);if(!item){mapStatus("इस सैलून का सही map address उपलब्ध नहीं है।");return}if(!initSalonMap())return;salonMap.setView([item.point.lat,item.point.lng],16);item.marker.openPopup();$("salonMap").scrollIntoView({behavior:"smooth",block:"center"});const directions="https://www.google.com/maps/dir/?api=1&destination="+item.point.lat+","+item.point.lng+(userCoords?"&origin="+userCoords.lat+","+userCoords.lng:"");const status=$("mapStatus");if(status){status.innerHTML="Selected: "+esc(item.doc.data().name)+' · <a href="'+directions+'" target="_blank" rel="noopener">Google Maps में रास्ता खोलें</a>'}}

function requestSalonLocation(){if(!navigator.geolocation){mapStatus("इस डिवाइस में लोकेशन उपलब्ध नहीं है।");return}mapStatus("आपकी लोकेशन की अनुमति का इंतज़ार है…");navigator.geolocation.getCurrentPosition(pos=>{userCoords={lat:pos.coords.latitude,lng:pos.coords.longitude};if(initSalonMap()){salonMap.setView([userCoords.lat,userCoords.lng],12);if(userMapMarker)salonMap.removeLayer(userMapMarker);userMapMarker=L.circleMarker([userCoords.lat,userCoords.lng],{radius:9,color:"#176b91",fillColor:"#38bdf8",fillOpacity:1,weight:3}).bindPopup("आपकी वर्तमान लोकेशन").addTo(salonMap);if(salonMarkers&&salonMarkers.getLayers().length){const b=salonMarkers.getBounds();b.extend([userCoords.lat,userCoords.lng]);salonMap.fitBounds(b,{padding:[28,28],maxZoom:13})}}mapStatus("लोकेशन मिल गई। आसपास के LIVE सैलून दूरी के अनुसार दिखाए जा रहे हैं।");loadSalons().catch(err=>{console.error("Nearby salon refresh failed",err);$("nearbyStatus").textContent="Nearby सूची अपडेट नहीं हुई। कृपया दोबारा प्रयास करें।"})},err=>{const message=err.code===1?"लोकेशन अनुमति नहीं मिली। Browser में Location Allow करें। नीचे सभी LIVE सैलून की सूची उपलब्ध है।":"लोकेशन नहीं मिल सकी। नीचे सभी LIVE सैलून की सूची उपलब्ध है।";mapStatus(message);$("nearbyStatus").textContent=message},{enableHighAccuracy:true,timeout:12000,maximumAge:300000})}
function salonCard(x){const d=x.data(),imageUrl=safeImageUrl(d.imageUrl)?esc(d.imageUrl):"";return '<article class="card" role="button" tabindex="0" aria-label="Open '+esc(d.name)+' salon page" style="cursor:pointer" onclick="openSalon(&quot;'+x.id+'&quot;)" onkeydown="if(event.key===&quot;Enter&quot;||event.key===&quot; &quot;){event.preventDefault();openSalon(&quot;'+x.id+'&quot;)}">'+(imageUrl?'<img src="'+imageUrl+'" alt="Salon photo" loading="lazy" decoding="async">':'<div class="art" style="min-height:105px;font-size:45px">💇‍♀️</div>')+'<h3>'+esc(d.name)+'</h3><p class="muted">'+esc([d.area,d.city,d.state].filter(Boolean).join(", "))+'</p><span class="badge">LIVE</span><p class="muted small" style="margin-top:10px">पूरी जानकारी देखने के लिए क्लिक करें →</p></article>'}
async function loadSalons(){
 try{
  const snap=await db.collection("publicSalons").get();
  const q=$("search").value.trim().toLowerCase();
  const matches=x=>!q||["name","area","city","state","address"].some(k=>String(x.data()[k]||"").toLowerCase().includes(q));
  const docs=snap.docs.filter(x=>isLive(x.data())&&matches(x));
  docs.sort((a,b)=>(b.data().createdAt?.seconds||0)-(a.data().createdAt?.seconds||0));
  const emptyHtml=q
   ?'<p class="muted" style="grid-column:1/-1">“'+esc(q)+'” से कोई LIVE salon नहीं मिला। नाम, area, city या address जाँचें।</p>'
   :'<p class="muted" style="grid-column:1/-1">अभी कोई LIVE salon उपलब्ध नहीं है। नए salons Admin की मंज़ूरी के बाद यहाँ दिखाई देंगे।</p>';
  $("salonList").innerHTML=docs.map(x=>salonCard(x)).join("")||emptyHtml;
 }catch(e){
  console.error(e);
  $("salonList").textContent="Salon list लोड नहीं हुई। Firestore Rules या इंटरनेट कनेक्शन जाँचें।";
 }
}
window.openSalon=async id=>{
 const d=await db.collection("publicSalons").doc(id).get();
 if(!d.exists||!isLive(d.data()))return;
 selectedSalon={id,...d.data()};
 $("brandName").textContent=selectedSalon.name;
 $("brandLink").setAttribute("aria-label",selectedSalon.name+" home");
 document.title=selectedSalon.name+" | MY SALON";
 $("salons").classList.add("hidden");
 $("salonDetail").hidden=false;
 $("mainNav").querySelectorAll("a").forEach(a=>a.remove());$("mainNav").insertAdjacentHTML("afterbegin", '<a href="#shopHome">Home</a><a href="#shopAbout">About</a><a href="#shopServices">Services</a><a href="#shopContact">Contact</a>');
 const s=await db.collection("salonServices").where("salonId","==",id).where("active","==",true).limit(80).get();
 services=s.docs.map(x=>({id:x.id,...x.data()}));
 const offers=await db.collection("salonOffers").where("salonId","==",id).where("active","==",true).limit(30).get();
 const image=safeImageUrl(selectedSalon.imageUrl)||"https://my-salon.vercel.app/images/image2.WebP";
 const phone=String(selectedSalon.phone||selectedSalon.whatsapp||"").replace(/\D/g,"");
 const phoneHref=phone?"tel:"+phone:"#shopContact";
 const address=[selectedSalon.address,selectedSalon.area,selectedSalon.city,selectedSalon.state].filter(Boolean).join(", ");
 const hours=selectedSalon.openingHours||"Monday to Saturday - 9am to 6pm\nSunday - Closed";
 const facebook=safeImageUrl(selectedSalon.facebookUrl);
 $("detailBody").innerHTML=
 '<div class="shop-site">'+
 '<div class="shop-nav"><a href="#shopHome">Home</a><a href="#shopAbout">About</a><a href="#shopServices">Services</a><a href="#shopContact">Contact</a></div>'+
 '<section class="shop-hero" id="shopHome"><div class="shop-hero-copy"><span class="shop-kicker">Beauty, Cosmetics and Personal Care</span><h1>'+esc(selectedSalon.name)+'</h1><p class="shop-copy">'+esc(selectedSalon.tagline||"Beauty, Cosmetics and Personal Care")+'</p><a class="shop-call" href="'+esc(phoneHref)+'">CALL US</a></div><div class="shop-hero-photo"><img src="'+esc(image)+'" alt="'+esc(selectedSalon.name)+' salon" onerror="this.onerror=null;this.src=\'https://my-salon.vercel.app/images/image2.WebP\'"></div></section>'+
 '<section class="shop-section shop-about" id="shopAbout"><h2>Our success secret</h2><p class="shop-copy">'+esc(selectedSalon.description||"We hold the belief that each individual deserves to possess luscious and healthy hair, which is why we have created a variety of hair care services that cater to the distinct requirements and preferences of every client. Our proficient team of stylists are committed to providing top-notch care and attention, ensuring that you receive the finest quality service.")+'</p></section>'+
 '<section class="shop-section" id="shopServices"><h2>Our Services</h2><div class="shop-service-grid">'+(services.map(x=>'<article class="shop-service"><h3>'+esc(x.name)+'</h3><p class="shop-copy">'+esc(x.description||"Professional salon care")+'</p><p class="shop-price">'+money(x.price)+'</p><button class="btn" onclick="bookService(\''+x.id+'\')">Book Appointment</button></article>').join("")||'<p class="shop-copy">Services will be updated by this salon.</p>')+'</div>'+
 (offers.size?'<h2 style="margin-top:34px">Special Offers</h2><div class="shop-service-grid">'+offers.docs.map(x=>'<article class="shop-service"><h3>'+esc(x.data().title)+'</h3><p class="shop-copy">'+esc(x.data().details||"")+'</p></article>').join("")+'</div>':"")+'</section>'+
 '<section class="shop-section"><h2>Testimonials</h2><div class="shop-testimonial">We value every customer and every visit. Customer feedback will be shared here as this salon collects reviews.</div></section>'+
 '<section class="shop-section" id="shopVisit"><h2>Visit Us Today / हमारे सैलून तक आएँ</h2><div style="width:100%;height:320px;border-radius:16px;overflow:hidden;margin:14px 0"><iframe title="Salon location map" width="100%" height="100%" style="border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q='+encodeURIComponent(address||[selectedSalon.area,selectedSalon.city,selectedSalon.state,"India"].filter(Boolean).join(", "))+'&output=embed"></iframe></div><a class="btn" style="display:inline-block" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(address||[selectedSalon.area,selectedSalon.city,selectedSalon.state,"India"].filter(Boolean).join(", "))+'" target="_blank" rel="noopener">📍 Get Directions / रास्ता देखें</a><div class="shop-info-grid"><div class="shop-info-card"><h3>Opening Hours</h3><p class="shop-copy">'+esc(hours).replace(/\n/g,"<br>")+'</p></div><div class="shop-info-card" id="shopContact"><h3>Get In Touch</h3><p class="shop-copy">'+esc(address||"Contact the salon for its address")+'</p>'+(phone?'<a class="shop-contact-link" href="tel:'+esc(phone)+'">'+esc(selectedSalon.phone||selectedSalon.whatsapp)+'</a>':"")+(selectedSalon.whatsapp?'<a class="shop-contact-link" href="https://wa.me/'+esc(phone)+'" target="_blank" rel="noopener">WhatsApp</a>':"")+(facebook?'<a class="shop-contact-link" href="'+esc(facebook)+'" target="_blank" rel="noopener">Facebook</a>':"")+'</div></div></section>'+
 '</div>';
 $("detailBody").scrollIntoView({behavior:"smooth",block:"start"});
}
function returnToMarketplace(){$("salonDetail").hidden=true;$("salons").classList.remove("hidden");$("brandName").textContent="MY SALON";$("brandLink").setAttribute("aria-label","MY SALON home");$("mainNav").querySelectorAll("a").forEach(a=>a.remove());$("mainNav").insertAdjacentHTML("afterbegin", '<a href="#salons">Salons</a><a href="#services">Services</a><a href="#register">Register</a>');document.title="MY SALON | Beauty • Style • Care";window.scrollTo({top:0,behavior:"smooth"})}$("backSalons").onclick=returnToMarketplace;$("brandLink").onclick=e=>{e.preventDefault();returnToMarketplace()};
window.bookService=async serviceId=>{
 if(!user)return alert("Appointment के लिए पहले Google Login करें।");
 const service=services.find(x=>x.id===serviceId);
 if(!service||service.active!==true)return alert("यह service अभी उपलब्ध नहीं है।");
 if(!selectedSalon||!isLive(selectedSalon))return alert("यह salon अभी booking के लिए उपलब्ध नहीं है।");
 const date=prompt("Appointment date और time लिखें (जैसे 20/11/2026 5:00 PM)");
 if(!date)return;
 const dateText=date.trim();
 if(dateText.length<5||dateText.length>80)return alert("Date और time 5 से 80 अक्षरों में लिखें।");
 const phone=prompt("अपना 10 अंकों का मोबाइल नंबर");
 if(!phone||!/^\d{10}$/.test(phone.trim()))return alert("सही 10 अंकों का मोबाइल नंबर डालें।");
 try{
  const ref=await db.collection("appointments").add({
   salonId:selectedSalon.id,salonName:selectedSalon.name,serviceId:service.id,
   serviceName:service.name,price:service.price,customerUid:user.uid,
   customerName:user.displayName||"",customerPhone:phone.trim(),
   dateText,status:"PENDING",createdAt:firebase.firestore.FieldValue.serverTimestamp()
  });
  const msg=encodeURIComponent("MY SALON appointment request\n"+selectedSalon.name+"\n"+service.name+" · "+money(service.price)+"\nDate: "+dateText+"\nCustomer: "+(user.displayName||"")+"\nBooking ID: "+ref.id);
  const wa=String(selectedSalon.whatsapp||"").replace(/\D/g,"");
  const waNumber=wa.length===10?"91"+wa:wa;
  if(waNumber.length>=10&&waNumber.length<=15)window.open("https://wa.me/"+waNumber+"?text="+msg,"_blank","noopener");
  alert("Appointment request भेज दी गई। Salon confirmation का इंतज़ार करें।");
 }catch(err){alert("Booking नहीं हुई: "+err.message)}
};
let salonSearchTimer=null,lastSalonSearch="";
function runSalonSearch(){const value=$("search").value.trim();if(value===lastSalonSearch)return;lastSalonSearch=value;loadSalons();}
$("search").addEventListener("input",()=>{
 clearTimeout(salonSearchTimer);
 salonSearchTimer=setTimeout(runSalonSearch,180);
});
$("search").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(salonSearchTimer);runSalonSearch()}});
$("registerForm").onsubmit=async e=>{e.preventDefault();if(!user)return note("registerStatus","पहले Google Login करें।",true);const f=new FormData(e.target),d=Object.fromEntries(f.entries());d.imageUrl="";const message="MY SALON - New registration\\nSalon: "+d.name+"\\nOwner: "+d.ownerName+"\\nMobile: "+d.phone+"\\nArea: "+d.area+"\\nCity: "+d.city+"\\nState: "+d.state+"\\nAddress: "+(d.address||"Not provided");const waUrl="https://wa.me/919112170192?text="+encodeURIComponent(message);const waWindow=window.open("about:blank","_blank");try{const existing=await db.collection("salons").where("ownerUid","==",user.uid).limit(1).get();if(!existing.empty)throw Error("इस Google अकाउंट से salon registration पहले से मौजूद है।");const ref=await db.collection("salons").add({...d,ownerUid:user.uid,status:"WAITING_APPROVAL",paymentStatus:"AWAITING_ADMIN_PAYMENT",planFee:599,createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()});mySalon={id:ref.id,...d,ownerUid:user.uid,status:"WAITING_APPROVAL",paymentStatus:"AWAITING_ADMIN_PAYMENT"};role="pending-owner";if(ownerSalonWatch)ownerSalonWatch();ownerSalonWatch=db.collection("salons").doc(ref.id).onSnapshot(doc=>{if(!doc.exists)return;mySalon={id:doc.id,...doc.data()};const next=String(mySalon.status||"").toUpperCase(),nextRole=["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED"].includes(next)?"pending-owner":"owner";if(nextRole!==role){role=nextRole;$("dashBtn").textContent=role==="owner"?"🏪 Owner":"⏳ Waiting for Approval";if(!$("dashboard").classList.contains("hidden"))showDashboard()}},err=>console.warn("Salon approval live update failed",err));$("dashBtn").textContent="⏳ Waiting for Approval";$("dashBtn").classList.remove("hidden");note("registerStatus","Registration Firebase में सेव हो गया। Status: Waiting for Approval.");if(waWindow){waWindow.location.href=waUrl}else{const link=document.createElement("a");link.href=waUrl;link.target="_blank";link.rel="noopener";link.textContent="WhatsApp पर Admin को registration भेजें";$("registerStatus").appendChild(document.createElement("br"));$("registerStatus").appendChild(link)}e.target.reset();await showDashboard()}catch(err){if(waWindow)waWindow.close();note("registerStatus",err.message||"Registration सेव नहीं हुआ।",true)}};const loginAction=window.startSalonLogin;
$("closeDash").onclick=()=>{if(routePath==="/admin"){location.href="/";return}$("dashboard").classList.add("hidden")};
$("dashBtn").onclick=()=>{if(role==="admin"){location.href="/admin";return}showDashboard()};
$("registerForm").querySelector("button").disabled=false;
let ownerSalonWatch=null;auth.onAuthStateChanged(async u=>{if(ownerSalonWatch){ownerSalonWatch();ownerSalonWatch=null}user=u;document.body.classList.toggle("guest-view",!u);document.body.classList.remove("admin-view");role=null;mySalon=null;$("login").textContent=u?"Logout":"Login";$("dashBtn").classList.add("hidden");if(!u){if(routePath==="/admin"){$("dashboard").classList.remove("hidden");$("dashTitle").textContent="Admin Login Required";$("roleTag").textContent="ADMIN ONLY";$("dashIntro").textContent="Admin dashboard खोलने के लिए header में Login दबाकर अधिकृत Admin account से sign in करें।";$("dashBody").innerHTML='<div class="panel admin-login-panel"><h3>Super Admin Login / सुपर एडमिन लॉगिन</h3><p>Admin Dashboard खोलने के लिए नीचे दिए गए बटन से Google में अपने अधिकृत Admin खाते से Login करें।</p><button class="btn" id="adminLoginButton" type="button">Continue with Google Login</button><p class="muted small">केवल ngogrant454@gmail.com या zaradigitalseva@gmail.com खाते को अनुमति है।</p></div>';$("adminLoginButton").onclick=()=>window.startSalonLogin()}return}const email=(u.email||"").toLowerCase();if(ADMINS.includes(email)){role="admin"}else{try{const own=await db.collection("salons").where("ownerUid","==",u.uid).limit(5).get();const record=own.docs.find(x=>x.data().ownerUid===u.uid);if(record){mySalon={id:record.id,...record.data()};const st=String(mySalon.status||"").toUpperCase();role=["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED"].includes(st)?"pending-owner":"owner";ownerSalonWatch=db.collection("salons").doc(record.id).onSnapshot(doc=>{if(!doc.exists)return;mySalon={id:doc.id,...doc.data()};const next=String(mySalon.status||"").toUpperCase(),nextRole=["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW","REJECTED"].includes(next)?"pending-owner":"owner";if(nextRole!==role){role=nextRole;$("dashBtn").textContent=role==="owner"?"🏪 Owner":"⏳ Waiting for Approval";if(!$("dashboard").classList.contains("hidden"))showDashboard()}else if(role==="owner"&&!$("dashboard").classList.contains("hidden")&&dashTab==="overview")ownerDashboard().catch(console.error)},err=>console.warn("Salon approval live update failed",err))}else role="customer"}catch(err){console.error("Role lookup failed",err);role="customer"}}if(routePath==="/admin"&&role!=="admin"){alert("यह पेज केवल Admin के लिए है।");location.replace("/");return}document.body.classList.toggle("admin-view",role==="admin");$("dashBtn").textContent=role==="admin"?"🛡️ Admin":role==="owner"?"🏪 Owner":role==="pending-owner"?"💳 Registration Payment":"👤 Customer";$("dashBtn").classList.remove("hidden");if(routePath==="/admin"&&role==="admin"){showDashboard()}});
function tabButtons(tabs){return '<div class="tabs">'+tabs.map(t=>'<button class="'+(dashTab===t[0]?'active':'')+'" onclick="setTab(\''+t[0]+'\')">'+t[1]+'</button>').join("")+'</div><div id="tabContent"></div>'}
window.setTab=t=>{dashTab=t;showDashboard()};
async function showDashboard(){if(!user)return; $("dashboard").classList.remove("hidden");$("dashboard").scrollIntoView({behavior:"smooth"});$("dashTitle").textContent=role==="admin"?"Super Admin Dashboard":role==="owner"?"Shop Owner Dashboard":"Customer Dashboard";$("roleTag").textContent=String(role||"customer").toUpperCase();$("dashIntro").textContent=role==="admin"?"Super Admin · "+user.email:role==="pending-owner"?"Registration status: "+(mySalon.status||"PENDING_PAYMENT"):"नमस्ते "+(user.displayName||user.email);if(role==="admin")return adminDashboard();if(role==="owner")return ownerDashboard();if(role==="pending-owner")return pendingOwnerDashboard();return customerDashboard()}
async function adminDashboard(){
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
  const records=snap.docs.map(x=>({id:x.id,d:x.data()||{}}));
  let syncWarning="";
  try{await syncPublicSalonsOnce()}catch(syncErr){syncWarning="Public listing sync नहीं हुआ: "+syncErr.message}
  const count=(fn)=>records.filter(x=>fn(x.d)).length;
  const isPending=d=>["WAITING_APPROVAL","PENDING_PAYMENT","PENDING_REVIEW"].includes(String(d.status||"").toUpperCase());
  const isSubmitted=d=>["SUBMITTED_FOR_REVIEW","RENEWAL_REVIEW"].includes(String(d.paymentStatus||"").toUpperCase());
  const isRejectedOrSuspended=d=>["REJECTED","SUSPENDED"].includes(String(d.status||"").toUpperCase())||String(d.paymentStatus||"").toUpperCase()==="REJECTED";
  const cards=[
   ["Total Salons",records.length],["Salon Approval",count(d=>isPending(d)&&!isSubmitted(d))],
   ["Payment Verification",count(isSubmitted)],["LIVE Salons",count(isLive)],
   ["Rejected",count(d=>String(d.status||"").toUpperCase()==="REJECTED")],
   ["Suspended",count(d=>String(d.status||"").toUpperCase()==="SUSPENDED")]
  ];
  const cardHtml='<div class="grid" style="margin:12px 0">'+cards.map(x=>'<div class="card"><p class="muted">'+x[0]+'</p><h2 style="margin:4px 0">'+x[1]+'</h2></div>').join("")+'</div>';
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
  c.innerHTML=(dashTab==="overview"?cardHtml:'')+searchHtml+'<div id="adminRows" class="list"></div>';
  $("adminSearch").oninput=drawRows;
  $("refreshAdmin").onclick=()=>showDashboard();
  drawRows();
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
function applyPublicRoute(){const path=location.pathname.replace(/\/+$/,'')||'/';document.body.classList.remove('route-home','route-about','route-services','route-contact','route-salons','route-register');const page=path==='/about'?'about':path==='/services'?'services':path==='/contact'?'contact':path==='/salons'?'salons':path==='/register'?'register':'home';document.body.classList.add('route-'+page);document.title=page==='home'?'MY SALON | Beauty • Style • Care':page==='about'?'About Us | MY SALON':page==='services'?'Our Services | MY SALON':page==='contact'?'Contact Us | MY SALON':'All Salons | MY SALON';}
const menuToggle=document.getElementById("menuToggle"),mainNav=document.getElementById("mainNav");if(menuToggle&&mainNav){menuToggle.addEventListener("click",()=>{const opened=mainNav.classList.toggle("is-open");menuToggle.setAttribute("aria-expanded",String(opened));menuToggle.setAttribute("aria-label",opened?"Close menu":"Open menu");menuToggle.textContent=opened?"×":"☰";});mainNav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{mainNav.classList.remove("is-open");menuToggle.setAttribute("aria-expanded","false");menuToggle.setAttribute("aria-label","Open menu");menuToggle.textContent="☰";}));}document.querySelectorAll('#mainNav a').forEach(a=>a.addEventListener('click',e=>{const u=new URL(a.href,location.origin);if(u.origin!==location.origin)return;e.preventDefault();history.pushState({},'',u.pathname);applyPublicRoute();window.scrollTo({top:0,behavior:'smooth'});}));window.addEventListener('popstate',applyPublicRoute);applyPublicRoute();
loadSalons();
let publicSalonLiveUnsubscribe=null;if(db&&location.pathname.replace(/\/+$/,"")==="/salons"){publicSalonLiveUnsubscribe=db.collection("publicSalons").onSnapshot(()=>{loadSalons().catch(err=>console.warn("Live salon list refresh failed",err))},err=>console.warn("Live salon listener failed",err));}
const locateSalonButton=document.getElementById("locateSalons");if(locateSalonButton){locateSalonButton.onclick=()=>{mapStatus("लोकेशन बटन दबाया गया। अनुमति माँगी जा रही है…");requestSalonLocation()};}
// Location is requested only after the visitor taps the location button.
// CALL US is a normal /salons link so navigation works even if client-side handlers fail.
