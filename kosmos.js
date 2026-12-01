/* Взлёт, 28.11.2026: касание слова "Взлёт" - рисуется заново. Только new.html. */
(function(){
  var w=document.querySelector('.kz-w');if(!w)return;
  var p=w.parentNode;p.style.cursor='pointer';p.setAttribute('title','Нажмите - слово нарисуется заново');
  var busy=false;
  p.addEventListener('click',function(){
    if(!document.documentElement.classList.contains('kz')||busy||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    busy=true;w.classList.add('kz-re');
    void w.getBoundingClientRect();
    w.classList.remove('kz-re');
    setTimeout(function(){busy=false},2800);
  });
})();

/* 01.12: переключатель вида в меню ⚙ */
(function(){
  var b=document.getElementById('kzBtn');if(!b)return;
  var h=document.documentElement;
  function lab(){b.textContent='Вид: '+(h.classList.contains('kz')?'космос':'строгий')}
  b.addEventListener('click',function(){
    var on=h.classList.toggle('kz');
    try{localStorage.setItem('vzKosmos',on?'1':'0')}catch(e){}
    lab();
  });
  lab();
})();
