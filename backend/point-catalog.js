/* Catalog of supported Swiss Ephemeris objects. Themes are interpretive labels only. */
(()=>{
 const $=s=>document.querySelector(s),box=$('#point-options'),category=$('#point-category'),search=$('#point-search');
 if(!box||!category||!search)return;
 const entries=[
 ['Chiron',2060,'Centaur','Challenge & growth|Major asteroids'],
 ['Pholus',5145,'Centaur','Challenge & growth|Fate & turning points'],
 ['Ceres',1,'Dwarf planet','Family & care|Major asteroids'],
 ['Pallas',2,'Asteroid','Career & vocation|Major asteroids'],
 ['Juno',3,'Asteroid','Love & relationship|Major asteroids'],
 ['Vesta',4,'Asteroid','Karma & spiritual reflection|Career & vocation|Major asteroids'],
 ['Hygiea',10,'Asteroid','Challenge & growth|Major asteroids'],
 ['Astraea',5,'Asteroid','Challenge & growth|Major asteroids'],
 ['Iris',7,'Asteroid','Beauty & creativity|Career & vocation'],
 ['Psyche',16,'Asteroid','Love & relationship|Karma & spiritual reflection'],
 ['Amor',1221,'Asteroid','Love & relationship'],
 ['Union',1585,'Asteroid','Love & relationship'],
 ['Sappho',80,'Asteroid','Love & relationship|Beauty & creativity'],
 ['Aphrodite',1388,'Asteroid','Love & relationship|Beauty & creativity'],
 ['Apollo',1862,'Asteroid','Beauty & creativity|Fame & reputation'],
 ['Fortuna',19,'Asteroid','Abundance & opportunity|Fate & turning points'],
 ['Fama',408,'Asteroid','Fame & reputation|Career & vocation'],
 ['Karma',3811,'Asteroid','Karma & spiritual reflection'],
 ['Nemesis',128,'Asteroid','Challenge & growth|Karma & spiritual reflection'],
 ['Eros',433,'Asteroid','Love & relationship'],
 ['Medusa',149,'Asteroid','Challenge & growth|Fate & turning points'],
 ['Nessus',7066,'Centaur','Challenge & growth|Karma & spiritual reflection'],
 ['Dejanira',157,'Asteroid','Challenge & growth|Love & relationship'],
 ['Apophis',99942,'Asteroid','Challenge & growth|Fate & turning points'],
 ['Algol',null,'Fixed star','Challenge & growth|Fate & turning points'],
 ['Mean lunar nodes',null,'Mean lunar node pair','Fate & turning points|Karma & spiritual reflection'],
 ['True lunar nodes',null,'True lunar node pair','Fate & turning points|Karma & spiritual reflection'],
 ['Mean Black Moon Lilith',null,'Mean lunar apogee','Challenge & growth|Karma & spiritual reflection'],
 ['True Black Moon Lilith',null,'Osculating lunar apogee','Challenge & growth|Karma & spiritual reflection'],
 ['Part of Fortune',null,'Calculated lot','Abundance & opportunity|Fate & turning points']
 ];
 const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o};
 category.append(option('all','All supported objects'));
 [...new Set(entries.flatMap(e=>e[3].split('|')))].sort().forEach(t=>category.append(option(t,t)));
 const rows=[];
 for(const [name,num,type,categories] of entries){
  const label=document.createElement('label');label.className='point-option';
  const input=document.createElement('input');input.type='checkbox';input.name='points';input.value=name;
  const span=document.createElement('span'),title=document.createElement('strong'),detail=document.createElement('small');
  title.textContent=name;detail.textContent=type+(num?' · '+num:'');span.append(title,detail);label.append(input,span);box.append(label);
  rows.push({name,num,type,categories:categories.split('|'),input,label});
 }
 function draw(){
  const q=search.value.trim().toLowerCase(),cat=category.value;
  let shown=0;
  for(const r of rows){
   const visible=(cat==='all'||r.categories.includes(cat))&&(!q||[r.name,r.num||'',r.type].join(' ').toLowerCase().includes(q));r.label.hidden=!visible;if(visible)shown++;
  }
  $('#point-count').textContent=rows.filter(r=>r.input.checked).length+' selected of '+rows.length+' supported · '+shown+' shown';
 }
 function bulk(value){
  const changed=rows.filter(r=>r.input.checked!==value);
  changed.forEach(r=>r.input.checked=value);if(changed.length)box.dispatchEvent(new Event('change',{bubbles:true}));draw();
 }
 $('#point-select-all').onclick=()=>bulk(true);$('#point-clear-all').onclick=()=>bulk(false);
 category.onchange=draw;search.oninput=draw;box.addEventListener('change',draw);
 addEventListener('starstruck:points-restored',draw);draw();
})();
