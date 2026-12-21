import { StorefrontService } from '../../services/storefront.service';
import { LandingPageService } from '../../services/landing-page.service';
import { ProductCardComponent } from '../../component/product-card/product-card.component';
import { Component, OnDestroy, afterNextRender, computed, inject } from '@angular/core';
import * as AOS from 'aos';
import { CommonModule } from '@angular/common';
import { SlickCarouselModule } from 'ngx-slick-carousel';
import { RouterLink } from '@angular/router';
@Component({selector:'app-index',imports:[CommonModule,SlickCarouselModule,RouterLink,ProductCardComponent],templateUrl:'./index.component.html',styleUrl:'./index.component.scss'})
export class IndexComponent implements OnDestroy {
 readonly storefront=inject(StorefrontService);
 readonly landing=inject(LandingPageService);
 readonly placeholders=Array.from({length:6});
 get allCategories(){return this.storefront.categories();}
 private readonly categorySlides=computed(()=>this.storefront.categories().map(d=>({id:d.id,title:d.name,img:d.image})));
 get featureItems(){return this.categorySlides();}
 trackCategory(_index:number,item:{id:string}):string{return item.id;}
 departmentCount(id:string){return this.allCategories.find(d=>d.id===id)?.productCount ?? 0;}
 private bannerResizeObserver?:ResizeObserver;
 constructor(){afterNextRender(()=>{void this.storefront.loadCategories().then(()=>AOS.refreshHard());void this.landing.load();});}
 retryCollection(kind:string):void{if(kind==='drops')void this.landing.loadPriceDrops();else if(kind==='own')void this.landing.loadOwnProducts();else void this.landing.loadSections();}
 onHeroImageLoad(event:Event):void{(event.target as HTMLImageElement).parentElement?.classList.add('is-loaded');}
 onHeroImageError(event:Event):void{const image=event.target as HTMLImageElement;image.parentElement?.classList.add('is-loaded');image.hidden=true;}
 slickInit(event:any):void{const banner=event?.slick?.$slider?.[0]?.closest?.('.banner-item');if(banner && typeof ResizeObserver!=='undefined'){this.bannerResizeObserver?.disconnect();this.bannerResizeObserver=new ResizeObserver(()=>event?.slick?.setPosition?.());this.bannerResizeObserver.observe(banner);}}
 ngOnDestroy():void{this.bannerResizeObserver?.disconnect();}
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
      title: 'HOME APPLIANCES',
      description: 'Make Home Life Easier',
      image: 'assets/images/thumbs/Electronics.jpg',
      link: '/shop',
      animationDelay: 400
    },
    {
      title: 'PERFUMES',
      description: 'Find Your Signature Scent',
      image: 'assets/images/thumbs/Perfume.jpg',
      link: '/shop',
      animationDelay: 600
    },
    {
      title: 'CROCKERY',
      description: 'Set a Table You Love',
      image: 'assets/images/thumbs/Crockery.jpg',
      link: '/shop',
      animationDelay: 800
    },
    {
      title: 'Bring Home Fresh Fruit',
      description: 'Seasonal fruit for snacks and smoothies.',
      image: 'assets/images/thumbs/promotional-banner-img4.jpg',
      link: '/shop',
      animationDelay: 1000
    }
  ];

flashSales = [
    {
      badge: 'Bakery Deals',
      badgeClass: 'flash-sales-badge flash-sales-badge--secondary',
      title: 'Fresh Artisan Bakery',
      description: 'Oven-fresh loaves, croissants & daily bakes.',
      backgroundImage: 'assets/images/bg/flash-sale-bakery-grey.jpg',
      cardClass: 'flash-sales-item--bakery-grey',
      bgPositionClass: 'flash-sales-item__bg--left',
      buttonClass: 'btn btn-main-two d-inline-flex align-items-center rounded-pill gap-8 mt-20',
      aosDuration: 600,
      routerLink: ['shop'],
      contentClass: 'ms-sm-auto',
    },
    {
      badge: 'Baby Essentials',
      badgeClass: 'flash-sales-badge flash-sales-badge--grey',
      title: 'Baby Care Collection',
      description: 'Gentle diapers, lotions & daily nursery picks.',
      backgroundImage: 'assets/images/bg/flash-sale-baby-secondary.jpg',
      cardClass: 'flash-sales-item--baby-secondary',
      bgPositionClass: 'flash-sales-item__bg--right',
      buttonClass: 'btn btn-main d-inline-flex align-items-center rounded-pill gap-8 mt-20',
      aosDuration: 1000,
      routerLink: ['shop'],
      contentClass: '',
    }
  ];

offers = [
    {
      bgImage: 'assets/images/bg/offer-bg-img1.png',
      logo: 'assets/images/thumbs/offer-logo.png',
      title: 'Everyday favourites. Stocked.',
      delivery: '',
      expire: '',
      expireClass: 'text-xs text-heading',
      aosDuration: 600,
      btnClass: 'mt-16 btn bg-success-600 hover-text-white hover-bg-success-700 text-white fw-medium d-inline-flex align-items-center rounded-pill gap-8'
    },
    {
      bgImage: 'assets/images/bg/offer-bg-img2.png',
      logo: 'assets/images/thumbs/offer-logo.png',
      title: 'Everyday favourites. Stocked.',
      delivery: '',
      expire: '',
      expireClass: 'text-sm text-success-600',
      aosDuration: 800,
      btnClass: 'mt-16 btn bg-white hover-text-white hover-bg-main-800 text-heading fw-medium d-inline-flex align-items-center rounded-pill gap-8'
    }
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
    autoplay: true,
    autoplaySpeed: 2000,
    speed: 1500,
    dots: false,
    pauseOnHover: true,
    arrows: true,
    draggable: true,
    infinite: true,
    nextArrow: '#brand-next',
    prevArrow: '#brand-prev',
    responsive: [
      {
        breakpoint: 1599,
        settings: {
          slidesToShow: 7,
          arrows: false,
        }
      },
      {
        breakpoint: 1399,
        settings: {
          slidesToShow: 6,
          arrows: false,
        }
      },
      {
        breakpoint: 992,
        settings: {
          slidesToShow: 5,
          arrows: false,
        }
      },
      {
        breakpoint: 575,
        settings: {
          slidesToShow: 4,
          arrows: false,
        }
      },
      {
        breakpoint: 424,
        settings: {
          slidesToShow: 3,
          arrows: false,
        }
      },
      {
        breakpoint: 359,
        settings: {
          slidesToShow: 2,
          arrows: false,
        }
      },
    ]
  };
}
