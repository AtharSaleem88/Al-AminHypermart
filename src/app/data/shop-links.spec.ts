import { findByAddress, productIdFrom, productPath, shopPath } from './shop-links';

describe('Shop addresses',()=>{
  const wipes=(id:string)=>({id,name:'BABY WIPES'});
  const categories=[
    {id:'BABY-ID',name:'BABY PRODUCTS',subcategories:[wipes('aaaaaaaa-1'),wipes('bbbbbbbb-2')]},
    {id:'grocery-id',name:'GROCERY',subcategories:[{id:'oil-id',name:'OIL & GHEE'},{id:'urdu-id',name:'چاول'}]},
    {id:'product-id',name:'Product',subcategories:[]},
  ];
  it('names categories and departments, whatever the letter case of the ID',()=>{
    expect(shopPath(categories)).toBe('/shop');
    expect(shopPath(categories,'baby-id')).toBe('/shop/baby-products');
    expect(shopPath(categories,'GROCERY-ID','oil-id')).toBe('/shop/grocery/oil-ghee');
  });
  it('gives departments with the same name different addresses that lead back to each of them',()=>{
    expect(shopPath(categories,'baby-id','aaaaaaaa-1')).toBe('/shop/baby-products/baby-wipes');
    expect(shopPath(categories,'baby-id','bbbbbbbb-2')).toBe('/shop/baby-products/baby-wipes-bbbbbbbb');
    expect(findByAddress(categories[0].subcategories,'baby-wipes')!.id).toBe('aaaaaaaa-1');
    expect(findByAddress(categories[0].subcategories,'baby-wipes-bbbbbbbb')!.id).toBe('bbbbbbbb-2');
  });
  it('keeps the ID when there is no usable name, and never takes the product page address',()=>{
    expect(shopPath([],'some-id','other-id')).toBe('/shop/some-id/other-id');
    expect(shopPath(categories,'grocery-id','urdu-id')).toBe('/shop/grocery/urdu-id');
    expect(shopPath(categories,'product-id')).not.toBe('/shop/product');
    expect(findByAddress(categories,'GROCERY-ID')!.name).toBe('GROCERY');
  });
  it('puts the product name before its ID and reads the ID back',()=>{
    const id='df6c6ab9-9d9a-4383-b3bb-15b3127c13c4';
    expect(productPath(id,'K&N\'S Nuggets 500GM')).toBe('/shop/product/k-ns-nuggets-500gm-'+id);
    expect(productIdFrom('k-ns-nuggets-500gm-'+id)).toBe(id);expect(productIdFrom(id)).toBe(id);
    expect(productPath(id)).toBe('/shop/product/'+id);
  });
});
