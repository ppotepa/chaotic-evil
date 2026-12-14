'use strict';
// The wallpaper follows the game day (15:00-01:00): the night picture is palette-swapped into afternoon, evening, dusk and night.
// Only the sky bands, stars, moon, sun and town windows change; hills keep their colours (brightness per period). No-op without a DOM canvas.
const SKY=(()=>{
  const can=typeof document!=='undefined'&&typeof Image!=='undefined';   // browser API: a headless game has no page or images
  const BANDS={ // the 7 sky bands, top to bottom
    afternoon:[[74,144,216],[94,162,226],[116,180,235],[140,197,241],[164,211,245],[189,224,247],[214,236,250]],
    evening:[[62,76,138],[110,86,152],[164,98,148],[210,114,124],[238,142,106],[246,178,104],[250,208,136]],
    dusk:[[20,26,60],[30,37,82],[45,49,102],[67,64,122],[94,77,136],[127,90,140],[160,106,142]]
  };
  const HILL={afternoon:[1.8,1.8,1.55],evening:[1.5,1.2,1.15],dusk:[1.15,1.1,1.25],night:[1,1,1]};
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
  let img=null,variants=null,layers=null,cur='',wanted='',front=0;
  function period(min){const m=min%1440,t=m<9*60?m+1440:m;return t<17.5*60?'afternoon':t<19.5*60?'evening':t<21*60?'dusk':'night'}
  function build(){
    const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.drawImage(img,0,0);const src=g.getImageData(0,0,w,h).data;
    const px=(x,y)=>{const i=(y*w+x)*4;return [src[i],src[i+1],src[i+2]]};
    // the sky is the first run of distinct colours down the left column; it ends where the hills start
    let skyEnd=0;const col=[];for(let y=0;y<h;y++){const p=px(0,y);if(!col.some(b=>same(b,p)))col.push(p);}
    const sky=col.slice(0,7);if(sky.length<7)return false;
    const bandAt=y=>{const p=px(0,y);return sky.findIndex(b=>same(b,p))};
    for(let y=0;y<h;y++)if(bandAt(y)>=0)skyEnd=y;
    const count=new Map();for(let i=0;i<src.length;i+=4){const k=src[i]+','+src[i+1]+','+src[i+2];count.set(k,(count.get(k)||0)+1)}
    const key=p=>p.join(',');
    // moon: the pale yellow colour; stars: light pixels of the sky rows that are not band colours; windows: warm yellow in the town
    let moon=null,win=null;const stars=new Set();
    for(const [k,n] of count){const p=k.split(',').map(Number);if(sky.some(b=>same(b,p)))continue;
      if(p[0]>200&&p[1]>200&&p[2]<190&&p[2]>140&&n>100)moon=k;else if(p[0]>190&&p[1]>160&&p[2]<140)win=k}
    const bandOf=new Int16Array(w*h).fill(-1);const kind=new Uint8Array(w*h); // 1 sky band, 2 star, 3 moon, 4 window
    const starPx=[];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=px(x,y),k=key(p),i=y*w+x,b=sky.findIndex(s=>same(s,p));
      if(b>=0){kind[i]=1;bandOf[i]=b}
      else if(k===moon){kind[i]=3;bandOf[i]=Math.max(0,bandAt(y))}
      else if(k===win)kind[i]=4;
      else if(y<=skyEnd&&bandAt(y)>=0&&p[0]>90&&(p[2]>150)){kind[i]=2;bandOf[i]=bandAt(y);starPx.push(i)}}
    // moon pixels sit on a band row; take the band of the row for the fill
    const wall=(x,y)=>{for(const [dx,dy] of [[-1,0],[1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const i=ny*w+nx;if(!kind[i])return px(nx,ny)}return [68,81,88]};
    // moon zone: bounding box of the moon colour plus a margin catches halo/outline pixels of other colours
    let mx0=w,my0=h,mx1=-1,my1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(kind[y*w+x]===3){if(x<mx0)mx0=x;if(x>mx1)mx1=x;if(y<my0)my0=y;if(y>my1)my1=y}
    if(mx1>=0){const M=4;for(let y=Math.max(0,my0-M);y<=Math.min(h-1,my1+M);y++){const b=bandAt(y);if(b<0)continue;
      for(let x=Math.max(0,mx0-M);x<=Math.min(w-1,mx1+M);x++){const i=y*w+x;if(kind[i]!==1&&kind[i]!==4){kind[i]=3;bandOf[i]=b}}}}
    for(let n=starPx.length-1;n>=0;n--)if(kind[starPx[n]]!==2)starPx.splice(n,1);
    const out={};
    for(const per of ['afternoon','evening','dusk','night']){
      const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cg=cv.getContext('2d');
      const im=cg.createImageData(w,h),d=im.data,pal=BANDS[per],hm=HILL[per];
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=y*w+x,o=i*4;let p=px(x,y);const k=kind[i];
        if(per!=='night'){
          if(k===1||k===3||k===2)p=pal[bandAt(y)>=0?bandAt(y):bandOf[i]];
          else if(k===4)p=per==='dusk'?p:wall(x,y);
          else p=[Math.min(255,p[0]*hm[0]),Math.min(255,p[1]*hm[1]),Math.min(255,p[2]*hm[2])];
        }
        d[o]=p[0];d[o+1]=p[1];d[o+2]=p[2];d[o+3]=255}
      // stars: dusk keeps a few of the higher ones, evening only the topmost; night keeps all
      if(per==='dusk'||per==='evening')starPx.forEach((i,n)=>{const y=Math.floor(i/w);
        const keep=per==='dusk'?(y<h*.28&&n%2===0):(y<h*.1&&n%3===0);
        if(keep){const o=i*4,p=px(i%w,y);d[o]=p[0];d[o+1]=p[1];d[o+2]=p[2]}});
      const disc=(cx,cy,r,col,rim)=>{for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const dd=x*x+y*y;if(dd>r*r+r*.6)continue;
        const X=cx+x,Y=cy+y;if(X<0||Y<0||X>=w||Y>=h)continue;const i=Y*w+X;if(kind[i]!==1&&kind[i]!==2&&kind[i]!==3)continue;
        const o=i*4,c=dd>(r-1)*(r-1)?rim:col;d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2]}};
      if(per==='afternoon'){disc(Math.round(w*.82),Math.round(h*.13),5,[255,246,190],[255,222,120])}
      if(per==='evening'){disc(Math.round(w*.78),Math.round(h*.52),7,[255,224,150],[255,170,90])}
      cg.putImageData(im,0,0);out[per]=cv.toDataURL('image/png');
    }
    variants=out;return true;
  }
  function mount(){
    const wp=document.querySelector('.wallpaper');if(!wp)return false;
    layers=[0,1].map(()=>{const d=document.createElement('div');d.className='sky-layer';wp.appendChild(d);return d});return true;
  }
  function apply(){
    if(!variants||!wanted||wanted===cur)return;
    const back=layers[1-front],top=layers[front];
    back.style.backgroundImage='url('+variants[wanted]+')';
    back.classList.add('on');
    const ORD=['afternoon','evening','dusk','night'],jump=cur&&Math.abs(ORD.indexOf(cur)-ORD.indexOf(wanted))>1;
    if(!cur||jump){top.classList.remove('on');top.style.transition='none';back.style.transition='none';void back.offsetWidth;requestAnimationFrame(()=>{top.style.transition='';back.style.transition=''})}
    else top.classList.remove('on');
    front=1-front;cur=wanted;
  }
  function init(){
    if(!can||img)return;
    try{const wp=document.querySelector('.wallpaper');if(!wp||!mount())return;
      const m=/url\(["']?(data:image\/[^"')]+)["']?\)/.exec(wp.style.backgroundImage||'');if(!m)return;
      img=new Image();img.onload=()=>{try{if(build())apply()}catch(e){variants=null}};img.src=m[1]}catch(e){img=null}
  }
  function paint(st){
    if(!can||!st||!Number.isFinite(st.minute))return;
    if(!img)init();
    wanted=period(st.minute);apply();
  }
  return {paint,period};
})();
