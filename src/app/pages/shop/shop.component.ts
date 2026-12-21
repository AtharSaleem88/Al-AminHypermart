import { StorefrontService, departmentImageUrl } from '../../services/storefront.service';
import { ProductImageDirective } from '../../component/product-image.directive';
import { Component, ChangeDetectorRef, DestroyRef, inject, ElementRef, ViewChild, HostListener, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CatalogFilters } from '../../data/catalog';
import { ProductCardComponent } from '../../component/product-card/product-card.component';

@Component({
  selector: 'app-shop', standalone: true,
  imports: [ProductImageDirective, CommonModule, FormsModule, RouterLink, ProductCardComponent],
  templateUrl: './shop.component.html', styleUrl: './shop.component.scss',
})
export class ShopComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly storefront = inject(StorefrontService);
  get selectedCategory() { return this.storefront.categories().find(c=>c.id===this.category); }
  get departments() { return this.selectedCategory?.subcategories ?? []; }
  subcategory = '';
  private categoriesReady = false;
  private destroyed = false;
  products: import('../../data/catalog').CatalogProduct[] = [];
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
  @ViewChild('loadMoreAnchor', {static:true}) loadMoreAnchor!: ElementRef<HTMLElement>;
  get hasMore(): boolean { return !this.reachedEnd && this.page * this.pageSize < this.total; }
  category = ''; selectedBrands: string[] = []; min = 0; max = 3000;
  get isBrandPage():boolean { return !this.offers && !this.category && this.selectedBrands.length>0; }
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
    this.destroyRef.onDestroy(()=>{this.destroyed=true; ++this.requestId;this.productRequest?.abort();this.observer?.disconnect();if(this.observeFrame!==undefined)cancelAnimationFrame(this.observeFrame); });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const category = params.get('category') ?? '';
      if(category!==this.category || (params.get('subcategory') ?? '')!==this.subcategory)this.brandsExpanded=false;
      this.category = category;
      this.subcategory=params.get('subcategory') ?? '';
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
  private resolveDepartment(): void {
    if(this.offers || (!this.category && this.selectedBrands.length)) { void this.loadProducts();return; }
    const parent=this.selectedCategory ?? (!this.category ? this.storefront.categories()[0] : undefined);
    if(!parent) {this.error='This category is not available.';this.loading=false;this.changeDetector.markForCheck();return;}
    const child=parent.subcategories?.find(d=>d.id===this.subcategory) ?? parent.subcategories?.[0];
    const childId=child?.id ?? '';
    if(this.category!==parent.id || this.subcategory!==childId) {
      void this.router.navigate(['/shop'],{queryParams:{category:parent.id,subcategory:childId || null,page:null,brand:null},queryParamsHandling:'merge',replaceUrl:true});
      return;
    }
    void this.loadProducts();
  }
  departmentImage(department: {name:string;image:string}): string {
    return departmentImageUrl(department);
  }
  async loadProducts(): Promise<void> {
    if(this.storefront.error()) { await this.storefront.loadCategories(); if(this.storefront.error()) {this.error=this.storefront.error();this.loading=false;this.changeDetector.markForCheck();return;}this.resolveDepartment();return; }
    const request=++this.requestId; this.observer?.disconnect();this.loading=true;this.loadingMore=false;this.error='';this.loadMoreError='';this.page=1;this.reachedEnd=false;
    this.productRequest?.abort();this.productRequest=new AbortController();
    const query=new URLSearchParams(this.query);query.set('page','1');
    try {
      const result=await this.storefront.products(query,this.productRequest.signal);if(request!==this.requestId)return;
      this.products=this.uniqueProducts(result.data);this.total=result.total;this.brandCounts=result.brands;
      this.reachedEnd=result.data.length<this.pageSize || this.page*this.pageSize>=this.total;
    } catch(e) { if(request!==this.requestId)return;this.products=[];this.total=0;this.error=e instanceof Error?e.message:'Unable to load products.'; }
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
    } catch(e) { if(request!==this.requestId)return;this.loadMoreError=e instanceof Error?e.message:'Unable to load more products.'; }
    finally {if(request===this.requestId) {this.loadingMore=false;this.changeDetector.markForCheck();if(!this.loadMoreError)this.observeMore();}}
  }
  private uniqueProducts(products: typeof this.products): typeof this.products { return [...new Map(products.map(product=>[product.id,product])).values()]; }
  private observeMore(): void {
    if(this.observeFrame!==undefined)cancelAnimationFrame(this.observeFrame);
    if(this.hasMore && this.observer && this.browserReady) this.observeFrame=requestAnimationFrame(()=> {if(!this.destroyed)this.observer?.observe(this.loadMoreAnchor.nativeElement);});
  }
  get refinementCount(): number { return this.selectedBrands.length + Number(this.min > 0 || this.max !== 3000) + Number(this.offers); }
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
  get title() { return this.offers ? 'Price Drops' : this.departments.find(d => d.id === this.subcategory)?.name ?? this.selectedCategory?.name ?? (this.selectedBrands.length ? this.selectedBrands.join(', ') : 'Shop'); }
  get resultStart() { return this.products.length ? 1 : 0; }
  get resultEnd() { return this.products.length; }
  get hasFilters() { return !!(this.category || this.selectedBrands.length || this.search || this.offers || this.min || this.max !== 3000); }
  countDepartment(id: string) { return this.departments.find(d=>d.id===id)?.productCount ?? 0; }
  countBrand(name: string) { return this.brandCounts.find(b=>b.name===name)?.count ?? 0; }
  update(params: Record<string, string | number | null>): void {
    void this.router.navigate(['/shop'], { queryParams: { ...params, page: null }, queryParamsHandling: 'merge' });
  }
  chooseOfferCategory(id: string): void {
    this.update({ category: id || null, subcategory: null });
  }

  chooseDepartment(id: string): void { this.update({ subcategory: id, brand: null, min:null, max:null, q:null }); }
  toggleBrand(brand: string): void {
    const next = this.selectedBrands.includes(brand) ? this.selectedBrands.filter(b => b !== brand) : [...this.selectedBrands, brand];
    this.update({ brand: next.join(',') || null });
  }
  applyPrice(): void {
    const low = Math.max(0, Number(this.draftMin) || 0);
    const high = Math.max(0, Number(this.draftMax) || 0);
    this.update({ min: Math.min(low, high), max: Math.max(low, high) });
  }
  clear(): void {
    const queryParams = this.offers
      ? { offers: '1' }
      : this.isBrandPage ? {brand:this.selectedBrands.join(',')}
      : { category: this.category, subcategory: this.subcategory || null };
    void this.router.navigate(['/shop'], { queryParams });
  }
}
