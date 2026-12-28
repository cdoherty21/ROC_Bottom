// Shuffle original illustrations at the start of each loading view.
// Inline in the static boot document to choose the initial slide before the
// renderer starts. The same function is reused by the in-game loading screen.
(() => {
  const key = 'roc.loading.first.v1';
  const id = img => (img.getAttribute('src') || '').split('?')[0];
  let last = '';
  try { last = sessionStorage.getItem(key) || ''; } catch { /* storage disabled */ }
  function rotate(layer) {
    if (!layer) return;
    const images = Array.from(layer.querySelectorAll('img'));
    if (!images.length) return;
    for (let i=images.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [images[i],images[j]] = [images[j],images[i]];
    }
    // Even across a refresh in the same tab, do not show the last first slide
    // again when another illustration is available.
    if (images.length>1 && id(images[0])===last) {
      const j=1+Math.floor(Math.random()*(images.length-1));
      [images[0],images[j]]=[images[j],images[0]];
    }
    images.forEach((image,i)=>{
      image.style.animationDelay=(i*7-1)+'s';
      layer.appendChild(image);
    });
    last=id(images[0]);
    try { sessionStorage.setItem(key,last); } catch { /* no storage required */ }
  }
  window.rocRotateArt=rotate;
  rotate(document.querySelector('#loading .roc-art-layer'));
})();
