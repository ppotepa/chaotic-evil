'use strict';
// The windows and the chrome of the desktop belong to OS (shell/os.js, drawn by shell/page.js). What is left here are the two helpers of a
// window's position (the page shell calls them).
function fit(w){let d=$('#desktop');let x=Math.min(Math.max(3,parseFloat(w.style.left)||3),Math.max(3,d.clientWidth-parseFloat(w.style.width)-4));let y=Math.min(Math.max(3,parseFloat(w.style.top)||3),Math.max(3,d.clientHeight-parseFloat(w.style.height)-4));w.style.left=x+'px';w.style.top=y+'px'}
// A new window opens in the free area: below the title bar of the last one (so no title bar is ever covered), shifted to the right,
// and above the corner where EGO's balloon and the notices sit (bottom right).
function cascadeBox(pos){const d=$('#desktop'),DW=d.clientWidth||960,DH=d.clientHeight||686,tops=[...document.querySelectorAll('.win:not(.max)')].map(w=>w.offsetTop),
  y=tops.length?Math.max(...tops)+28:2,x=96+Math.round((y-2)*24/28);let w=Math.min(pos[2],DW-x-6),h=Math.max(190,Math.min(pos[3],DH-y-6));
  // Reaching down into the corner: first narrow the window to stop left of it, and only when that is too narrow, shorten it.
  if(y+h>DH-128){const w1=DW-275-x;if(w1>=480)w=Math.min(w,w1);else h=Math.max(190,DH-128-y)}
  return [x,y,w,h]}
