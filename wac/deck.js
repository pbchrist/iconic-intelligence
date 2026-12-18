(function(){
  var slides=[].slice.call(document.querySelectorAll('.slide'));
  var canvas=document.getElementById('canvas');
  var count=document.getElementById('count');
  var i=0;
  function fit(){
    var s=Math.min(window.innerWidth/1920,window.innerHeight/1080);
    canvas.style.transform='scale('+s+')';
  }
  function show(n){
    i=Math.max(0,Math.min(slides.length-1,n));
    slides.forEach(function(el,k){el.classList.toggle('on',k===i);});
    count.textContent=(i+1)+' / '+slides.length;
    if(history.replaceState)history.replaceState(null,'','#'+(i+1));
  }
  document.getElementById('prev').onclick=function(e){e.stopPropagation();show(i-1);};
  document.getElementById('next').onclick=function(e){e.stopPropagation();show(i+1);};
  document.addEventListener('keydown',function(e){
    if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].indexOf(e.key)>-1){e.preventDefault();show(i+1);}
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].indexOf(e.key)>-1){e.preventDefault();show(i-1);}
    else if(e.key==='Home')show(0);else if(e.key==='End')show(slides.length-1);
    else if(e.key==='f'&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen();
  });
  document.getElementById('stage').addEventListener('click',function(e){
    show(e.clientX>window.innerWidth/3?i+1:i-1);
  });
  var x0=null;
  document.addEventListener('touchstart',function(e){x0=e.touches[0].clientX;},{passive:true});
  document.addEventListener('touchend',function(e){
    if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;
    if(Math.abs(dx)>40)show(dx<0?i+1:i-1);
  });
  window.addEventListener('resize',fit);
  fit();
  var h=parseInt((location.hash||'').slice(1),10);
  show(isNaN(h)?0:h-1);
})();
