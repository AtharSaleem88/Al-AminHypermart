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
  const fixture=TestBed.createComponent(IndexComponent);fixture.componentInstance.slideConfig.autoplay=false;fixture.componentInstance.featureSlideConfig.autoplay=false;fixture.detectChanges();
  const titles=Array.from(fixture.nativeElement.querySelectorAll('.home-collection h2')).map((el:any)=>el.textContent.trim());expect(titles).toEqual(['Price Drops','Al-Amin Own Products','OIL & GHEE','BEVERAGES']);expect(fixture.nativeElement.querySelectorAll('app-product-card').length).toBe(2);expect(fixture.nativeElement.querySelectorAll('.promo-social-card').length).toBe(4);expect(fixture.nativeElement.querySelector('.categories-view-all').getAttribute('href')).toBe('/categories');expect(fixture.nativeElement.querySelector('#all-categories-dialog')).toBeNull();expect(fixture.nativeElement.querySelectorAll('.flash-sales-item').length).toBe(2);expect(fixture.nativeElement.querySelectorAll('.offer-card').length).toBe(2);expect(fixture.nativeElement.querySelector('.home-collection--own .all-in-one-promo__poster')).not.toBeNull();expect(fixture.nativeElement.textContent).not.toContain('Recommended for you');fixture.destroy();
 });
});
