'use strict';
// The family room, as in Hustle City Ops 1 and 2: it opens from a family link, and everyone types the same shared password.
const Family=(()=>{
 const ticket=location.hash.match(/^#squad=([a-zA-Z0-9_-]{102})$/)?.[1]||'',code=location.hash.match(/^#room=([A-Z2-9]{7})$/)?.[1]||'';
 let box=null,shown=false,first=true,$=q=>box.querySelector(q);
 function build(){box=document.createElement('div');box.id='family';box.hidden=true;box.innerHTML=`<section role="dialog" aria-label="Family room"><h2>Family room</h2><div class="who" role="group" aria-label="Pick your player"></div>
  <label for="familyPassword">Room password</label><input id="familyPassword" type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="96" placeholder="Shared password">
  <p>One player opens the room. Everyone else picks a different player and joins with the same password, any time, even mid-fight.</p><p class="say" aria-live="polite"></p>
  <div class="row"><button data-f="back">Back</button><button data-f="open">Open room</button><button data-f="join" class="hot">Join room</button></div></section>`;
  document.body.append(box);for(const k of ORDER){const b=document.createElement('button');b.dataset.op=k;b.textContent=OPS[k].name;b.style.borderBottomColor=OPS[k].hex;$('.who').append(b)}
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||Net.busy)return;if(b.dataset.op){Cfg.op=b.dataset.op;saveCfg();Main.own();mark()}else if(b.dataset.f==='back')UI.go('title');else go(b.dataset.f==='open')});
  $('input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go(false)}else if(e.key==='Escape')UI.go('title')})}
 const mark=()=>{for(const b of box.querySelectorAll('[data-op]'))b.setAttribute('aria-pressed',b.dataset.op===Cfg.op)};
 async function go(open){const i=$('input');Net.family(ticket,i.value,open).then(ok=>{if(ok){i.value='';if(G.state!=='play')UI.page='squad'}});i.blur()}
 // called with every picture: the panel is up exactly while the squad page is, and nobody is in a squad yet
 function sync(page){if(first&&page==='title'){first=false;if(ticket)UI.go('squad');else if(code){UI.go('squad');for(const c of code)Net.type(c)}return}if(!ticket)return;
  const on=page==='squad'&&!Net.on;if(on&&!box)build();if(!box)return;if(on!==shown){shown=on;box.hidden=!on;if(on){mark();if(In.kind!=='touch')$('input').focus()}}if(on){const s=$('.say');if(s.textContent!==Net.msg)s.textContent=Net.msg;box.classList.toggle('busy',Net.busy)}}
 // an Xbox controller steps through the panel
 function nav(d){if(!shown)return false;const l=[...box.querySelectorAll('button,input')],i=l.indexOf(document.activeElement);if(d==='back')UI.go('title');else if(d==='go'){const a=l[i];a&&(a.tagName==='INPUT'?a.focus():a.click())}else l[(i+(d==='up'||d==='left'?-1:1)+l.length)%l.length].focus();return true}
 return{sync,nav,ticket,get shown(){return shown},link(){return location.origin+location.pathname+(ticket&&Net.fam?'#squad='+ticket:'#room='+Net.code)}}
})();
