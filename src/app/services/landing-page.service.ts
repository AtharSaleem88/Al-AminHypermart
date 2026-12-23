import { Injectable, inject, signal } from '@angular/core';
import { CustomerApiService, loadErrorMessage } from './customer-api.service';
import { StorefrontService } from './storefront.service';
import { CatalogProduct, registerLiveProducts } from '../data/catalog';
interface LandingProductDto {id:string;name:string;imageUrl?:string;price:number|null;categoryId:string;quantity:number;isActive:boolean;brandName?:string;productPromotion?:{discountPrice?:number|null}|null;}
interface LandingSectionDto {title:string;categoryId:string;subcategoryId:string|null;products:LandingProductDto[];}
export interface LandingSection {key:string;title:string;categoryId?:string;subcategoryId?:string;products:CatalogProduct[];query:Record<string,string>;}
@Injectable({providedIn:'root'})
export class LandingPageService {
 private readonly api=inject(CustomerApiService);
 private readonly storefront=inject(StorefrontService);
 readonly priceDrops=signal<CatalogProduct[]>([]);
 readonly ownProducts=signal<CatalogProduct[]>([]);
 readonly sections=signal<LandingSection[]>([]);
 readonly dropsLoading=signal(false); readonly ownLoading=signal(false); readonly sectionsLoading=signal(false);
 readonly dropsError=signal(''); readonly ownError=signal(''); readonly sectionsError=signal('');
 private pending?:Promise<void>;
 load():Promise<void> { return this.pending ??= Promise.allSettled([this.loadPriceDrops(),this.loadOwnProducts(),this.loadSections()]).then(()=>{}).finally(()=>this.pending=undefined); }
 async loadPriceDrops():Promise<void> {
  if(this.dropsLoading())return;this.dropsLoading.set(true);this.dropsError.set('');
  try {const result=await this.storefront.products(new URLSearchParams({offers:'true',pageSize:'10',page:'1'}));this.priceDrops.set(result.data.slice(0,10));}
  catch(e){this.dropsError.set(this.message(e));}finally{this.dropsLoading.set(false);}
 }
 async loadOwnProducts():Promise<void> {
  if(this.ownLoading())return;this.ownLoading.set(true);this.ownError.set('');
  try {const row=await this.api.request<{brand:string;products:LandingProductDto[]}>('landing-page/own-products',undefined,undefined,'GET');this.ownProducts.set(row.products.map(p=>this.mapProduct({...p,brandName:row.brand})));registerLiveProducts(this.ownProducts());}
  catch(e){this.ownError.set(this.message(e));}finally{this.ownLoading.set(false);}
 }
 async loadSections():Promise<void> {
  if(this.sectionsLoading())return;this.sectionsLoading.set(true);this.sectionsError.set('');
  try {
   const rows=await this.api.request<LandingSectionDto[]>('landing-page/sections?productsPerSection=10',undefined,undefined,'GET');
   this.sections.set(rows.map((section,index)=>({key:section.categoryId+':'+(section.subcategoryId ?? '')+':'+index,title:section.title,categoryId:section.categoryId,subcategoryId:section.subcategoryId ?? undefined,query:{category:section.categoryId,...(section.subcategoryId?{subcategory:section.subcategoryId}:{all:'1'})},products:section.products.filter(p=>p.isActive && Number(p.price)>0).slice(0,10).map(p=>this.mapProduct(p))})));
   registerLiveProducts(this.sections().flatMap(s=>s.products));
  }catch(e){this.sectionsError.set(this.message(e));}finally{this.sectionsLoading.set(false);}
 }
 private mapProduct(p:LandingProductDto):CatalogProduct {
  const original=Number(p.price);const discount=Number(p.productPromotion?.discountPrice);
  return {id:p.id,title:p.name,image:p.imageUrl ?? '',price:discount>0 && discount<original?discount:original,oldPrice:original,department:p.categoryId,brand:p.brandName ?? '',inStock:p.quantity>0,rating:0};
 }
 private message(error:unknown):string{return loadErrorMessage(error);}
}
