import { LoadErrorComponent } from '../../component/load-error.component';
import { IMPORTED_BRANDS, StorefrontService } from '../../services/storefront.service';
import { shopPath } from '../../data/shop-links';
import { LandingPageService } from '../../services/landing-page.service';
import { ProductCardComponent } from '../../component/product-card/product-card.component';
import { Component, ElementRef, HostListener, NgZone, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import * as AOS from 'aos';
import { CommonModule } from '@angular/common';
import { SlickCarouselModule } from 'ngx-slick-carousel';
import { Router, RouterLink } from '@angular/router';
import { BrandCarouselMotion } from './brand-carousel-motion';
import { RailAutoScroll } from './rail-auto-scroll';
interface HeroBanner {image:string;category:string;subcategory?:string;label:string;alt:string;}
@Component({selector:'app-index',imports:[LoadErrorComponent,CommonModule,SlickCarouselModule,RouterLink,ProductCardComponent],templateUrl:'./index.component.html',styleUrl:'./index.component.scss'})
export class IndexComponent implements OnDestroy {
 readonly storefront=inject(StorefrontService);
 readonly landing=inject(LandingPageService);
 private readonly router=inject(Router);
 /** A collection without products is left out, so the next one takes its place. */
 readonly filledSections=computed(()=>this.landing.sections().filter(section=>section.products.length));
 readonly placeholders=Array.from({length:6});
 get allCategories(){return this.storefront.categories();}
 private readonly categorySlides=computed(()=>this.storefront.categories().map(d=>({id:d.id,title:d.name,img:d.image})));
 get featureItems(){return this.categorySlides();}
 trackCategory(_index:number,item:{id:string}):string{return item.id;}
 spotlightPath(banner:{category?:string;department?:string;brand?:string}):string {return banner.brand?'/shop':this.shopPath(banner.category,banner.department);}
 /** Hero artwork lives in assets/images/hero; phones use the matching mobile- file. */
 readonly heroBanners:HeroBanner[]=[
  {image:'farmfresh',category:'FRESH PRODUCE',label:'Shop fresh fruits and vegetables',alt:'Fresh Fruits & Vegetables. Farm Fresh. Handpicked for You.'},
  {image:'grocery',category:'GROCERY',label:'Shop everyday essentials',alt:'Everyday Essentials for every family. Trusted Brands. Great Quality. Best Prices.'},
  {image:'meat',category:'FRESH PRODUCE',subcategory:'MEAT',label:'Shop fresh meat',alt:'Chef’s Special Fresh Meat. Meat you can Trust, Values you Share. Chicken, Mutton, Beef.'},
  {image:'frozen',category:'FROZEN FOOD',label:'Shop frozen food',alt:'Frozen Goodness. Quality You Can Taste, Convenience You’ll Love.'},
  {image:'beauty',category:'COSMETICS',label:'Shop beauty essentials',alt:'Beauty Essentials. Your Daily Dose of Confidence. Top Brands, 100% Authentic, Best Prices.'},
 ];
 trackHeroBanner(_index:number,banner:HeroBanner):string{return banner.image;}
 heroPath(banner:HeroBanner):string {
  const category=this.allCategories.find(item=>item.name.trim().toUpperCase()===banner.category);
  const subcategory=banner.subcategory&&category?.subcategories?.find(item=>item.name.trim().toUpperCase()===banner.subcategory);
  return this.shopPath(category?.id,subcategory?subcategory.id:undefined);
 }
 shopPath(category?:string,department?:string):string{return shopPath(this.allCategories,category,department);}
 /** Looping carousels show copies of their slides. A copied link has no router behind it and would reload the whole page. */
 @HostListener('click',['$event']) openCopiedSlide(event:MouseEvent):void {
  if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const href=(event.target as Element).closest('.slick-cloned a[href^="/"]')?.getAttribute('href');
  if(href){event.preventDefault();void this.router.navigateByUrl(href);}
 }
 /** Slick leaves autoplay interrupted when a touch on a slide scrolls the page vertically. */
 resumeOffers(carousel:any):void{const slick=carousel?.slick('getSlick');if(slick)slick.interrupted=false;}
 private bannerResizeObserver?:ResizeObserver;
 private brandMotion?:BrandCarouselMotion;
 private brandHovered=false;
 private brandFocused=false;
 brandSlickInit(event:any):void {
  this.brandMotion?.destroy();
  const track=event?.slick?.$slideTrack?.[0] as HTMLElement|undefined;
  if(!track?.animate)return;
  this.brandMotion=new BrandCarouselMotion(event.slick,track);
  this.brandMotion.setPaused(this.brandHovered||this.brandFocused);
 }
 brandHover(event:PointerEvent,paused:boolean):void {if(event.pointerType==='touch')return;this.brandHovered=paused;this.brandMotion?.setPaused(this.brandHovered||this.brandFocused);}
 brandFocus(event:FocusEvent,focused:boolean):void {
  if(!focused&&(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node|null))return;
  // Only keyboard focus pauses the row; a tap also leaves focus behind on a card.
  this.brandFocused=focused&&(event.target as HTMLElement).matches(':focus-visible');this.brandMotion?.setPaused(this.brandHovered||this.brandFocused);
 }
 readonly showBackToTop=signal(false);
 private readonly zone=inject(NgZone);
 private readonly floatingActions=viewChild<ElementRef<HTMLElement>>('floatingActions');
 private readonly ownProductsSection=viewChild<ElementRef<HTMLElement>>('ownProductsSection');
 private progressFrame=0;
 private pageResize?:ResizeObserver;
 private readonly updateBackToTop=()=>{
  this.showBackToTop.set(window.scrollY>300);
  this.progressFrame ||= requestAnimationFrame(this.drawProgress);
 };
 /** Fills the ring around the button. The value goes straight to CSS, so scrolling runs no change detection. */
 private readonly drawProgress=()=>{
  this.progressFrame=0;
  const length=document.documentElement.scrollHeight-window.innerHeight;
  const scrolled=length>0?Math.min(100,Math.max(0,window.scrollY/length*100)):0;
  this.floatingActions()?.nativeElement.style.setProperty('--scrolled',scrolled.toFixed(1));
 };
 backToTop():void{window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
 constructor(){afterNextRender(()=>{this.zone.runOutsideAngular(()=>{window.addEventListener('scroll',this.updateBackToTop,{passive:true});this.pageResize=new ResizeObserver(this.updateBackToTop);this.pageResize.observe(document.body);});this.updateBackToTop();void this.storefront.loadCategories().then(()=>AOS.refreshHard());void this.landing.load().then(()=>requestAnimationFrame(()=>AOS.refresh()));});
  // The section is only on the page while it has something to show, so its motion follows it.
  effect(onCleanup=>{const own=this.ownProductsSection();if(!own||typeof window==='undefined')return;const motion=this.zone.runOutsideAngular(()=>new RailAutoScroll(own.nativeElement));onCleanup(()=>motion.destroy());});
 }
 retryCollection(kind:string):void{if(kind==='drops')void this.landing.loadPriceDrops();else if(kind==='own')void this.landing.loadOwnProducts();else void this.landing.loadSections();}
 slickInit(event:any):void{
  // Slick stays interrupted when a touch turns into a page scroll, which would stop autoplay for good.
  const slider=event?.slick?.$slider?.[0] as HTMLElement|undefined;
  for(const type of ['touchend','touchcancel'])slider?.addEventListener(type,()=>{event.slick.interrupted=false;},{passive:true});
  const banner=event?.slick?.$slider?.[0]?.closest?.('.banner-item');if(banner && typeof ResizeObserver!=='undefined'){this.bannerResizeObserver?.disconnect();this.bannerResizeObserver=new ResizeObserver(()=>event?.slick?.setPosition?.());this.bannerResizeObserver.observe(banner);}}
 ngOnDestroy():void{if(typeof window!=='undefined'){window.removeEventListener('scroll',this.updateBackToTop);cancelAnimationFrame(this.progressFrame);}this.pageResize?.disconnect();this.bannerResizeObserver?.disconnect();this.brandMotion?.destroy();}
  slideConfig = {
    adaptiveHeight: true,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: true,
    infinite: true,
    autoplay: true,
    autoplaySpeed: 4500,
    speed: 700,
    dots: true,
    pauseOnHover: true,
    draggable: true,
    swipe: true,
    touchMove: true,
    prevArrow: '#banner-prev',
    nextArrow: '#banner-next',
  };
  /** Two banners side by side on desktop, one full-width banner at a time below 992px. */
  offerSlideConfig = {
    slidesToShow: 2,
    slidesToScroll: 1,
    arrows: false,
    infinite: true,
    autoplay: typeof window==='undefined'||!window.matchMedia('(prefers-reduced-motion:reduce)').matches,
    autoplaySpeed: 4500,
    speed: 700,
    dots: false,
    pauseOnHover: true,
    draggable: true,
    swipe: true,
    touchMove: true,
    responsive: [{ breakpoint: 992, settings: { slidesToShow: 1 } }],
  };
  featureSlideConfig = {
    slidesToShow: 8,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3000,
    speed: 500,
    dots: false,
    pauseOnHover: true,
    arrows: true,
    prevArrow: '#feature-item-wrapper-prev',
    nextArrow: '#feature-item-wrapper-next',
    draggable: true,
    infinite: true,
    responsive: [
      {
        breakpoint: 1699,
        settings: {
          slidesToShow: 8,
        }
      },
      {
        breakpoint: 1599,
        settings: {
          slidesToShow: 8,
        }
      },
      {
        breakpoint: 1399,
        settings: {
          slidesToShow: 6,
        }
      },
      {
        breakpoint: 992,
        settings: {
          slidesToShow: 5,
        }
      },
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 4,
        }
      },
      {
        breakpoint: 575,
        settings: {
          slidesToShow: 3,
        }
      },
      {
        breakpoint: 424,
        settings: {
          slidesToShow: 2,
        }
      },
      {
        breakpoint: 359,
        settings: {
          slidesToShow: 1,
        }
      },
    ]
  };
promotionalBanners = [
    {
      title: 'Appliances. Stocked.',
      category: '025d39e4-90f0-4357-9a6d-aca53014630b',
      description: 'Make Home Life Easier',
      image: 'assets/images/thumbs/Appliances.jpg',
      link: '/shop',
      animationDelay: 400
    },
    {
      title: 'Perfumes. Stocked.',
      category: 'a64bb5b8-72c2-4923-8d7c-ef497744a51f',
      department: 'fdbf0822-8ca5-492c-a429-f38c0209bada',
      description: 'Find Your Signature Scent',
      image: 'assets/images/thumbs/Perfume.jpg',
      link: '/shop',
      animationDelay: 600
    },
    {
      title: 'Kitchen. Stocked.',
      category: 'eb090f30-9516-4d7a-b012-568a0614a191',
      department: '3c333e2f-39e3-4f49-8d58-04319653230e',
      description: 'Set a Table You Love',
      image: 'assets/images/thumbs/Crockery-clean.png',
      link: '/shop',
      animationDelay: 800
    },
    {
      title: 'Imported. Stocked.',
      brand: IMPORTED_BRANDS.join(','),
      description: 'Discover Imported Finds',
      image: 'assets/images/thumbs/Imported.jpeg',
      link: '/shop',
      animationDelay: 1000
    }
  ];

flashSales: {category:string;imageOnly?:boolean;width?:number;height?:number;badge?:string;badgeClass:string;title:string;description:string;backgroundImage:string;cardClass:string;bgPositionClass:string;buttonClass:string;aosDuration:number;routerLink:string[];contentClass:string}[] = [
    {
      badgeClass: 'flash-sales-badge flash-sales-badge--secondary',
      imageOnly: true,
      width: 1408,
      height: 704,
      title: 'Fresh Artisan Bakery',
      category: 'af295181-3810-4d0b-8cb0-7290036bf5fa',
      description: 'Oven-fresh loaves, croissants & daily bakes.',
      backgroundImage: 'assets/images/bg/bakery-banner.jpeg',
      cardClass: 'flash-sales-item--bakery-grey',
      bgPositionClass: 'flash-sales-item__bg--left',
      buttonClass: 'btn btn-main-two d-inline-flex align-items-center rounded-pill gap-8 mt-20',
      aosDuration: 600,
      routerLink: ['shop'],
      contentClass: 'ms-sm-auto',
    },
    {
      badgeClass: 'flash-sales-badge flash-sales-badge--grey',
      imageOnly: true,
      width: 1200,
      height: 800,
      title: 'Restaurant favourites',
      category: '1d672099-4556-49e6-b7f2-0e044cb4f0a7',
      description: '',
      backgroundImage: 'assets/images/bg/restaurant-banner.jpg',
      cardClass: 'flash-sales-item--baby-secondary',
      bgPositionClass: 'flash-sales-item__bg--right',
      buttonClass: 'btn btn-main d-inline-flex align-items-center rounded-pill gap-8 mt-20',
      aosDuration: 1000,
      routerLink: ['shop'],
      contentClass: '',
    }
  ];

offers = [
  { image: 'assets/images/bg/home-decor-banner.jpg', title: 'Home Decor', category:'6fc6696c-8432-4cd7-a0a1-53139c0da94a', width:1200, height:676, aosDuration:600 },
  { image: 'assets/images/bg/comfort-collection-banner.jpg', title: 'The Comfort Collection', category:'73a152b1-015e-437b-84e4-2b5f39dc30b7', department:'080ab67d-0c68-445d-82ee-6ba6004cb511', width:1000, height:500, aosDuration:800 }
];

readonly brandSlides = [
    { src: 'assets/images/brand-logos/tapal.jpg', name: 'Tapal', background: '#f2191d', brand: "TAPAL" },
    { src: 'assets/images/brand-logos/national.jpg', name: 'National', background: '#cd0b20', brand: "NATIONAL" },
    { src: 'assets/images/brand-logos/k-and-ns.jpg', name: 'K&N’s', background: '#e31d26', brand: "K&N'S" },
    { src: 'assets/images/brand-logos/olpers.png', name: 'Olper’s', background: '#b30f15', brand: "OLPERS" },
    { src: 'assets/images/brand-logos/dalda.jpg', name: 'Dalda', background: '#fff', brand: "DALDA" },
    { src: 'assets/images/brand-logos/nestle.webp', name: 'Nestlé', background: '#fff', brand: "NESTLE" },
    { src: 'assets/images/brand-logos/cola-next.png', name: 'Cola Next', background: '#cb0703', brand: "NEXT" },
    { src: 'assets/images/brand-logos/coca-cola.jpg', name: 'Coca-Cola', background: '#f80505', brand: "COCA COLA" },
    { src: 'assets/images/brand-logos/knorr.jpg', name: 'Knorr', background: '#05752b', brand: "KNORR" },
    { src: 'assets/images/brand-logos/bake-parlor.jpg', name: 'Bake Parlor', background: '#fc290c', brand: "BAKE PARLOR" },
    { src: 'assets/images/brand-logos/rocket.jpg', name: 'Rocket Diapers', background: '#fff', brand: "ROCKET" },
    { src: 'assets/images/brand-logos/peek-freans.png', name: 'Peek Freans', background: '#ed1b24', brand: "PEEK FREANS" },
    { src: 'assets/images/brand-logos/lays.png', name: 'Lay’s', background: '#ffe500', brand: "LAYS" },
    { src: 'assets/images/brand-logos/shangrila.jpg', name: 'Shangrila', background: '#d8181c', brand: "SHANGRILA" },
    { src: 'assets/images/brand-logos/sufi.jpg', name: 'Sufi', background: '#f1bc17', brand: "SUFI" },
  ];

BrandSlideConfig = {
    slidesToShow: 7,
    slidesToScroll: 1,
    autoplay: typeof window==='undefined'||!window.matchMedia('(prefers-reduced-motion:reduce)').matches,
    autoplaySpeed: 0,
    speed: 1800,
    cssEase: 'linear',
    dots: false,
    // BrandCarouselMotion does the pausing; Slick's own flags stay stuck after a touch.
    pauseOnHover: false,
    pauseOnFocus: false,
    swipeToSlide: true,
    arrows: false,
    draggable: true,
    infinite: true,
    responsive: [
      {
        breakpoint: 1599,
        settings: {
          slidesToShow: 7,
        }
      },
      {
        breakpoint: 1399,
        settings: {
          slidesToShow: 6,
        }
      },
      {
        breakpoint: 992,
        settings: {
          slidesToShow: 4,
        }
      },
      {
        breakpoint: 576,
        settings: {
          slidesToShow: 3,
        }
      },
    ]
  };
}
