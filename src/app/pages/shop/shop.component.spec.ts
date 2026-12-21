import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ShopComponent } from './shop.component';
import { StorefrontService } from '../../services/storefront.service';
describe('Live shop routes',()=>{
 let products:jasmine.Spy;
 beforeEach(()=>{spyOn(window,'IntersectionObserver').and.returnValue({observe:()=>{},disconnect:()=>{},unobserve:()=>{}} as unknown as IntersectionObserver);products=jasmine.createSpy().and.resolveTo({data:[{id:'actual-product',title:'Backend milk',department:'actual-category',brand:'Actual brand',price:450,oldPrice:500,image:'',rating:0}],total:1,brands:[{name:'Actual brand',count:1}]});TestBed.configureTestingModule({providers:[provideRouter([{path:'shop',component:ShopComponent}]),{provide:StorefrontService,useValue:{categories:signal([{id:'actual-category',name:'Dairy',image:'',productCount:1,subcategories:[{id:'actual-child',name:'Milk',image:'',productCount:1},{id:'second-child',name:'Yogurt',image:'',productCount:1}]}]),error:signal(''),loadCategories:()=>Promise.resolve(),products}}]});});
 it('uses backend category IDs and products on direct navigation',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child&sort=price-asc',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.title).toBe('Milk');expect(shop.total).toBe(1);expect(shop.visibleProducts[0].title).toBe('Backend milk');expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');expect(h.routeNativeElement!.querySelectorAll('app-product-card').length).toBe(1);});
 it('automatically selects the first child and only displays children of this category',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.subcategory).toBe('actual-child');expect(shop.departments.map(d=>d.name)).toEqual(['Milk','Yogurt']);expect(h.routeNativeElement!.querySelector('.department--all')).toBeNull();expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');});
 it('clears the prior brand when selecting a different department',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child&brand=Actual%20brand',ShopComponent);await h.fixture.whenStable();products.and.resolveTo({data:[],total:0,brands:[{name:'Yogurt brand',count:1}]});shop.chooseDepartment('second-child');await h.fixture.whenStable();expect(shop.category).toBe('actual-category');expect(shop.subcategory).toBe('second-child');expect(shop.selectedBrands).toEqual([]);expect(shop.brands).toEqual(['Yogurt brand']);expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('second-child');});
 it('preserves backend brand filters and reloads on route changes',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();shop.toggleBrand('Actual brand');await h.fixture.whenStable();expect(shop.selectedBrands).toEqual(['Actual brand']);expect(products.calls.mostRecent().args[0].get('brand')).toBe('Actual brand');await TestBed.inject(Router).navigateByUrl('/shop?category=actual-category&q=milk');await h.fixture.whenStable();expect(shop.selectedBrands).toEqual([]);expect(products.calls.mostRecent().args[0].get('q')).toBe('milk');});
 it('shows an error instead of demo products when the API fails',async()=>{products.and.rejectWith(new Error('Connection unavailable'));const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.visibleProducts).toEqual([]);expect(h.routeNativeElement!.textContent).toContain('Connection unavailable');});

 function batch(start:number,count:number) {return Array.from({length:count},(_,i)=>({id:'product-'+(start+i),title:'Product '+(start+i),department:'actual-category',brand:'Actual brand',price:450,oldPrice:500,image:'',rating:0}));}
 it('appends batches and prevents overlapping requests',async()=>{
  products.and.resolveTo({data:batch(0,24),total:48,brands:[]});
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();
  let finish!: (result:any)=>void;products.and.callFake(()=>new Promise(resolve=>finish=resolve));
  const pending=shop.loadMore();await shop.loadMore();expect(products).toHaveBeenCalledTimes(2);expect(products.calls.mostRecent().args[0].get('page')).toBe('2');
  finish({data:batch(24,24),total:48,brands:[]});await pending;
  expect(shop.products.length).toBe(48);expect(shop.hasMore).toBeFalse();expect(shop.resultStart).toBe(1);expect(shop.resultEnd).toBe(48);await shop.loadMore();expect(products).toHaveBeenCalledTimes(2);
 });
 it('keeps existing products on a failed batch and retries the same page',async()=>{
  products.and.resolveTo({data:batch(0,24),total:25,brands:[]});const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();
  products.and.rejectWith(new Error('Connection interrupted'));await shop.loadMore();expect(shop.products.length).toBe(24);expect(shop.loadMoreError).toBe('Connection interrupted');expect(shop.page).toBe(1);
  products.and.resolveTo({data:batch(24,1),total:25,brands:[]});await shop.loadMore();expect(shop.products.length).toBe(25);expect(shop.loadMoreError).toBe('');expect(products.calls.mostRecent().args[0].get('page')).toBe('2');expect(shop.hasMore).toBeFalse();
 });
 it('discards and aborts an old batch after the department changes',async()=>{
  products.and.resolveTo({data:batch(0,24),total:48,brands:[]});const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();
  let finish!: (result:any)=>void;products.and.callFake(()=>new Promise(resolve=>finish=resolve));const pending=shop.loadMore();const oldSignal=products.calls.mostRecent().args[1] as AbortSignal;
  products.and.resolveTo({data:batch(100,1),total:1,brands:[]});shop.chooseDepartment('second-child');await h.fixture.whenStable();expect(oldSignal.aborted).toBeTrue();
  finish({data:batch(24,24),total:48,brands:[]});await pending;expect(shop.products.map(p=>p.id)).toEqual(['product-100']);expect(shop.page).toBe(1);
 });
 it('deduplicates products and stops after an empty final batch',async()=>{
  products.and.resolveTo({data:batch(0,24),total:100,brands:[]});const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();
  products.and.resolveTo({data:batch(12,24),total:100,brands:[]});await shop.loadMore();expect(shop.products.length).toBe(36);
  products.and.resolveTo({data:[],total:100,brands:[]});await shop.loadMore();expect(shop.hasMore).toBeFalse();expect(shop.products.length).toBe(36);
 });
 it('uses a filter box with twelve brands and expands/collapses longer lists',async()=>{
  products.and.resolveTo({data:[],total:0,brands:Array.from({length:15},(_,i)=>({name:'Brand '+i,count:1}))});
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  const panel=h.routeNativeElement!.querySelector('.desktop-filter-sidebar')!;
  expect(panel.querySelector('details')).toBeNull();expect(panel.querySelectorAll('.brand-options .filter-option').length).toBe(12);
  const toggle=panel.querySelector('.brand-expand') as HTMLButtonElement;expect(toggle.getAttribute('aria-expanded')).toBe('false');toggle.click();h.detectChanges();expect(panel.querySelectorAll('.brand-options .filter-option').length).toBe(15);expect(toggle.textContent).toContain('Show less');toggle.click();h.detectChanges();expect(shop.visibleBrands.length).toBe(12);
  shop.selectedBrands=['Brand 14'];expect(shop.visibleBrands).toContain('Brand 14');
 }); it('hides brand selectors and department heading when browsing a brand page',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?brand=Actual%20brand',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  expect(shop.isBrandPage).toBeTrue();expect(shop.title).toBe('Actual brand');
  expect(h.routeNativeElement!.querySelector('.department-browser')).toBeNull();
  expect(h.routeNativeElement!.querySelector('.categories-heading-divider')!.textContent).toContain('Shop by brand');
  expect(h.routeNativeElement!.querySelector('.desktop-brand-filters')).toBeNull();
  expect(h.routeNativeElement!.querySelector('.mobile-brand-filter')).toBeNull();
  expect(h.routeNativeElement!.textContent).toContain('Price range');
 });});
