import { LandingPageService } from '../../services/landing-page.service';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { IndexComponent } from './index.component';
import { StorefrontService } from '../../services/storefront.service';
describe('Home category carousel rendering',()=>{
 it('keeps slide DOM stable across change detection after categories arrive',async()=>{
  const categories=signal<any[]>([]);
  await TestBed.configureTestingModule({imports:[IndexComponent],providers:[provideRouter([]),{provide:LandingPageService,useValue:{load:()=>Promise.resolve()}},{provide:StorefrontService,useValue:{categories,loadCategories:()=>Promise.resolve()}}]}).overrideComponent(IndexComponent,{set:{template:'<ngx-slick-carousel [config]="{autoplay:false,infinite:false,slidesToShow:1}"><div ngxSlickItem *ngFor="let item of featureItems; trackBy: trackCategory" class="category-slide">{{item.title}}</div></ngx-slick-carousel>'}}).compileComponents();
  const fixture=TestBed.createComponent(IndexComponent);fixture.detectChanges();
  categories.set([{id:'real-1',name:'GROCERIES',image:'',productCount:10,subcategories:[]},{id:'real-2',name:'DAIRY',image:'',productCount:20,subcategories:[]}]);fixture.detectChanges();
  const first=fixture.nativeElement.querySelector('.category-slide');
  for(let index=0;index<10;index++)fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.category-slide')).toBe(first);
  expect(fixture.nativeElement.querySelectorAll('.category-slide').length).toBe(2);
  fixture.destroy();
 });

 it('keeps fixed collections first and preserves the promotional banners',async()=>{
  const empty=signal<any[]>([]);const no=signal(false);const message=signal('');
  const product={id:'backend-product',title:'Backend product',image:'',price:100,oldPrice:120,department:'grocery',brand:'Brand',rating:0};
  await TestBed.configureTestingModule({imports:[IndexComponent],providers:[provideRouter([]),{provide:StorefrontService,useValue:{categories:empty,loading:no,error:message,loadCategories:()=>Promise.resolve(),categoryId:()=>null}},{provide:LandingPageService,useValue:{load:()=>Promise.resolve(),priceDrops:empty,ownProducts:empty,sections:signal([{key:'oil',title:'OIL & GHEE',query:{category:'grocery',subcategory:'oil'},products:[product]},{key:'drinks',title:'BEVERAGES',query:{category:'drinks'},products:[{...product,id:'backend-drink'}]}]),dropsLoading:no,ownLoading:no,sectionsLoading:no,dropsError:message,ownError:message,sectionsError:message}}]}).compileComponents();
  const fixture=TestBed.createComponent(IndexComponent);fixture.componentInstance.slideConfig.autoplay=false;fixture.componentInstance.featureSlideConfig.autoplay=false;fixture.componentInstance.offerSlideConfig.autoplay=false;fixture.detectChanges();
  const heroSlides=Array.from(fixture.nativeElement.querySelectorAll('.banner--campaign .slick-slide:not(.slick-cloned) .campaign-banner')) as HTMLElement[];
  expect(heroSlides.map(link=>link.querySelector('img')!.getAttribute('src'))).toEqual(['farmfresh','grocery','meat','frozen','beauty'].map(name=>`assets/images/hero/${name}.jpg`));
  expect(heroSlides.map(link=>link.querySelector('source')!.getAttribute('srcset'))).toEqual(['farmfresh','grocery','meat','frozen','beauty'].map(name=>`assets/images/hero/mobile-${name}.jpg`));
  empty.set([{id:'FRESH-ID',name:'FRESH PRODUCE',subcategories:[{id:'MEAT-ID',name:'MEAT'}]}]);
  expect(fixture.componentInstance.heroQuery(fixture.componentInstance.heroBanners[0])).toEqual({category:'fresh-id'});
  expect(fixture.componentInstance.heroQuery(fixture.componentInstance.heroBanners[2])).toEqual({category:'fresh-id',subcategory:'meat-id'});
  empty.set([]);
  const heroSlider=document.createElement('div');const heroSlick={$slider:[heroSlider],interrupted:true};fixture.componentInstance.slickInit({slick:heroSlick});
  heroSlider.dispatchEvent(new Event('touchcancel'));expect(heroSlick.interrupted).toBeFalse();
  heroSlick.interrupted=true;heroSlider.dispatchEvent(new Event('touchend'));expect(heroSlick.interrupted).toBeFalse();
  for(const row of Array.from(fixture.nativeElement.querySelectorAll('.offer-carousel')) as any[]){for(const type of ['touchend','touchcancel']){row.slick.interrupted=true;row.querySelector('.slick-current').dispatchEvent(new Event(type,{bubbles:true}));expect(row.slick.interrupted).toBeFalse();}}
  const appStore=fixture.nativeElement.querySelector('.app-download a[href="https://apps.apple.com/ph/app/al-amin-hyper-mart/id6762094958"]');
  const googlePlay=fixture.nativeElement.querySelector('.app-download a[href="https://play.google.com/store/apps/details?id=com.alaminhypermart"]');
  const imported=fixture.nativeElement.querySelectorAll('.promo-social-card')[3].querySelector('.promo-social-card__cta').getAttribute('href');expect(decodeURIComponent(imported)).toBe('/shop?brand=Imported,IMPORT');
  expect(appStore).not.toBeNull();expect(googlePlay).not.toBeNull();
  expect(appStore.getAttribute('rel')).toContain('noopener');expect(googlePlay.getAttribute('target')).toBe('_blank');
  expect(fixture.nativeElement.querySelector('.app-download__phones').getAttribute('src')).toBe('assets/images/thumbs/app-ios-android-phones.png');
  const titles=Array.from(fixture.nativeElement.querySelectorAll('.home-collection h2')).map((el:any)=>el.textContent.trim());expect(titles).toEqual(['Flash Smile Discounts','Al-Amin Own Products','OIL & GHEE','BEVERAGES']);expect(fixture.nativeElement.querySelectorAll('app-product-card').length).toBe(2);expect(fixture.nativeElement.querySelectorAll('.promo-social-card').length).toBe(4);expect(fixture.nativeElement.querySelector('.categories-view-all').getAttribute('href')).toBe('/categories');expect(fixture.nativeElement.querySelector('#all-categories-dialog')).toBeNull();expect(fixture.nativeElement.querySelectorAll('.flash-sales .slick-slide:not(.slick-cloned) .home-offer-banner').length).toBe(2);expect(fixture.nativeElement.querySelectorAll('.offer .slick-slide:not(.slick-cloned) .home-offer-banner').length).toBe(2); const categoryIds=Array.from(fixture.nativeElement.querySelectorAll('.slick-slide:not(.slick-cloned) .home-offer-banner')).map((link:any)=>new URL(link.getAttribute('href'),location.origin).searchParams.get('category')); expect(categoryIds).toEqual(['00c2f6ff-727c-40e4-8aba-b079b91240a0','fe3a212a-4c5d-4949-9f8a-42910b6a2d86','fa8b8547-21c9-4db1-89a7-fec3538bb384','386876e9-a671-47a0-a6d5-278f5b7ee4ff']); const spotlights=Array.from(fixture.nativeElement.querySelectorAll('.promo-social-card__media')).map((link:any)=>link.getAttribute('href'));expect(spotlights[0]).toContain('8a7bf582-3abf-4e87-8aed-38ba858cf267');expect(spotlights[2]).toContain('027e5222-9ff0-45da-a9d5-032950836fc6');expect(fixture.nativeElement.querySelector('.home-collection--own .all-in-one-promo__poster')).not.toBeNull();expect(fixture.nativeElement.textContent).not.toContain('Recommended for you');fixture.destroy();
 });
});
