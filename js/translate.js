
function googleTranslateElementInit(){
  new google.translate.TranslateElement({pageLanguage:'hi',includedLanguages:'hi,en',autoDisplay:false},'google_translate_element');
}
function changeSiteLanguage(language){
  if(!language)return;
  var select=document.querySelector('.goog-te-combo');
  if(select){select.value=language;select.dispatchEvent(new Event('change'));}
  else{
    window.__pendingSiteLanguage=language;
    if(!document.getElementById('googleTranslateScript')){
      var script=document.createElement('script');
      script.id='googleTranslateScript';
      script.src='https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.onerror=function(){alert('Language service अभी उपलब्ध नहीं है। कृपया दोबारा कोशिश करें।');};
      document.head.appendChild(script);
    }
  }
}
window.addEventListener('load',function(){
  var lang=document.getElementById('siteLanguage');
  if(lang){lang.value='';}
  var observer=new MutationObserver(function(){
    var select=document.querySelector('.goog-te-combo');
    if(select&&window.__pendingSiteLanguage){
      var language=window.__pendingSiteLanguage;
      window.__pendingSiteLanguage='';
      select.value=language;
      select.dispatchEvent(new Event('change'));
    }
  });
  observer.observe(document.documentElement,{childList:true,subtree:true});
});
