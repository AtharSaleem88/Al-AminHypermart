import { BrandCarouselApi, BrandCarouselMotion } from './brand-carousel-motion';

describe('Brand carousel hover motion',()=>{
 it('freezes the current position immediately and resumes the unfinished movement',async()=>{
  const track=document.createElement('div');track.style.transform='translate3d(-100px,0,0)';document.body.appendChild(track);
  const original=jasmine.createSpy('original');
  const carousel:BrandCarouselApi={options:{speed:1800},animateSlide:original};
  const motion=new BrandCarouselMotion(carousel,track);const complete=jasmine.createSpy('complete');
  try {
   carousel.animateSlide(-300,complete);const animation=track.getAnimations()[0];
   animation.currentTime=600;motion.setPaused(true);
   const frozen=getComputedStyle(track).transform;
   await new Promise(resolve=>setTimeout(resolve,50));
   expect(animation.playState).toBe('paused');expect(animation.currentTime).toBe(600);
   expect(getComputedStyle(track).transform).toBe(frozen);expect(complete).not.toHaveBeenCalled();
   motion.setPaused(false);expect(animation.playState).toBe('running');
   expect(Number(animation.currentTime)).toBeGreaterThanOrEqual(600);
   const finished=new Promise<void>(resolve=>animation.addEventListener('finish',()=>resolve(),{once:true}));
   animation.finish();await finished;
   expect(complete).toHaveBeenCalledTimes(1);expect(getComputedStyle(track).transform).toBe('matrix(1, 0, 0, 1, -300, 0)');
  } finally {motion.destroy();track.remove();}
  expect(carousel.animateSlide).toBe(original);
 });

 it('keeps a new movement paused when the pointer was already over the carousel and cancels on teardown',()=>{
  const track=document.createElement('div');document.body.appendChild(track);
  const original=jasmine.createSpy('original');const carousel:BrandCarouselApi={options:{speed:1800},animateSlide:original};
  const motion=new BrandCarouselMotion(carousel,track);const complete=jasmine.createSpy('complete');
  motion.setPaused(true);carousel.animateSlide(-200,complete);
  const animation=track.getAnimations()[0];expect(animation.playState).toBe('paused');
  motion.destroy();expect(animation.playState).toBe('idle');expect(complete).not.toHaveBeenCalled();
  expect(carousel.animateSlide).toBe(original);track.remove();
 });

 it('stops under the finger and moves on again after a touch that only scrolled the page',()=>{
  const root=document.createElement('div');root.className='slick-slider';const track=document.createElement('div');
  track.style.transform='translate3d(-100px,0,0)';root.appendChild(track);document.body.appendChild(root);
  const getLeft=()=>-200;const slideHandler=jasmine.createSpy('slideHandler');
  const carousel:BrandCarouselApi={options:{speed:1800},animateSlide:()=>{},getLeft,slideHandler,currentSlide:2,animating:true,interrupted:false};
  const motion=new BrandCarouselMotion(carousel,track);
  try {
   carousel.animateSlide(-200);const animation=track.getAnimations()[0];animation.pause();animation.currentTime=900;
   track.dispatchEvent(new Event('touchstart',{bubbles:true}));
   expect(track.getAnimations().length).toBe(0);expect(carousel.animating).toBeFalse();
   expect(carousel.getLeft!(2)).toBeCloseTo(-150,0);
   carousel.interrupted=true; // Slick sets this on touch and never clears it when the page scrolls instead.
   track.dispatchEvent(new Event('touchcancel',{bubbles:true}));
   expect(carousel.interrupted).toBeFalse();expect(carousel.getLeft).toBe(getLeft);
   expect(slideHandler).toHaveBeenCalledOnceWith(2);
  } finally {motion.destroy();root.remove();}
 });
});
