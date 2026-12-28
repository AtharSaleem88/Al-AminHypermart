import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ShopComponent } from './shop.component';
import { CustomerApiError } from '../../services/customer-api.service';
import { StorefrontService } from '../../services/storefront.service';
import { SHOP_CHILD_ROUTES } from '../../data/shop-links';
describe('Live shop routes',()=>{
 let products:jasmine.Spy;
 let category:jasmine.Spy;
 it('uses one search screen for initial suggestions, typed results and clearing the query',async()=>{
  const h=await RouterTestingHarness.create();await h.navigateByUrl('/shop?search=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  const input=h.routeNativeElement!.querySelector('.results-search input') as HTMLInputElement;
  expect(h.routeNativeElement!.querySelector('.brand-page-title .search-explore-title')!.textContent).toContain('EXPLORE & SEARCH');
  expect(h.routeNativeElement!.querySelector('.search-suggestions')).not.toBeNull();expect(products).not.toHaveBeenCalled();
  input.value='milk';input.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();
  await new Promise(resolve=>setTimeout(resolve,350));await h.fixture.whenStable();h.detectChanges();
  expect(h.routeNativeElement!.querySelector('.results-search input')).toBe(input);expect(input.value).toBe('milk');
  expect(h.routeNativeElement!.querySelector('.search-explore-title')).not.toBeNull();expect(h.routeNativeElement!.querySelector('app-product-card')).not.toBeNull();
  input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();
  await new Promise(resolve=>setTimeout(resolve,350));await h.fixture.whenStable();h.detectChanges();
  expect(h.routeNativeElement!.querySelector('.results-search input')).toBe(input);expect(h.routeNativeElement!.querySelector('.search-suggestions')).not.toBeNull();expect(h.routeNativeElement!.querySelector('app-product-card')).toBeNull();
 });
 it('gives Special Offers its own heading and filters, and leaves other shop pages as they were',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?filter=offers',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  const page=h.routeNativeElement!;const headings=page.querySelectorAll('h1');
  expect(headings.length).toBe(1);expect(headings[0].textContent).toBe('FLASH SMILE DISCOUNTS');
  expect(page.querySelector('.offers-hero p')).toBeNull();expect(page.textContent).not.toContain('Apply price');
  expect(page.querySelector('.desktop-filter-sidebar')).toBeNull();expect(page.querySelectorAll('.catalog-search').length).toBe(1);expect(page.querySelector('.offers-price')).not.toBeNull();
  const product={...shop.products[0],price:420,oldPrice:430};
  expect(shop.saving(product)).toBe('Save Rs. 10');expect(shop.saving({...product,oldPrice:420})).toBe('');
  const other=await h.navigateByUrl('/shop?category=actual-category&all=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  expect(h.routeNativeElement!.querySelector('.offers-hero,.offers-panel')).toBeNull();expect(h.routeNativeElement!.querySelector('.desktop-filter-sidebar')).not.toBeNull();expect(other.saving(product)).toBe('');
 });
 it('filters offers by subcategory, brand and sort without a category selector on mobile',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?offers=1&category=actual-category&brand=Actual%20brand',ShopComponent);await h.fixture.whenStable();h.detectChanges();shop.openFilters();h.detectChanges();
  const panel=h.routeNativeElement!.querySelector('.mobile-filter-panel')!;
  const choose=async(label:string,value:string)=>{const select=panel.querySelector(`.offer-mobile-selectors select[aria-label="${label}"]`) as HTMLSelectElement;select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));await h.fixture.whenStable();h.detectChanges();};
  expect(panel.querySelector('select[aria-label="Filter offers by category"]')).toBeNull();
  await choose('Filter offers by subcategory','actual-child');
  await choose('Filter offers by brand','Actual brand');
  await choose('Sort offers','price-asc');
  const query=products.calls.mostRecent().args[0] as URLSearchParams;
  expect(query.get('category')).toBe('actual-category');expect(query.get('subcategory')).toBe('actual-child');expect(query.get('brand')).toBe('Actual brand');expect(query.get('sort')).toBe('price-asc');expect(shop.offers).toBeTrue();
  (panel.querySelector('.filter-clear') as HTMLButtonElement).click();await h.fixture.whenStable();h.detectChanges();
  expect(shop.category).toBe('');expect(shop.subcategory).toBe('');expect(shop.selectedBrands).toEqual([]);expect(shop.offers).toBeTrue();shop.closeFilters();
 });
 it('starts with empty prices and applies only the limits the customer enters',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?brand=Actual%20brand',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  const input=(name:string)=>h.routeNativeElement!.querySelector(`.mobile-filter-panel input[name="${name}"]`) as HTMLInputElement;
  const edit=(name:string,value:string)=>{input(name).value=value;input(name).dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();};
  const settle=async()=>{await h.fixture.whenStable();h.detectChanges();await h.fixture.whenStable();};
  const sent=()=>products.calls.mostRecent().args[0] as URLSearchParams;
  expect(sent().get('min')).toBeNull();expect(sent().get('max')).toBeNull();expect(shop.refinementCount).toBe(1);
  shop.openFilters();h.detectChanges();await settle();
  expect(h.routeNativeElement!.textContent).not.toContain('Smile deals only');expect(input('min').value).toBe('');expect(input('max').value).toBe('');expect(input('min').placeholder).toBe('Min');expect(input('max').placeholder).toBe('Max');
  products.calls.reset();shop.finishFilters();await settle();expect(products).not.toHaveBeenCalled();
  shop.openFilters();edit('min','500');shop.update({sort:'price-asc'});await settle();expect(input('min').value).toBe('500');
  shop.finishFilters();await settle();
  expect(sent().get('min')).toBe('500');expect(sent().get('max')).toBeNull();expect(shop.refinementCount).toBe(2);
  shop.openFilters();edit('min','');edit('max','4000');shop.finishFilters();await settle();
  expect(sent().get('min')).toBeNull();expect(sent().get('max')).toBe('4000');
  shop.clear();await settle();expect(sent().get('max')).toBeNull();
  shop.openFilters();edit('max','700');shop.clear();h.detectChanges();await settle();expect(input('max').value).toBe('');shop.closeFilters();
 });
 it('applies price edits only when Apply is pressed, on desktop and mobile',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?offers=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();products.calls.reset();
  const edit=(name:string,value:string)=>{const input=h.routeNativeElement!.querySelector(`input[name="${name}"]`) as HTMLInputElement;input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();};
  edit('offerMin','100');edit('offerMax','500');
  await new Promise(resolve=>setTimeout(resolve,400));await h.fixture.whenStable();expect(products).not.toHaveBeenCalled();
  (h.routeNativeElement!.querySelector('.offers-price .price-apply') as HTMLButtonElement).click();await h.fixture.whenStable();h.detectChanges();expect(shop.min).toBe(100);expect(shop.max).toBe(500);expect(products).toHaveBeenCalledTimes(1);
  products.calls.reset();shop.openFilters();h.detectChanges();edit('min','50');edit('max','400');
  await new Promise(resolve=>setTimeout(resolve,400));expect(products).not.toHaveBeenCalled();shop.finishFilters();await h.fixture.whenStable();
  expect(shop.min).toBe(50);expect(shop.max).toBe(400);expect(shop.mobileFiltersOpen).toBeFalse();
 });
 it('shows global search products without filters, sorting or department navigation',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?q=coca&search=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  expect(shop.title).toBe('Search results for “coca”');expect(h.routeNativeElement!.querySelector('.desktop-filter-sidebar')).toBeNull();
  expect(h.routeNativeElement!.querySelector('.catalog-search')).toBeNull();expect(h.routeNativeElement!.querySelector('.shop-breadcrumb')).toBeNull();
  expect(h.routeNativeElement!.querySelector('.mobile-filter-button')).toBeNull();expect(h.routeNativeElement!.querySelector('.results-actions')).toBeNull();expect(h.routeNativeElement!.querySelector('.department-browser')).toBeNull();
  expect(products.calls.mostRecent().args[0].get('category')).toBeNull();expect(products.calls.mostRecent().args[0].get('q')).toBe('coca');expect(h.routeNativeElement!.querySelector('app-product-card')).not.toBeNull();
  const searchInput=h.routeNativeElement!.querySelector('.results-search input') as HTMLInputElement;searchInput.value='';searchInput.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();await new Promise(resolve=>setTimeout(resolve,350));await h.fixture.whenStable();expect(shop.isSearchPage).toBeTrue();expect(shop.category).toBe('');expect(shop.products).toEqual([]);h.detectChanges();expect(h.routeNativeElement!.querySelector('.search-suggestions')).not.toBeNull();expect(h.routeNativeElement!.querySelector('.results-heading')).toBeNull();expect((h.routeNativeElement!.querySelector('.results-search input') as HTMLInputElement).value).toBe('');
 });
 it('searches while typing after a short delay and clears the query without a Search button',async()=>{
  const h=await RouterTestingHarness.create();await h.navigateByUrl('/shop?category=actual-category&all=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  const input=h.routeNativeElement!.querySelector('.catalog-search input') as HTMLInputElement;
  expect(h.routeNativeElement!.querySelector('.catalog-search button')).toBeNull();products.calls.reset();
  input.value='milk';input.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();expect(products).not.toHaveBeenCalled();
  await new Promise(resolve=>setTimeout(resolve,350));await h.fixture.whenStable();
  expect(products.calls.mostRecent().args[0].get('q')).toBe('milk');
  input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));h.detectChanges();
  await new Promise(resolve=>setTimeout(resolve,350));await h.fixture.whenStable();expect(products.calls.mostRecent().args[0].get('q')).toBeNull();
 });
 beforeEach(()=>{category=jasmine.createSpy().and.rejectWith(new CustomerApiError('This collection is currently unavailable.',404));spyOn(window,'IntersectionObserver').and.returnValue({observe:()=>{},disconnect:()=>{},unobserve:()=>{}} as unknown as IntersectionObserver);products=jasmine.createSpy().and.resolveTo({data:[{id:'actual-product',title:'Backend milk',department:'actual-category',brand:'Actual brand',price:450,oldPrice:500,image:'',rating:0}],total:1,brands:[{name:'Actual brand',count:1}]});TestBed.configureTestingModule({providers:[provideRouter([{path:'shop',component:ShopComponent,children:SHOP_CHILD_ROUTES}]),{provide:StorefrontService,useValue:{categories:signal([{id:'actual-category',name:'Dairy',image:'',productCount:1,subcategories:[{id:'actual-child',name:'Milk',image:'',productCount:1},{id:'second-child',name:'Yogurt',image:'',productCount:1}]}]),error:signal(''),categoryId:(alias:string)=>alias==='dairy'?'actual-category':null,loadCategories:()=>Promise.resolve(),category,products}}]});});
 it('shows the category and department in the breadcrumb, and keeps Shop for special offers',async()=>{
  const h=await RouterTestingHarness.create();const trail=()=>[...h.routeNativeElement!.querySelectorAll('.shop-breadcrumb > :not([aria-hidden])')].map(item=>item.textContent!.trim());
  await h.navigateByUrl('/shop?category=actual-category&subcategory=second-child',ShopComponent);await h.fixture.whenStable();h.detectChanges();
  expect(trail()).toEqual(['Home','Dairy','Yogurt']);expect(h.routeNativeElement!.querySelector('.shop-breadcrumb a[href="/shop/dairy/milk"]')!.textContent).toBe('Dairy');
  await h.navigateByUrl('/shop?category=actual-category&all=1',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(trail()).toEqual(['Home','Dairy','Milk']);
  await h.navigateByUrl('/shop?offers=1&category=actual-category',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(trail()).toEqual(['Home','Shop','Special Offers']);
 });
 it('reads category and department names from the address',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop/dairy/yogurt?sort=name',ShopComponent);await h.fixture.whenStable();
  expect(shop.title).toBe('Yogurt');expect(products).toHaveBeenCalledTimes(1);const sent=products.calls.mostRecent().args[0] as URLSearchParams;
  expect(sent.get('category')).toBe('actual-category');expect(sent.get('subcategory')).toBe('second-child');expect(sent.get('sort')).toBe('name');expect(TestBed.inject(Router).url).toBe('/shop/dairy/yogurt?sort=name');
 });
 it('moves older links to the readable address and keeps their filters',async()=>{
  const h=await RouterTestingHarness.create();const router=TestBed.inject(Router);const open=async(url:string)=>{await h.navigateByUrl(url);await h.fixture.whenStable();return router.url;};
  expect(await open('/shop?category=ACTUAL-CATEGORY&subcategory=second-child&brand=Actual%20brand')).toBe('/shop/dairy/yogurt?brand=Actual%20brand');
  expect(await open('/shop?category=actual-category&all=1')).toBe('/shop/dairy/milk');
  expect(await open('/shop/actual-category/actual-child')).toBe('/shop/dairy/milk');expect(await open('/shop/dairy/unknown')).toBe('/shop/dairy/milk');
 });
 it('stays on the same page between a category and its departments, without the full-page loader',async()=>{
  const h=await RouterTestingHarness.create();const router=TestBed.inject(Router);const shop=await h.navigateByUrl('/shop/dairy',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(products.calls.mostRecent().args[2]).toBeFalse();
  shop.chooseDepartment('second-child');await h.fixture.whenStable();h.detectChanges();expect(router.url).toBe('/shop/dairy/yogurt');expect(products.calls.mostRecent().args[2]).toBeTrue();
  (h.routeNativeElement!.querySelector('.shop-breadcrumb a[href="/shop/dairy/milk"]') as HTMLElement).click();await h.fixture.whenStable();h.detectChanges();
  expect(router.url).toBe('/shop/dairy/milk');expect(shop.title).toBe('Milk');expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');expect(products.calls.mostRecent().args[2]).toBeTrue();expect(products).toHaveBeenCalledTimes(3);
 });
 it('uses backend category IDs and products on direct navigation',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child&sort=price-asc',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.title).toBe('Milk');expect(shop.total).toBe(1);expect(shop.visibleProducts[0].title).toBe('Backend milk');expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');expect(h.routeNativeElement!.querySelectorAll('app-product-card').length).toBe(1);});
 it('opens a category on its first department',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.subcategory).toBe('actual-child');expect(shop.title).toBe('Milk');expect(h.routeNativeElement!.querySelector('.department.is-active')!.textContent).toContain('Milk');expect(products).toHaveBeenCalledTimes(1);expect(shop.departments.map(d=>d.name)).toEqual(['Milk','Yogurt']);expect(h.routeNativeElement!.querySelector('.department--all')).toBeNull();expect(products.calls.mostRecent().args[0].get('category')).toBe('actual-category');expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');});
 it('replaces the category address, so Back leaves the category',async()=>{
  const h=await RouterTestingHarness.create();const router=TestBed.inject(Router);await h.navigateByUrl('/shop?offers=1',ShopComponent);await h.fixture.whenStable();
  const navigate=spyOn(router,'navigate').and.callThrough();await h.navigateByUrl('/shop/dairy');await h.fixture.whenStable();
  expect(router.url).toBe('/shop/dairy/milk');expect(navigate).toHaveBeenCalledTimes(1);expect(navigate.calls.mostRecent().args[1]!.replaceUrl).toBeTrue();
 });
 it('opens a category without departments, and searches or brand links across the whole category',async()=>{
  const h=await RouterTestingHarness.create();const router=TestBed.inject(Router);const open=async(url:string)=>{const shop=await h.navigateByUrl(url,ShopComponent);await h.fixture.whenStable();return shop;};
  expect((await open('/shop/dairy?q=yogurt')).subcategory).toBe('');expect(router.url).toBe('/shop/dairy?q=yogurt');
  expect((await open('/shop/dairy?brand=Actual%20brand')).subcategory).toBe('');
  const id='99999999-9999-4999-8999-999999999999';category.and.resolveTo({id,name:'Home Decor',image:'',productCount:0,subcategories:[]});
  const shop=await open('/shop/'+id);expect(shop.title).toBe('Home Decor');expect(shop.error).toBe('');expect(shop.loading).toBeFalse();expect(router.url).toBe('/shop/'+id);
 });
 it('clears the prior brand when selecting a different department',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child&brand=Actual%20brand',ShopComponent);await h.fixture.whenStable();products.and.resolveTo({data:[],total:0,brands:[{name:'Yogurt brand',count:1}]});shop.chooseDepartment('second-child');await h.fixture.whenStable();expect(shop.category).toBe('actual-category');expect(shop.subcategory).toBe('second-child');expect(shop.selectedBrands).toEqual([]);expect(shop.brands).toEqual(['Yogurt brand']);expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('second-child');});
 it('preserves backend brand filters and reloads on route changes',async()=>{const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();shop.toggleBrand('Actual brand');await h.fixture.whenStable();expect(shop.selectedBrands).toEqual(['Actual brand']);expect(products.calls.mostRecent().args[0].get('brand')).toBe('Actual brand');await TestBed.inject(Router).navigateByUrl('/shop?category=actual-category&q=milk');await h.fixture.whenStable();expect(shop.selectedBrands).toEqual([]);expect(products.calls.mostRecent().args[0].get('q')).toBe('milk');});
 it('shows an error instead of demo products when the API fails',async()=>{products.and.rejectWith(new CustomerApiError('Connection unavailable',0));const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category',ShopComponent);await h.fixture.whenStable();h.detectChanges();expect(shop.visibleProducts).toEqual([]);expect(h.routeNativeElement!.textContent).toContain('Connection unavailable');});

 it('opens the category when a link names it in words',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=dairy',ShopComponent);await h.fixture.whenStable();
  expect(shop.category).toBe('actual-category');expect(shop.subcategory).toBe('actual-child');expect(category).not.toHaveBeenCalled();
 });
 it('opens a hidden banner category on its first department',async()=>{
  category.and.resolveTo({id:'99999999-9999-4999-8999-999999999999',name:'Electronics',image:'',productCount:1,subcategories:[{id:'hidden-child',name:'Appliances',image:'',productCount:1}]});
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=99999999-9999-4999-8999-999999999999',ShopComponent);await h.fixture.whenStable();
  expect(shop.subcategory).toBe('hidden-child');expect(products.calls.mostRecent().args[0].get('category')).toBe('99999999-9999-4999-8999-999999999999');
 });
 it('resolves banner category IDs regardless of letter casing',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=ACTUAL-CATEGORY&all=1',ShopComponent);await h.fixture.whenStable();
  expect(shop.selectedCategory?.name).toBe('Dairy');expect(shop.departments.length).toBe(2);expect(shop.total).toBe(1);
 });
 it('loads a hidden banner category and its departments without adding it to the top row',async()=>{
  category.and.resolveTo({id:'99999999-9999-4999-8999-999999999999',name:'Electronics',image:'',productCount:1,subcategories:[{id:'hidden-child',name:'Appliances',image:'',productCount:1}]});
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=99999999-9999-4999-8999-999999999999&all=1',ShopComponent);await h.fixture.whenStable();
  expect(shop.selectedCategory?.name).toBe('Electronics');expect(shop.title).toBe('Appliances');expect(shop.departments[0].name).toBe('Appliances');expect(shop.total).toBe(1);expect(shop.storefront.categories().length).toBe(1);
  shop.chooseDepartment('hidden-child');await h.fixture.whenStable();expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('hidden-child');
 });
 it('explains unavailable collections without loading unrelated products',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=inactive-category&all=1',ShopComponent);await h.fixture.whenStable();
  expect(shop.loading).toBeFalse();expect(shop.error).toContain('currently unavailable');expect(products).not.toHaveBeenCalled();
 });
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
  products.and.rejectWith(new CustomerApiError('Connection interrupted',0));await shop.loadMore();expect(shop.products.length).toBe(24);expect(shop.loadMoreError).toBe('Connection interrupted');expect(shop.page).toBe(1);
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
 describe('changing filters on a loaded page',()=>{
  const ids=(shop:ShopComponent)=>shop.products.map(p=>p.id);
  const open=async()=>{products.and.resolveTo({data:batch(0,3),total:3,brands:[{name:'Actual brand',count:3}]});const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await h.fixture.whenStable();h.detectChanges();return {h,shop,page:h.routeNativeElement!};};
  const hold=()=>{const answers:{resolve:(r:any)=>void;reject:(e:any)=>void;signal:AbortSignal}[]=[];products.and.callFake((_q:any,signal:AbortSignal)=>new Promise((resolve,reject)=>answers.push({resolve,reject,signal})));return answers;};
  const settle=async(h:RouterTestingHarness)=>{await new Promise(resolve=>setTimeout(resolve,20));h.detectChanges();};
  it('keeps the current products and brands on screen until the new ones arrive',async()=>{
   const {h,shop,page}=await open();const answers=hold();
   const box=page.querySelector('.desktop-brand-filters input') as HTMLInputElement;box.click();await settle(h);
   expect(page.querySelectorAll('app-product-card').length).toBe(3);expect(page.textContent).not.toContain('Loading products');expect(page.querySelector('.desktop-brand-filters input')).toBe(box);expect(box.checked).toBeTrue();
   expect(page.querySelector('.shop-results')!.getAttribute('aria-busy')).toBe('true');expect(products.calls.mostRecent().args[2]).toBeTrue();
   answers[0].resolve({data:batch(10,1),total:1,brands:[{name:'Actual brand',count:1}]});await settle(h);
   expect(ids(shop)).toEqual(['product-10']);expect(page.querySelector('.shop-results')!.getAttribute('aria-busy')).toBe('false');
  });
  it('shows only the answer to the latest change',async()=>{
   const {h,shop}=await open();const answers=hold();
   shop.update({sort:'price-asc'});await settle(h);shop.update({sort:'price-desc'});await settle(h);
   expect(answers[0].signal.aborted).toBeTrue();
   answers[1].resolve({data:batch(20,1),total:1,brands:[]});await settle(h);answers[0].resolve({data:batch(10,1),total:1,brands:[]});await settle(h);
   expect(ids(shop)).toEqual(['product-20']);expect(shop.sort).toBe('price-desc');
  });
  it('replaces the old products with the error when the change fails',async()=>{
   const {h,shop,page}=await open();const answers=hold();
   shop.update({min:100});await settle(h);answers[0].reject(new CustomerApiError('Connection interrupted',0));await settle(h);
   expect(page.querySelector('app-product-card')).toBeNull();expect(page.textContent).toContain('Connection interrupted');expect(shop.refreshing).toBeFalse();
  });
  it('still shows the loading state on the first load and for another department',async()=>{
   const answers=hold();const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&subcategory=actual-child',ShopComponent);await settle(h);
   expect(h.routeNativeElement!.textContent).toContain('Loading products');expect(products.calls.mostRecent().args[2]).toBeFalse();
   answers[0].resolve({data:batch(0,3),total:3,brands:[]});await settle(h);shop.chooseDepartment('second-child');await settle(h);
   expect(shop.title).toBe('Yogurt');expect(h.routeNativeElement!.querySelector('app-product-card')).toBeNull();expect(h.routeNativeElement!.textContent).toContain('Loading products');
  });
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
  expect(h.routeNativeElement!.querySelector('.brand-page-title h1')!.textContent).toBe('SHOP BY BRAND');
  expect(h.routeNativeElement!.querySelector('.desktop-brand-filters')).toBeNull();
  expect(h.routeNativeElement!.querySelector('.mobile-brand-filter')).toBeNull();
  expect(h.routeNativeElement!.textContent).toContain('Price range');
 }); it('opens the first department from an older View All link and lets another replace it',async()=>{
  const h=await RouterTestingHarness.create();const shop=await h.navigateByUrl('/shop?category=actual-category&all=1',ShopComponent);await h.fixture.whenStable();
  expect(shop.subcategory).toBe('actual-child');expect(shop.title).toBe('Milk');
  expect(products.calls.mostRecent().args[0].get('category')).toBe('actual-category');expect(products.calls.mostRecent().args[0].get('subcategory')).toBe('actual-child');
  shop.chooseDepartment('second-child');await h.fixture.whenStable();expect(shop.subcategory).toBe('second-child');
 });});
