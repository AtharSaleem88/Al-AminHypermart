import { IMPORTED_BRANDS, StorefrontService, StoreCategory, departmentImageUrl } from '../../services/storefront.service';
import { loadErrorMessage } from '../../services/customer-api.service';
import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';
import { Component, ChangeDetectorRef, DestroyRef, inject, ElementRef, ViewChild, HostListener, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CatalogFilters, CatalogProduct } from '../../data/catalog';
import { ProductCardComponent } from '../../component/product-card/product-card.component';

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
  subcategory = '';
  private categoriesReady = false;
  private destroyed = false;
  products: CatalogProduct[] = [];
  total = 0; loading = true; error = ''; private requestId = 0; private browserReady = false; private query = new URLSearchParams();
  private brandCounts: {name:string;count:number}[] = [];
  get brands() { return this.brandCounts.map(b=>b.name); }
  brandsExpanded = false;
  get visibleBrands():string[] {
    if(this.brandsExpanded)return this.brands;
    const selected=this.brands.filter(brand=>this.selectedBrands.includes(brand));
    return [...selected,...this.brands.filter(brand=>!this.selectedBrands.includes(brand))].slice(0,12);
  }
  readonly pageSize = 24;
  loadingMore = false;
  loadMoreError = '';
  private reachedEnd = false;
  private observer?: IntersectionObserver;
  private productRequest?: AbortController;
  private observeFrame?: number;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private priceTimer?: ReturnType<typeof setTimeout>;
  priceChanged():void {
    clearTimeout(this.priceTimer);
    if(!this.mobileFiltersOpen)this.priceTimer=setTimeout(()=>this.applyPrice(),350);
  }
  searchChanged(value:string):void {
    this.searchDraft=value;clearTimeout(this.searchTimer);
    this.searchTimer=setTimeout(()=>{const q=this.searchDraft.trim();if(q!==this.search)this.update({q:q||null,search:this.isSearchPage?'1':null});},300);
  }
  searchNow():void {clearTimeout(this.searchTimer);this.update({q:this.searchDraft.trim()||null,search:this.isSearchPage?'1':null});}
  @ViewChild('loadMoreAnchor', {static:true}) loadMoreAnchor!: ElementRef<HTMLElement>;
  get hasMore(): boolean { return !this.reachedEnd && this.page * this.pageSize < this.total; }
  category = ''; selectedBrands: string[] = []; min = 0; max = 3000;
  get isBrandPage():boolean { return !this.offers && !this.category && this.selectedBrands.length>0; }
  get isSearchPage():boolean { return !this.category&&!this.offers&&!this.selectedBrands.length&&(!!this.search||this.query.get('search')==='1'); }
  get categoryOverview():boolean { return !!this.category && !this.subcategory && this.query.get('all')==='1'; }
  search = ''; sort = 'popular'; offers = false; page = 1;
  draftMin = 0; draftMax = 3000; searchDraft = '';

  mobileFiltersOpen = false;
  private mobileView = false;
  @ViewChild('filterDialog') filterDialog!: ElementRef<HTMLDialogElement>;
  constructor() {
    afterNextRender(() => {
      this.browserReady = true;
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
    this.destroyRef.onDestroy(()=>{clearTimeout(this.searchTimer);clearTimeout(this.priceTimer);this.destroyed=true; ++this.requestId;this.productRequest?.abort();this.observer?.disconnect();if(this.observeFrame!==undefined)cancelAnimationFrame(this.observeFrame); });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      clearTimeout(this.searchTimer);
      clearTimeout(this.priceTimer);
      const category = (params.get('category') ?? '').toLowerCase();
      if(category!==this.category || (params.get('subcategory') ?? '')!==this.subcategory)this.brandsExpanded=false;
      this.category = category;
      this.subcategory=(params.get('subcategory') ?? '').toLowerCase();
      ++this.requestId; this.productRequest?.abort();this.observer?.disconnect(); this.products=[]; this.total=0; this.brandCounts=[]; this.loading=true; this.loadingMore=false;this.loadMoreError='';this.reachedEnd=false;
      this.selectedBrands = (params.get('brand') ?? '').split(',').filter(Boolean);
      this.min = this.number(params.get('min'), 0);
      this.max = Math.max(this.min, this.number(params.get('max'), 3000));
      this.search = params.get('q') ?? '';
      this.sort = ['price-asc', 'price-desc', 'name'].includes(params.get('sort') ?? '') ? params.get('sort')! : 'popular';
      this.offers = params.get('offers') === '1' || params.get('filter') === 'offers';
      this.page = 1;
      this.query = new URLSearchParams();
      for (const key of params.keys) { const value = params.get(key); if(value) this.query.set(key,value); }
      this.query.set('pageSize', String(this.pageSize));
      this.query.set('page','1');
      if(this.offers) this.query.set('offers','true');
      if(this.browserReady && this.categoriesReady) this.resolveDepartment();
      this.draftMin = this.min; this.draftMax = this.max; this.searchDraft = this.search;
    });
  }
  private async resolveDepartment(): Promise<void> {
    if(this.offers || this.isSearchPage || (!this.category && this.selectedBrands.length)) { void this.loadProducts();return; }
    if(this.category && !this.selectedCategory) {
      // Some links name a category in words ("dairy") instead of using its ID.
      const named=this.storefront.categoryId(this.category);
      if(named) { void this.router.navigate(['/shop'],{queryParams:{category:named},queryParamsHandling:'merge',replaceUrl:true});return; }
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
    if(this.categoryOverview){void this.loadProducts();return;}
    const child=parent.subcategories?.find(d=>d.id.toLowerCase()===this.subcategory) ?? parent.subcategories?.[0];
    const childId=child?.id.toLowerCase() ?? '';
    if(this.category!==parent.id.toLowerCase() || this.subcategory!==childId) {
      void this.router.navigate(['/shop'],{queryParams:{category:parent.id,subcategory:childId || null,page:null,brand:null},queryParamsHandling:'merge',replaceUrl:true});
      return;
    }
    void this.loadProducts();
  }
  departmentImage(department: {name:string;image:string}): string {
    return departmentImageUrl(department);
  }
  async loadProducts(): Promise<void> {
    if(this.isSearchPage&&!this.search.trim()){this.products=[];this.total=0;this.loading=false;this.error='';this.changeDetector.markForCheck();return;}
    if(this.storefront.error()) { await this.storefront.loadCategories(); if(this.storefront.error()) {this.error=this.storefront.error();this.loading=false;this.changeDetector.markForCheck();return;}this.resolveDepartment();return; }
    const request=++this.requestId; this.observer?.disconnect();this.loading=true;this.loadingMore=false;this.error='';this.loadMoreError='';this.page=1;this.reachedEnd=false;
    this.productRequest?.abort();this.productRequest=new AbortController();
    const query=new URLSearchParams(this.query);query.set('page','1');
    try {
      const result=await this.storefront.products(query,this.productRequest.signal);if(request!==this.requestId)return;
      this.products=this.uniqueProducts(result.data);this.total=result.total;this.brandCounts=result.brands;
      this.reachedEnd=result.data.length<this.pageSize || this.page*this.pageSize>=this.total;
    } catch(e) { if(request!==this.requestId)return;this.products=[];this.total=0;this.error=loadErrorMessage(e); }
    finally {if(request===this.requestId) { this.loading=false;this.changeDetector.markForCheck();this.observeMore(); }}
  }
  async loadMore(): Promise<void> {
    if(this.loading || this.loadingMore || !this.hasMore)return;
    const request=this.requestId;const next=this.page+1;this.loadingMore=true;this.loadMoreError='';this.observer?.disconnect();
    this.productRequest=new AbortController();
    const query=new URLSearchParams(this.query);query.set('page',String(next));
    try {
      const result=await this.storefront.products(query,this.productRequest.signal);if(request!==this.requestId)return;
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
  get refinementCount(): number { return this.selectedBrands.length + Number(this.min > 0 || this.max !== 3000) + (this.offers ? Number(!!this.category) + Number(!!this.subcategory) : 0); }
  openFilters(): void {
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
  private number(value: string | null, fallback: number): number {
    const n = value === null || value.trim() === '' ? NaN : Number(value);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  }
  get filters(): CatalogFilters { return { category: this.category, brands: this.selectedBrands, min: this.min, max: this.max, q: this.search, sort: this.sort, offers: this.offers }; }
  get filteredProducts() { return this.products; }
  get visibleProducts() { return this.products; }
  private get brandTitle() { return this.selectedBrands.every(brand => IMPORTED_BRANDS.includes(brand)) ? 'Imported' : this.selectedBrands.join(', '); }
  get title() { return this.isSearchPage ? (this.search.trim() ? `Search results for “${this.search.trim()}”` : 'Search results') : this.offers ? 'FLASH SMILE DISCOUNTS' : this.departments.find(d => d.id === this.subcategory)?.name ?? this.selectedCategory?.name ?? (this.selectedBrands.length ? this.brandTitle : 'Shop'); }
  get resultStart() { return this.products.length ? 1 : 0; }
  get resultEnd() { return this.products.length; }
  get hasFilters() { return !!(this.category || this.selectedBrands.length || this.search || this.offers || this.min || this.max !== 3000); }
  get hasOfferFilters(): boolean { return !!(this.category || this.selectedBrands.length || this.search || this.min || this.max !== 3000); }
  /** Shown on the Special Offers page only. */
  saving(product: CatalogProduct): string {
    const amount = Math.round(product.oldPrice - product.price);
    return this.offers && amount > 0 ? `Save Rs. ${amount.toLocaleString('en-US')}` : '';
  }
  countBrand(name: string) { return this.brandCounts.find(b=>b.name===name)?.count ?? 0; }
  update(params: Record<string, string | number | null>): void {
    void this.router.navigate(['/shop'], { queryParams: { ...params, page: null }, queryParamsHandling: 'merge' });
  }
  chooseOfferCategory(id: string): void {
    this.update({ category: id || null, subcategory: null, brand:null });
  }
  chooseOfferSubcategory(id:string):void { this.update({subcategory:id || null,brand:null}); }

  chooseDepartment(id: string): void { this.update({ subcategory: id, all:null, brand: null, min:null, max:null, q:null }); }
  toggleBrand(brand: string): void {
    const next = this.selectedBrands.includes(brand) ? this.selectedBrands.filter(b => b !== brand) : [...this.selectedBrands, brand];
    this.update({ brand: next.join(',') || null });
  }
  applyPrice(): void {
    clearTimeout(this.priceTimer);
    const low = Math.max(0, Number(this.draftMin) || 0);
    const high = Math.max(0, Number(this.draftMax) || 0);
    const min=Math.min(low,high),max=Math.max(low,high);
    if(min!==this.min || max!==this.max)this.update({ min, max });
  }
  clear(): void {
    clearTimeout(this.priceTimer);
    const queryParams = this.offers
      ? { offers: '1' }
      : this.isBrandPage ? {brand:this.selectedBrands.join(',')}
      : { category: this.category, subcategory: this.subcategory || null, all:this.categoryOverview?'1':null };
    void this.router.navigate(['/shop'], { queryParams });
  }
}
