
(function(){
 const button=document.getElementById('scrollToTopButton');
 if(!button)return;
 let scheduled=false;
 function updateScrollButton(){
  const shouldShow=window.scrollY>240;
  button.classList.toggle('is-visible',shouldShow);
  button.setAttribute('aria-hidden',String(!shouldShow));
  scheduled=false;
 }
 window.addEventListener('scroll',function(){if(!scheduled){scheduled=true;window.requestAnimationFrame(updateScrollButton)}},{passive:true});
 window.addEventListener('pageshow',updateScrollButton);
 button.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});});
 updateScrollButton();
})();
