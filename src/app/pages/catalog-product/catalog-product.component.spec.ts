import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { CatalogProductComponent } from './catalog-product.component';
import { StorefrontService } from '../../services/storefront.service';
import { registerLiveProducts } from '../../data/catalog';

describe('Product detail metadata',()=>{
  beforeEach(()=>TestBed.configureTestingModule({imports:[CatalogProductComponent],providers:[provideRouter([]),
    {provide:StorefrontService,useValue:{categories:signal([])}}]}));
  it('distinguishes category, department and brand and uses the shared Add control',()=>{
    const fixture=TestBed.createComponent(CatalogProductComponent);
    const product={id:'metadata-product',title:'Cola',department:'category',categoryName:'BEVERAGES',subcategoryId:'department',subcategoryName:'SOFT DRINKS',brand:'COCA COLA',price:129,oldPrice:129,image:'',rating:0,inStock:true};
    registerLiveProducts([product]);fixture.componentInstance.product=product;fixture.detectChanges();
    const labels=fixture.nativeElement.querySelector('.product-labels');
    expect(labels.textContent).toContain('CategoryBEVERAGES');expect(labels.textContent).toContain('DepartmentSOFT DRINKS');expect(labels.textContent).toContain('BrandCOCA COLA');
    expect(labels.querySelector('a[href*="subcategory=department"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ph-star')).toBeNull();expect(fixture.nativeElement.textContent).not.toContain('Minimum order');
    expect(fixture.nativeElement.querySelector('app-smile-add-btn').getAttribute('label')).toBe('Add');
    fixture.componentInstance.product={...product,brand:'',subcategoryName:'',subcategoryId:undefined};fixture.detectChanges();
    expect(labels.textContent).not.toContain('Brand');expect(labels.textContent).not.toContain('Department');
  });
});
