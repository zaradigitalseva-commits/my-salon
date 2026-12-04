function salonCard(x){const d=x.data(),imageUrl=safeImageUrl(d.imageUrl)?esc(d.imageUrl):"",logoUrl=safeImageUrl(d.logoUrl)?esc(d.logoUrl):"";return '<article class="card" role="button" tabindex="0" aria-label="Open '+esc(d.name)+' salon page" style="cursor:pointer" onclick="openSalon(&quot;'+x.id+'&quot;)" onkeydown="if(event.key===&quot;Enter&quot;||event.key===&quot; &quot;){event.preventDefault();openSalon(&quot;'+x.id+'&quot;)}">'+(imageUrl?'<img src="'+imageUrl+'" alt="Salon photo" loading="lazy" decoding="async">':logoUrl?'<img src="'+logoUrl+'" alt="Salon logo" loading="lazy" decoding="async" style="object-fit:contain;background:#fff;padding:12px">':'<div class="art" style="min-height:105px;font-size:45px">💇‍♀️</div>')+(imageUrl&&logoUrl?'<img src="'+logoUrl+'" alt="Salon logo" loading="lazy" decoding="async" style="width:58px;height:58px;object-fit:contain;background:#fff;border-radius:50%;padding:5px;margin-top:-30px;margin-left:12px;position:relative;border:2px solid #fff">':'')+'<h3>'+esc(d.name)+'</h3><p class="muted">'+esc([d.area,d.city,d.state].filter(Boolean).join(", "))+'</p><span class="badge">LIVE</span><p class="muted small" style="margin-top:10px">पूरी जानकारी देखने के लिए क्लिक करें →</p></article>'}
let salonListUnsubscribe=null;
async function loadSalons(){
 try{
  if(salonListUnsubscribe)salonListUnsubscribe();
  salonListUnsubscribe=db.collection("publicSalons").onSnapshot(snap=>{
   const q=$("search").value.trim().toLowerCase();
   const matches=x=>!q||["name","area","city","state","address"].some(k=>String(x.data()[k]||"").toLowerCase().includes(q));
   const docs=snap.docs.filter(x=>isLive(x.data())&&matches(x));
   docs.sort((a,b)=>(b.data().createdAt?.seconds||0)-(a.data().createdAt?.seconds||0));
   const emptyHtml=q
    ?'<p class="muted" style="grid-column:1/-1">“'+esc(q)+'” से कोई LIVE salon नहीं मिला। नाम, area, city या address जाँचें।</p>'
    :'<p class="muted" style="grid-column:1/-1">अभी कोई LIVE salon उपलब्ध नहीं है। नए salons Admin की मंज़ूरी के बाद यहाँ दिखाई देंगे।</p>';
   $("salonList").innerHTML=docs.map(x=>salonCard(x)).join("")||emptyHtml;
  },err=>{console.error(err);$("salonList").textContent="Salon list लोड नहीं हुई। Firestore Rules या इंटरनेट कनेक्शन जाँचें।"});
 }catch(e){console.error(e);$("salonList").textContent="Salon list लोड नहीं हुई। "+e.message}
}
let publicSalonUnsubscribe=null,publicServiceUnsubscribe=null,publicOfferUnsubscribe=null;
window.openSalon=async id=>{
 try{
  const d=await db.collection("publicSalons").doc(id).get();
  if(!d.exists||!isLive(d.data()))return;
  selectedSalon={id,...d.data()};
  $("brandName").textContent=selectedSalon.name;
  $("brandLink").setAttribute("aria-label",selectedSalon.name+" home");
  document.title=selectedSalon.name+" | MY SALON";
  $("salons").classList.add("hidden");
  $("salonDetail").hidden=false;
  $("mainNav").querySelectorAll("a").forEach(a=>a.remove());
  $("mainNav").insertAdjacentHTML("afterbegin",'<a href="#shopHome">Home</a><a href="#shopAbout">About</a><a href="#shopServices">Services</a><a href="#shopContact">Contact</a>');
  if(publicSalonUnsubscribe)publicSalonUnsubscribe();
  if(publicServiceUnsubscribe)publicServiceUnsubscribe();
  if(publicOfferUnsubscribe)publicOfferUnsubscribe();
  const offersSnap=await db.collection("salonOffers").where("salonId","==",id).where("active","==",true).limit(30).get();
  const offers=offersSnap.docs.map(x=>({id:x.id,...x.data()}));
  const render=()=>{
   const phone=String(selectedSalon.phone||selectedSalon.whatsapp||"").replace(/\D/g,"");
   const phoneHref=phone?"tel:"+phone:"#shopContact";
   const address=[selectedSalon.address,selectedSalon.area,selectedSalon.city,selectedSalon.state].filter(Boolean).join(", ");
   const hours=selectedSalon.openingHours||"Monday to Saturday - 9am to 6pm\nSunday - Closed";
   const facebook=safeImageUrl(selectedSalon.facebookUrl);
   const cover=safeImageUrl(selectedSalon.imageUrl)||"https://my-salon.vercel.app/images/image2.WebP";
   $("detailBody").innerHTML='<div class="shop-site">'+
    '<div class="shop-nav"><a href="#shopHome">Home</a><a href="#shopAbout">About</a><a href="#shopServices">Services</a><a href="#shopContact">Contact</a></div>'+
    '<section class="shop-hero" id="shopHome"><div class="shop-hero-copy">'+(safeImageUrl(selectedSalon.logoUrl)?'<img src="'+esc(selectedSalon.logoUrl)+'" alt="'+esc(selectedSalon.name)+' logo" loading="lazy" style="width:88px;height:88px;object-fit:contain;background:#fff;border-radius:16px;padding:8px;margin-bottom:14px">':"")+'<span class="shop-kicker">Beauty, Cosmetics and Personal Care</span><h1>'+esc(selectedSalon.name)+'</h1><p class="shop-copy">'+esc(selectedSalon.tagline||"Beauty, Cosmetics and Personal Care")+'</p><a class="shop-call" href="'+esc(phoneHref)+'">CALL US</a></div><div class="shop-hero-photo"><img src="'+esc(cover)+'" alt="'+esc(selectedSalon.name)+' salon" onerror="this.onerror=null;this.src=\'https://my-salon.vercel.app/images/image2.WebP\'"></div></section>'+
    '<section class="shop-section shop-about" id="shopAbout"><h2>About / हमारे बारे में</h2><p class="shop-copy">'+esc(selectedSalon.description||"इस Salon की जानकारी जल्द अपडेट होगी।")+'</p></section>'+
    '<section class="shop-section" id="shopServices"><h2>Our Services / हमारी सेवाएँ</h2><div class="shop-service-grid">'+(services.map(x=>'<article class="shop-service">'+(safeImageUrl(x.imageUrl)?'<img src="'+esc(x.imageUrl)+'" alt="'+esc(x.name)+'" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px;margin-bottom:12px">':"")+'<h3>'+esc(x.name)+'</h3><p class="shop-copy">'+esc(x.description||"Professional salon care")+'</p><p class="shop-price">'+money(x.price)+'</p><button class="btn" onclick="bookService(\''+x.id+'\')">Book Appointment</button></article>').join("")||'<p class="shop-copy">इस Salon की Services जल्द जोड़ी जाएँगी।</p>')+'</div>'+
    (offers.length?'<h2 style="margin-top:34px">Special Offers</h2><div class="shop-service-grid">'+offers.map(x=>'<article class="shop-service"><h3>'+esc(x.title)+'</h3><p class="shop-copy">'+esc(x.details||"")+'</p></article>').join("")+'</div>':"")+'</section>'+
    '<section class="shop-section" id="shopContact"><h2>Contact / संपर्क करें</h2><div class="shop-info-grid"><div class="shop-info-card"><h3>Opening Hours</h3><p class="shop-copy">'+esc(hours).replace(/\n/g,"<br>")+'</p></div><div class="shop-info-card"><h3>Get In Touch</h3><p class="shop-copy">'+esc(address||"Salon से संपर्क करके पता पूछें")+'</p>'+(phone?'<a class="shop-contact-link" href="tel:'+esc(phone)+'">'+esc(selectedSalon.phone||selectedSalon.whatsapp)+'</a>':"")+(selectedSalon.whatsapp?'<a class="shop-contact-link" href="https://wa.me/'+esc(phone)+'" target="_blank" rel="noopener">WhatsApp</a>':"")+(facebook?'<a class="shop-contact-link" href="'+esc(facebook)+'" target="_blank" rel="noopener">Facebook</a>':"")+'</div></div><h3>Visit Us / रास्ता देखें</h3><div style="width:100%;height:300px;border-radius:16px;overflow:hidden;margin:14px 0"><iframe title="Salon location map" width="100%" height="100%" style="border:0" loading="lazy" src="https://maps.google.com/maps?q='+encodeURIComponent(address||[selectedSalon.area,selectedSalon.city,selectedSalon.state,"India"].filter(Boolean).join(", "))+'&output=embed"></iframe></div><a class="btn" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(address||[selectedSalon.area,selectedSalon.city,selectedSalon.state,"India"].filter(Boolean).join(", "))+'" target="_blank" rel="noopener">📍 Get Directions</a></section></div>';
  };
  publicSalonUnsubscribe=db.collection("publicSalons").doc(id).onSnapshot(snap=>{if(!snap.exists||!isLive(snap.data()))returnToMarketplace();else{selectedSalon={id,...snap.data()};render()}},err=>console.warn("Salon profile live update failed",err));
  publicServiceUnsubscribe=db.collection("salonServices").where("salonId","==",id).where("active","==",true).limit(80).onSnapshot(snap=>{services=snap.docs.map(x=>({id:x.id,...x.data()}));render()},err=>console.warn("Salon services live update failed",err));
  render();
  $("detailBody").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(err){console.error("Salon page load failed",err);alert("Salon Website लोड नहीं हुई: "+err.message)}
};
function returnToMarketplace(){if(publicSalonUnsubscribe){publicSalonUnsubscribe();publicSalonUnsubscribe=null}if(publicServiceUnsubscribe){publicServiceUnsubscribe();publicServiceUnsubscribe=null}if(publicOfferUnsubscribe){publicOfferUnsubscribe();publicOfferUnsubscribe=null}$("salonDetail").hidden=true;$("salons").classList.remove("hidden");$("brandName").textContent="MY SALON";$("brandLink").setAttribute("aria-label","MY SALON home");$("mainNav").querySelectorAll("a").forEach(a=>a.remove());$("mainNav").insertAdjacentHTML("afterbegin", '<a href="#salons">Salons</a><a href="#services">Services</a><a href="#register">Register</a>');document.title="MY SALON | Beauty • Style • Care";window.scrollTo({top:0,behavior:"smooth"})}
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
function initSalonUiEvents(){
 const backButton=$("backSalons"),brandLink=$("brandLink"),searchInput=$("search");
 if(backButton)backButton.onclick=returnToMarketplace;
 if(brandLink)brandLink.onclick=e=>{e.preventDefault();returnToMarketplace()};
 if(searchInput){
  searchInput.addEventListener("input",()=>{clearTimeout(salonSearchTimer);salonSearchTimer=setTimeout(runSalonSearch,180)});
  searchInput.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(salonSearchTimer);runSalonSearch()}});
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initSalonUiEvents,{once:true});else initSalonUiEvents();
