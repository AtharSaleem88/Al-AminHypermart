import { TestBed } from '@angular/core/testing';
import { StorefrontService } from './storefront.service';
import { CustomerApiError, CustomerApiService } from './customer-api.service';
describe('Live storefront',()=>{
 let api: jasmine.SpyObj<CustomerApiService>;let service:StorefrontService;
 beforeEach(()=>{api=jasmine.createSpyObj('api',['request']);TestBed.configureTestingModule({providers:[{provide:CustomerApiService,useValue:api}]});service=TestBed.inject(StorefrontService);});
 it('shares a single category request and keeps real subcategories and counts',async()=>{const rows=[{id:'backend-id',name:'BABY PRODUCTS',image:'https://images.example/category.jpg',productCount:537,subcategories:[{id:'child',name:'BABY MILK',productCount:87}]}];api.request.and.resolveTo(rows);await Promise.all([service.loadCategories(),service.loadCategories()]);await service.loadCategories();expect(api.request).toHaveBeenCalledTimes(1);expect(service.categories()).toEqual(rows as any);expect(api.request.calls.first().args[0]).toBe('categories/tree');});
 it('does not substitute demo categories on failure and can retry',async()=>{api.request.and.rejectWith(new CustomerApiError('Offline',0));await service.loadCategories();expect(service.categories()).toEqual([]);expect(service.error()).toBe('Offline');api.request.and.resolveTo([]);await service.loadCategories();expect(service.error()).toBe('');});
 it('passes backend filters and maps actual price and availability',async()=>{api.request.and.resolveTo({total:1,brands:[],data:[{id:'live-product',title:'Milk',categoryId:'real-category',price:450,oldPrice:500,inStock:false,image:'https://images.example/milk.jpg'}]});const result=await service.products(new URLSearchParams({category:'real-category',subcategory:'real-child',q:'milk',min:'100',max:'900',page:'2'}));expect(api.request.calls.first().args[0]).toBe('products/search?categoryId=real-category&departmentId=real-child&query=milk&minPrice=100&maxPrice=900&page=2');expect(result.data[0].department).toBe('real-category');expect(result.data[0].inStock).toBeFalse();expect(result.total).toBe(1);});
 it('requests in-stock alternatives from the same category and limits the result to three',async()=>{
  const source={id:'source',title:'Source',department:'category',price:100,oldPrice:100,image:'',brand:'',rating:0,inStock:false};
  api.request.and.resolveTo({total:6,brands:[],data:[{...source,categoryId:'category',inStock:true},...['a','b','c','d'].map(id=>({...source,id,categoryId:'category',inStock:true})),{...source,id:'out',categoryId:'category',inStock:false},{...source,id:'other',categoryId:'other',inStock:true}]});
  const result=await service.alternatives(source);
  expect(result.map(p=>p.id)).toEqual(['a','b','c']);
  expect(api.request.calls.first().args[0]).toContain('categoryId=category');
  expect(api.request.calls.first().args[0]).toContain('inStock=true');
 });});
