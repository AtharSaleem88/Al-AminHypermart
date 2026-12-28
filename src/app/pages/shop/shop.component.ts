import { IMPORTED_BRANDS, StorefrontService, StoreCategory, departmentImageUrl } from '../../services/storefront.service';
import { loadErrorMessage } from '../../services/customer-api.service';
import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';
import { Component, ChangeDetectorRef, DestroyRef, inject, ElementRef, ViewChild, HostListener, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, Scroll } from '@angular/router';
import { distinctUntilChanged, filter, map, startWith } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CatalogFilters, CatalogProduct } from '../../data/catalog';
import { ProductCardComponent } from '../../component/product-card/product-card.component';
import { findByAddress, isCatalogId, shopPath } from '../../data/shop-links';
import { ShopStickyBars } from './shop-sticky-bars';

@Component({
  selector: 'app-shop', standalone: true,
  imports: [LoadErrorComponent, ProductImageDirective, CommonModule, FormsModule, RouterLink, ProductCardComponent],
  templateUrl: './shop.component.html', styleUrl: './shop.component.scss',
})
export class ShopComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly storefront = inject(StorefrontService);
  private linkedCategory?:StoreCategory;
  get selectedCategory() { return this.storefront.categories().find(c=>c.id.toLowerCase()===this.category.toLowerCase()) ?? (this.linkedCategory?.id.toLowerCase()===this.category ? this.linkedCategory : undefined); }
  get departments() { return this.selectedCategory?.subcategories ?? []; }
  get selectedDepartment() { return this.departments.find(d=>d.id.toLowerCase()===this.subcategory); }
  subcategory = '';
  private categoriesReady = false;
  private destroyed = false;
  products: CatalogProduct[] = [];
  total = 0; loading = true; error = ''; private requestId = 0; private browserReady = false; private query = new URLSearchParams();
  private brandCounts: {name:string;count:number}[] = [];
  get brands() { return this.brandCounts.map(b=>b.name); }
  /** New results are on their way while the current ones stay on screen. */
  refreshing = false;
  /** Page whose products are shown. Filters, prices, sorting and search change its results, not the page itself. */
  private view = ''; private sameView = false; private loaded = false;
  /** Moving between a category and its departments. Only the product list loads, without covering the page. */
  private sameCategory = false;
  /** Path as opened, or empty when the link still names its category in the query. */
  private address = '';
  brandsExpanded = false;
  get visibleBrands():string[] {
    if(this.brandsExpanded)return this.brands;
    // Brands stay where they are when ticked, so the list does not move under the pointer.
    return this.brands.filter((brand,i)=>i<12 || this.selectedBrands.includes(brand));
  }
  readonly pageSize = 24;
  loadingMore = false;
  loadMoreError = '';
  private reachedEnd = false;
  private observer?: IntersectionObserver;
  private productRequest?: AbortController;
  private observeFrame?: number;
  private searchTimer?: ReturnType<typeof setTimeout>;
  searchChanged(value:string):void {
    this.searchDraft=value;clearTimeout(this.searchTimer);
    this.searchTimer=setTimeout(()=>{const q=this.searchDraft.trim();if(q!==this.search)this.update({q:q||null,search:this.isSearchPage?'1':null});},300);
  }
  searchNow():void {clearTimeout(this.searchTimer);this.update({q:this.searchDraft.trim()||null,search:this.isSearchPage?'1':null});}
  @ViewChild('loadMoreAnchor', {static:true}) loadMoreAnchor!: ElementRef<HTMLElement>;
  get hasMore(): boolean { return !this.reachedEnd && this.page * this.pageSize < this.total; }
  category = ''; selectedBrands: string[] = []; min = 0;
  /** Null means no upper price limit. */
  max: number | null = null;
  get isBrandPage():boolean { return !this.offers && !this.category && this.selectedBrands.length>0; }
  get isSearchPage():boolean { return !this.category&&!this.offers&&!this.selectedBrands.length&&(!!this.search||this.query.get('search')==='1'); }
  search = ''; private shownSearch = ''; sort = 'popular'; offers = false; page = 1;
  draftMin: number | null = null; draftMax: number | null = null; searchDraft = '';

  @ViewChild('shopPage', {static:true}) private shopPage!: ElementRef<HTMLElement>;
  private stickyBars?: ShopStickyBars;
  /** Scroll position when the customer changed the results. */
  private heldScroll?: number;
  mobileFiltersOpen = false;
  private mobileView = false;
  @ViewChild('filterDialog') filterDialog!: ElementRef<HTMLDialogElement>;
  constructor() {
    afterNextRender(() => {
      this.browserReady = true;
      this.stickyBars = new ShopStickyBars(this.shopPage.nativeElement);
      if(typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(entries => {
          if(entries.some(entry=>entry.isIntersecting) && this.hasMore && !this.loading && !this.loadingMore && !this.loadMoreError) void this.loadMore();
        }, {rootMargin:'320px 0px',threshold:0});
      }
      this.mobileView = window.matchMedia('(max-width: 991px)').matches;
      void this.storefront.loadCategories().then(() => {
        this.categoriesReady=true;
        if(this.storefront.error()) {this.error=this.storefront.error();this.loading=false;this.changeDetector.markForCheck();return;}
        this.resolveDepartment();
      });
    });
    this.destroyRef.onDestroy(()=>{clearTimeout(this.searchTimer);this.destroyed=true;this.stickyBars?.destroy(); ++this.requestId;this.productRequest?.abort();this.observer?.disconnect();if(this.observeFrame!==undefined)cancelAnimationFrame(this.observeFrame); });
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if(!(event instanceof Scroll) || this.heldScroll===undefined)return;
      const top=this.heldScroll;this.heldScroll=undefined;
      if(event.position)return;
      // The router goes to the top of the page right after this event. Undo that before it shows.
      queueMicrotask(()=>{
        const routed=window.scrollY;
        window.scrollTo({top,behavior:'instant'});
        if(this.sameView && this.refreshing)return;
        if(this.stickyBars?.listPassed)this.stickyBars.scrollToListStart(!this.sameView);
        else if(!this.sameView)window.scrollTo({top:routed,behavior:'instant'});
      });
    });
    // Path and query are read together, so a link that changes both loads its products once.
    this.router.events.pipe(filter(event=>event instanceof NavigationEnd),startWith(null),map(()=>this.route.snapshot),distinctUntilChanged(),takeUntilDestroyed(this.destroyRef)).subscribe(snapshot => {
      clearTimeout(this.searchTimer);
      const params = snapshot.queryParamMap;
      const path = snapshot.firstChild?.paramMap;
      const segments = [path?.get('category'),path?.get('department')].filter((part):part is string=>!!part);
      this.address = ['category','subcategory','all'].some(key=>params.has(key)) ? '' : ['/shop',...segments].join('/');
      const [previousCategory,previousDepartment,previousOffers]=[this.category,this.subcategory,this.offers];
      this.category = (segments[0] ?? params.get('category') ?? '').toLowerCase();
      this.subcategory = (segments[1] ?? params.get('subcategory') ?? '').toLowerCase();
      this.readAddressNames();
      if(this.category!==previousCategory || this.subcategory!==previousDepartment)this.brandsExpanded=false;
      ++this.requestId; this.productRequest?.abort();this.observer?.disconnect();this.loadingMore=false;this.loadMoreError='';
      this.selectedBrands = (params.get('brand') ?? '').split(',').filter(Boolean);
      const min = this.price(params.get('min')) ?? 0;
      const limit = this.price(params.get('max'));
      const max = limit === null ? null : Math.max(min, limit);
      // Keep prices the customer is still typing when only another filter, such as sorting, changed.
      if(min!==this.min || max!==this.max) { this.min=min; this.max=max; this.resetPriceDraft(); }
      this.search = params.get('q') ?? '';
      this.sort = ['price-asc', 'price-desc', 'name'].includes(params.get('sort') ?? '') ? params.get('sort')! : 'popular';
      this.offers = params.get('offers') === '1' || params.get('filter') === 'offers';
      this.query = new URLSearchParams();
      for (const key of params.keys) { if(['category','subcategory','all'].includes(key))continue;const value = params.get(key); if(value) this.query.set(key,value); }
      this.query.set('pageSize', String(this.pageSize));
      this.query.set('page','1');
      if(this.offers) this.query.set('offers','true');
      this.queryCategory();
      this.sameCategory = !!this.category && this.category===previousCategory && !this.offers && !previousOffers && (this.loaded || this.sameCategory);
      const view = this.viewKey;
      this.sameView = view===this.view; this.view = view;
      if(this.sameView && this.loaded) this.refreshing=true;
      else { this.loaded=false;this.refreshing=false;this.products=[];this.total=0;this.brandCounts=[];this.loading=true;this.page=1;this.reachedEnd=false;this.shownSearch=this.search; }
      if(this.browserReady && this.categoriesReady) this.resolveDepartment();
      this.searchDraft = this.search;
    });
  }
  private get viewKey():string { return this.offers ? 'offers' : this.isSearchPage ? 'search' : this.category ? [this.category,this.subcategory].join() : 'brand:'+this.selectedBrands.join(); }
  /** Turns the names in the address into IDs, as far as the categories have loaded. */
  private readAddressNames():void {
    this.category = findByAddress(this.storefront.categories(),this.category)?.id.toLowerCase() ?? this.category;
    this.subcategory = findByAddress(this.departments,this.subcategory)?.id.toLowerCase() ?? this.subcategory;
  }
  private queryCategory():void {
    for(const [key,value] of [['category',this.category],['subcategory',this.subcategory]]) { if(value)this.query.set(key,value);else this.query.delete(key); }
  }
  /** A category opens on its first department, except for links that search it or pick a brand, which could miss their products there. */
  private get showsWholeCategory():boolean { return !!this.search || this.selectedBrands.length>0; }
  categoryPath(id:string):string { return shopPath(this.storefront.categories(),id); }
  path(department=this.subcategory):string { return shopPath(this.storefront.categories(),this.category,department); }
  private async resolveDepartment(): Promise<void> {
    this.readAddressNames();this.queryCategory();
    if(this.offers || this.isSearchPage || (!this.category && this.selectedBrands.length)) { void this.loadProducts();return; }
    if(this.category && !this.selectedCategory) {
      // Some links name a category in words ("dairy") instead of using its ID.
      const named=this.storefront.categoryId(this.category);
      if(named) this.category=named.toLowerCase();
      else if(!isCatalogId(this.category)) {this.error='This collection is currently unavailable. Please explore our other categories.';this.loading=false;this.changeDetector.markForCheck();return;}
    }
    if(this.category && !this.selectedCategory) {
      const requestedCategory=this.category;
      const request=this.requestId;
      try {
        const category=await this.storefront.category(requestedCategory);
        if(this.destroyed || request!==this.requestId || requestedCategory!==this.category)return;
        this.linkedCategory=category;
      } catch(error) {
        if(this.destroyed || request!==this.requestId)return;
        this.error=loadErrorMessage(error);
        this.loading=false;this.changeDetector.markForCheck();return;
      }
    }
    const parent=this.selectedCategory ?? (!this.category ? this.storefront.categories()[0] : undefined);
    if(!parent) {this.error=this.storefront.error() || 'This collection is currently unavailable. Please explore our other categories.';this.loading=false;this.changeDetector.markForCheck();return;}
    this.category=parent.id.toLowerCase();
    this.subcategory=(findByAddress(parent.subcategories,this.subcategory) ?? (this.showsWholeCategory ? undefined : parent.subcategories[0]))?.id.toLowerCase() ?? '';
    // Older links, IDs and addresses without a known department move to the standard address.
    if(this.path()!==this.address) {
      // The products have not loaded yet, so the new address still counts as opening the page.
      this.view='';
      void this.router.navigate([this.path()],{queryParams:{category:null,subcategory:null,all:null,page:null},queryParamsHandling:'merge',replaceUrl:true});
      return;
    }
    this.queryCategory();this.view=this.viewKey;
    void this.loadProducts();
  }
  departmentImage(department: {name:string;image:string}): string {
    return departmentImageUrl(department);
  }
  async loadProducts(): Promise<void> {
    if(this.isSearchPage&&!this.search.trim()){this.loaded=false;this.refreshing=false;this.shownSearch='';this.products=[];this.total=0;this.loading=false;this.error='';this.changeDetector.markForCheck();return;}
    if(this.storefront.error()) { await this.storefront.loadCategories(); if(this.storefront.error()) {this.error=this.storefront.error();this.loading=false;this.changeDetector.markForCheck();return;}this.resolveDepartment();return; }
    const request=++this.requestId; this.observer?.disconnect();this.loading=!this.refreshing;this.loadingMore=false;this.error='';this.loadMoreError='';
    const refresh=this.refreshing;
    this.productRequest?.abort();this.productRequest=new AbortController();
    const query=new URLSearchParams(this.query);query.set('page','1');
    try {
      const result=await this.storefront.products(query,this.productRequest.signal,this.sameView || this.sameCategory);if(request!==this.requestId)return;
      this.products=this.uniqueProducts(result.data);this.total=result.total;this.brandCounts=result.brands;this.page=1;
      this.reachedEnd=result.data.length<this.pageSize || this.pageSize>=this.total;this.loaded=true;
    } catch(e) { if(request!==this.requestId)return;this.products=[];this.total=0;this.loaded=false;this.error=loadErrorMessage(e); }
    finally {if(request===this.requestId) {
      this.loading=false;this.refreshing=false;this.shownSearch=this.search;this.changeDetector.markForCheck();
      // Swap the products and return to the start of the list in one step, so nothing visibly jumps.
      if(refresh && this.heldScroll===undefined && this.stickyBars?.listPassed){this.changeDetector.detectChanges();this.stickyBars.scrollToListStart();}
      this.observeMore();
    }}
  }
  async loadMore(): Promise<void> {
    if(this.loading || this.refreshing || this.loadingMore || !this.hasMore)return;
    const request=this.requestId;const next=this.page+1;this.loadingMore=true;this.loadMoreError='';this.observer?.disconnect();
    this.productRequest=new AbortController();
    const query=new URLSearchParams(this.query);query.set('page',String(next));
    try {
      const result=await this.storefront.products(query,this.productRequest.signal,true);if(request!==this.requestId)return;
      this.products=this.uniqueProducts([...this.products,...result.data]);this.total=result.total;this.page=next;
      this.reachedEnd=result.data.length<this.pageSize || next*this.pageSize>=result.total;
    } catch(e) { if(request!==this.requestId)return;this.loadMoreError=loadErrorMessage(e); }
    finally {if(request===this.requestId) {this.loadingMore=false;this.changeDetector.markForCheck();if(!this.loadMoreError)this.observeMore();}}
  }
  private uniqueProducts(products: typeof this.products): typeof this.products { return [...new Map(products.map(product=>[product.id,product])).values()]; }
  private observeMore(): void {
    if(this.observeFrame!==undefined)cancelAnimationFrame(this.observeFrame);
    if(this.hasMore && this.observer && this.browserReady) this.observeFrame=requestAnimationFrame(()=> {if(!this.destroyed)this.observer?.observe(this.loadMoreAnchor.nativeElement);});
  }
  get refinementCount(): number { return this.selectedBrands.length + Number(this.hasPriceFilter) + (this.offers ? Number(!!this.category) + Number(!!this.subcategory) : 0); }
  private get hasPriceFilter(): boolean { return this.min > 0 || this.max !== null; }
  private resetPriceDraft(): void { this.draftMin = this.min || null; this.draftMax = this.max; }
  openFilters(): void {
    this.resetPriceDraft();
    this.filterDialog.nativeElement.showModal();
    this.mobileFiltersOpen = true;
  }
  onFilterBackdropClick(event: MouseEvent): void {
    if (event.target === this.filterDialog.nativeElement) this.closeFilters();
  }
  closeFilters(): void {
    this.filterDialog.nativeElement.close();
    this.mobileFiltersOpen = false;
  }
  finishFilters(): void {
    this.applyPrice();
    this.closeFilters();
  }
  @HostListener('window:resize') onResize(): void {
    if (this.mobileFiltersOpen && window.innerWidth > 991) this.closeFilters();
  }
  /** Empty, zero and invalid prices all mean no limit. */
  private price(value: string | number | null): number | null {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  get filters(): CatalogFilters { return { category: this.category, brands: this.selectedBrands, min: this.min, max: this.max, q: this.search, sort: this.sort, offers: this.offers }; }
  get filteredProducts() { return this.products; }
  get visibleProducts() { return this.products; }
  private get brandTitle() { return this.selectedBrands.every(brand => IMPORTED_BRANDS.includes(brand)) ? 'Imported' : this.selectedBrands.join(', '); }
  get title() { return this.isSearchPage ? (this.shownSearch.trim() ? `Search results for “${this.shownSearch.trim()}”` : 'Search results') : this.offers ? 'FLASH SMILE DISCOUNTS' : this.selectedDepartment?.name ?? this.selectedCategory?.name ?? (this.selectedBrands.length ? this.brandTitle : 'Shop'); }
  get resultStart() { return this.products.length ? 1 : 0; }
  get resultEnd() { return this.products.length; }
  get hasFilters() { return !!(this.category || this.selectedBrands.length || this.search || this.offers || this.hasPriceFilter); }
  get hasOfferFilters(): boolean { return !!(this.category || this.selectedBrands.length || this.search || this.hasPriceFilter); }
  /** Shown on the Special Offers page only. */
  saving(product: CatalogProduct): string {
    const amount = Math.round(product.oldPrice - product.price);
    return this.offers && amount > 0 ? `Save Rs. ${amount.toLocaleString('en-US')}` : '';
  }
  countBrand(name: string) { return this.brandCounts.find(b=>b.name===name)?.count ?? 0; }
  update(params: Record<string, string | number | null>, department = this.subcategory): void {
    this.heldScroll=window.scrollY;
    void this.router.navigate([this.offers ? '/shop' : this.path(department)], { queryParams: { ...params, page: null }, queryParamsHandling: 'merge' });
  }
  chooseOfferCategory(id: string): void {
    this.update({ category: id || null, subcategory: null, brand:null });
  }
  chooseOfferSubcategory(id:string):void { this.update({subcategory:id || null,brand:null}); }

  chooseDepartment(id: string): void { this.draftMin = null; this.draftMax = null; this.update({ brand: null, min:null, max:null, q:null }, id); }
  toggleBrand(brand: string): void {
    const next = this.selectedBrands.includes(brand) ? this.selectedBrands.filter(b => b !== brand) : [...this.selectedBrands, brand];
    this.update({ brand: next.join(',') || null });
  }
  applyPrice(): void {
    let min=this.price(this.draftMin),max=this.price(this.draftMax);
    if(min!==null && max!==null && min>max)[min,max]=[max,min];
    if((min ?? 0)!==this.min || max!==this.max)this.update({ min, max });
  }
  clear(): void {
    this.draftMin = null; this.draftMax = null;
    this.heldScroll=window.scrollY;
    const queryParams = this.offers
      ? { offers: '1' }
      : this.isBrandPage ? {brand:this.selectedBrands.join(',')}
      : {};
    void this.router.navigate([this.offers ? '/shop' : this.path()], { queryParams });
  }
}
