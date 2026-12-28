import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { CatalogProductComponent } from './catalog-product.component';
import { StorefrontService } from '../../services/storefront.service';
import { CustomerApiError } from '../../services/customer-api.service';
import { registerLiveProducts } from '../../data/catalog';

describe('Product detail metadata',()=>{
  beforeEach(()=>TestBed.configureTestingModule({imports:[CatalogProductComponent],providers:[provideRouter([]),
    {provide:StorefrontService,useValue:{categories:signal([])}}]}));
  it('offers a retry when the product cannot load, and says not found only when it is missing',async()=>{
    const storefront=TestBed.inject(StorefrontService) as any;const id='11111111-1111-1111-1111-111111111111';
    storefront.product=jasmine.createSpy('product').and.rejectWith(new CustomerApiError('Our store is temporarily unavailable.',404,'service_unavailable'));
    const fixture=TestBed.createComponent(CatalogProductComponent);const page=fixture.nativeElement;fixture.componentInstance.load(id);await new Promise(done=>setTimeout(done));fixture.detectChanges();
    expect(page.querySelector('app-load-error').textContent).toContain('temporarily unavailable');expect(page.textContent).not.toContain('Product not found');
    storefront.product.and.rejectWith(new CustomerApiError('Missing',404));page.querySelector('app-load-error button').click();await new Promise(done=>setTimeout(done));fixture.changeDetectorRef.markForCheck();fixture.detectChanges();
    expect(storefront.product).toHaveBeenCalledTimes(2);expect(page.textContent).toContain('Product not found');expect(page.querySelector('app-load-error')).toBeNull();
  });
  it('distinguishes category, department and brand and uses the shared Add control',()=>{
    const fixture=TestBed.createComponent(CatalogProductComponent);
    const product={id:'metadata-product',title:'Cola',department:'category',categoryName:'BEVERAGES',subcategoryId:'department',subcategoryName:'SOFT DRINKS',brand:'COCA COLA',price:129,oldPrice:129,image:'',rating:0,inStock:true};
    registerLiveProducts([product]);fixture.componentInstance.product=product;fixture.detectChanges();
    const trail=()=>[...fixture.nativeElement.querySelectorAll('nav > :not([aria-hidden])')].map((item:any)=>item.textContent.trim());
    expect(trail()).toEqual(['Home','BEVERAGES','SOFT DRINKS','Cola']);expect(fixture.nativeElement.querySelector('nav a[href="/shop/category/department"]').textContent).toBe('SOFT DRINKS');
    const labels=fixture.nativeElement.querySelector('.product-labels');
    expect(labels.textContent).toContain('CategoryBEVERAGES');expect(labels.textContent).toContain('DepartmentSOFT DRINKS');expect(labels.textContent).toContain('BrandCOCA COLA');
    expect(labels.querySelector('a[href="/shop/category/department"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ph-star')).toBeNull();expect(fixture.nativeElement.textContent).not.toContain('Minimum order');
    expect(fixture.nativeElement.querySelector('app-smile-add-btn').getAttribute('label')).toBe('Add');
    fixture.componentInstance.product={...product,brand:'',subcategoryName:'',subcategoryId:undefined};fixture.detectChanges();
    expect(trail()).toEqual(['Home','BEVERAGES','Cola']);expect(labels.textContent).not.toContain('Brand');expect(labels.textContent).not.toContain('Department');
  });
});
