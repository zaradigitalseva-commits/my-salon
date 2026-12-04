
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
function applyPublicRoute(){const path=location.pathname.replace(/\/+$/,'')||'/';document.body.classList.remove('route-home','route-about','route-services','route-contact','route-salons','route-register');const page=path==='/about'?'about':path==='/services'?'services':path==='/contact'?'contact':path==='/salons'?'salons':path==='/register'?'register':'home';document.body.classList.add('route-'+page);document.title=page==='home'?'MY SALON | Beauty • Style • Care':page==='about'?'About Us | MY SALON':page==='services'?'Our Services | MY SALON':page==='contact'?'Contact Us | MY SALON':'All Salons | MY SALON';}
const menuToggle=document.getElementById("menuToggle"),mainNav=document.getElementById("mainNav");if(menuToggle&&mainNav){mainNav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{mainNav.classList.remove("is-open");menuToggle.setAttribute("aria-expanded","false");menuToggle.setAttribute("aria-label","Open menu");menuToggle.textContent="☰";}));}document.querySelectorAll('#mainNav a').forEach(a=>a.addEventListener('click',e=>{const u=new URL(a.href,location.origin);if(u.origin!==location.origin)return;e.preventDefault();history.pushState({},'',u.pathname);applyPublicRoute();window.scrollTo({top:0,behavior:'smooth'});}));window.addEventListener('popstate',applyPublicRoute);applyPublicRoute();
loadSalons();
let publicSalonLiveUnsubscribe=null;if(db&&location.pathname.replace(/\/+$/,"")==="/salons"){publicSalonLiveUnsubscribe=db.collection("publicSalons").onSnapshot(()=>{loadSalons().catch(err=>console.warn("Live salon list refresh failed",err))},err=>console.warn("Live salon listener failed",err));}
const locateSalonButton=document.getElementById("locateSalons");if(locateSalonButton){locateSalonButton.onclick=()=>{mapStatus("लोकेशन बटन दबाया गया। अनुमति माँगी जा रही है…");requestSalonLocation()};}
// Location is requested only after the visitor taps the location button.
// CALL US is a normal /salons link so navigation works even if client-side handlers fail.
