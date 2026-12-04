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
