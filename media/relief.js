// Each mark owns its pointer state and only schedules a paint when input changes.
for (const mark of document.querySelectorAll('[data-relief]')) {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const plane = mark.querySelector('.relief-plane');
  let x = 0, y = 0, pending = 0;
  const limit = value => Math.max(-1, Math.min(1,value));
  function position(dx,dy) {
    x = limit(dx); y = limit(dy);
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      plane.style.transform = media.matches ? 'none' : `perspective(900px) rotateX(${-y*12}deg) rotateY(${x*12}deg) translate3d(${x*3}px,${y*2}px,0)`;
      plane.style.setProperty('--glint-x',(50+x*40)+'%');
      plane.style.setProperty('--glint-y',(43+y*36)+'%');
      plane.style.setProperty('--glint',String(Math.min(.4,Math.hypot(x,y)*.31)));
    });
  }
  function track(event) {
    const rect = mark.getBoundingClientRect();
    position(2*(event.clientX-rect.left)/rect.width-1,2*(event.clientY-rect.top)/rect.height-1);
  }
  mark.addEventListener('pointermove',track);
  mark.addEventListener('pointerdown',event => { if (event.pointerType !== 'mouse') mark.setPointerCapture(event.pointerId); track(event); });
  mark.addEventListener('pointerup',event => { if (event.pointerType !== 'mouse') position(0,0); });
  for (const event of ['pointerleave','pointercancel','blur']) mark.addEventListener(event,()=>position(0,0));
  media.addEventListener('change',()=>position(0,0));
  mark.addEventListener('keydown',event=>{
    const moves={ArrowLeft:[-.4,0],ArrowRight:[.4,0],ArrowUp:[0,-.4],ArrowDown:[0,.4]};
    if (moves[event.key]) {event.preventDefault();const [dx,dy]=moves[event.key];position(x+dx,y+dy);}
    else if (event.key==='Escape') position(0,0);
  });
  mark.addEventListener('click',event=>{ if (event.detail === 0) position(x>.1 ? -.65 : .65,-.28); });
}


(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (value, limit) => Math.min(limit, Math.max(-limit,value));

  // The download link itself stays in place. Its existing icon and background move.
  for (const link of document.querySelectorAll('a.primary')) {
    let frame = 0;
    let pointer;
    function reset() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      for (const name of ['--mag-x','--mag-y','--mag-icon-x','--mag-icon-y']) link.style.removeProperty(name);
    }
    const area = link.closest('section') || link.parentElement;
    area.addEventListener('pointermove',event => {
      if (reduced.matches || !fine.matches) return;
      pointer = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = link.getBoundingClientRect();
        const dx = pointer.clientX - (bounds.left + bounds.width/2);
        const dy = pointer.clientY - (bounds.top + bounds.height/2);
        const radius = 150;
        const distance = Math.hypot(dx,dy);
        if (distance > radius) { reset(); return; }
        const weight = Math.exp(-4.5*distance*distance/(radius*radius));
        for (const [axis,offset] of [['x',dx],['y',dy]]) {
          link.style.setProperty('--mag-'+axis,offset*weight*.30+'px');
          link.style.setProperty('--mag-icon-'+axis,offset*weight*.45+'px');
        }
      });
    },{passive:true});
    area.addEventListener('pointerleave',reset);
    reduced.addEventListener('change',reset);
    fine.addEventListener('change',reset);
  }

  const gallery = document.querySelector('#effect-gallery');
  let art = null;
  let artFrame = 0;
  let pointer;
  function resetArt() {
    if (artFrame) cancelAnimationFrame(artFrame);
    artFrame = 0;
    if (!art) return;
    for (const name of ['--tilt-x','--tilt-y','--tilt-scale','--tilt-alpha','--shine-x','--shine-y']) art.style.removeProperty(name);
    art = null;
  }
  gallery?.addEventListener('pointermove',event => {
    if (reduced.matches || !fine.matches) return;
    const screen = event.target.closest('.effect-card')?.querySelector('.preset-screen');
    if (!screen) { resetArt(); return; }
    if (screen !== art) resetArt();
    art = screen;
    pointer = event;
    if (artFrame) return;
    artFrame = requestAnimationFrame(() => {
      artFrame = 0;
      const bounds = art.getBoundingClientRect();
      const x = clamp(2*(pointer.clientX-bounds.left)/bounds.width-1,1);
      const y = clamp(2*(pointer.clientY-bounds.top)/bounds.height-1,1);
      art.style.setProperty('--tilt-x',(-y*12)+'deg');
      art.style.setProperty('--tilt-y',(x*12)+'deg');
      art.style.setProperty('--tilt-scale','1.055');
      art.style.setProperty('--tilt-alpha','.65');
      art.style.setProperty('--shine-x',(24*x)+'%');
      art.style.setProperty('--shine-y',(24*y)+'%');
    });
  },{passive:true});
  gallery?.addEventListener('pointerleave',resetArt);
  reduced.addEventListener('change',resetArt);
  fine.addEventListener('change',resetArt);

  const sidebar = document.querySelector('.sidebar');
  if (sidebar) {
    let animationTimer;
    let startFrame = 0;
    const restart = () => {
      clearTimeout(animationTimer);
      if (startFrame) cancelAnimationFrame(startFrame);
      sidebar.removeAttribute('data-nav-motion');
      if (reduced.matches) return;
      startFrame = requestAnimationFrame(() => {
        startFrame = requestAnimationFrame(() => {
          startFrame = 0;
          sidebar.setAttribute('data-nav-motion','');
          const duration = parseFloat(getComputedStyle(sidebar).getPropertyValue('--ui-time'));
          animationTimer = setTimeout(()=>sidebar.removeAttribute('data-nav-motion'),duration);
        });
      });
    };
    new MutationObserver(restart).observe(sidebar,{attributes:true,attributeFilter:['aria-current'],subtree:true});
    reduced.addEventListener('change',restart);
  }

  // Keep the native range input in charge of the value, keyboard and accessibility.
  let drag;
  function release(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    drag.label.removeAttribute('data-dragging');
    for (const name of ['--slider-angle','--slider-x','--slider-y']) drag.label.style.removeProperty(name);
    drag = null;
  }
  document.addEventListener('pointerdown',event => {
    if (reduced.matches || event.button !== 0 || !event.target.matches('.effect-tuning .strength input[type=range]')) return;
    release();
    const label = event.target.closest('.strength');
    drag = { input:event.target,label,id:event.pointerId,x:event.clientX,time:event.timeStamp };
    label.setAttribute('data-dragging','');
  },{passive:true});
  window.addEventListener('pointermove',event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.input.isConnected) { release(); return; }
    const bounds = drag.input.getBoundingClientRect();
    const distance = Math.max(bounds.left-event.clientX,event.clientX-bounds.right,0);
    const stretch = .25*(1-Math.exp(-distance/72));
    const velocity = (event.clientX-drag.x)/Math.max(8,event.timeStamp-drag.time);
    drag.label.style.setProperty('--slider-angle',clamp(velocity*7,16)+'deg');
    drag.label.style.setProperty('--slider-x',1+stretch);
    drag.label.style.setProperty('--slider-y',1-stretch*.64);
    drag.x = event.clientX;
    drag.time = event.timeStamp;
  },{passive:true});
  for (const event of ['pointerup','pointercancel','lostpointercapture','blur']) window.addEventListener(event,release);
  reduced.addEventListener('change',()=>release());
})();
