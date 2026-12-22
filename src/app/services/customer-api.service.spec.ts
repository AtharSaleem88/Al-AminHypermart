import { TestBed } from '@angular/core/testing';
import { CustomerApiError, CustomerApiService, STORE_UNAVAILABLE } from './customer-api.service';
import { RequestLoadingService } from './request-loading.service';

describe('Customer API requests', () => {
  let fetchRequest: jasmine.Spy;
  let api: CustomerApiService;
  beforeEach(() => {
    fetchRequest = spyOn(window, 'fetch').and.resolveTo(new Response(JSON.stringify({ message: 'ok' }), { status: 200 }));
    api = TestBed.inject(CustomerApiService);
  });
  it('uses the local API base and store header without ambient cookies', async () => {
    await api.request('customers/auth/login', { email: 'shopper@example.test', password: 'Password-123!' });
    const [url, options] = fetchRequest.calls.mostRecent().args;
    expect(url).toBe('/api/customers/auth/login'); expect(options.headers['X-Client-Db']).toBe('ALAmin');
    expect(options.headers.Authorization).toBeUndefined(); expect(options.credentials).toBe('omit');
  });
  it('uses bearer authentication for the current customer endpoint', async () => {
    await api.request('customers/me', undefined, 'test-token', 'GET');
    const options = fetchRequest.calls.mostRecent().args[1];
    expect(options.headers.Authorization).toBe('Bearer test-token'); expect(options.body).toBeUndefined();
  });
  it('preserves expiry errors and rate limits returned by the server', async () => {
    fetchRequest.and.resolveTo(new Response(JSON.stringify({ message: 'Code expired', code: 'otp_invalid' }), { status: 400 }));
    try { await api.request('customers/auth/register', {}); fail('Expected rejection'); }
    catch (error) { expect(error instanceof CustomerApiError).toBeTrue(); expect((error as CustomerApiError).code).toBe('otp_invalid'); }
    fetchRequest.and.resolveTo(new Response('', { status: 429 }));
    await expectAsync(api.request('customers/auth/send-otp', {})).toBeRejectedWithError(/wait a minute/);
  });
  it('hides technical failures from customers but keeps messages meant for them', async () => {
    const reply=(body:string,status:number)=>fetchRequest.and.resolveTo(new Response(body,{status}));
    const failures:[string,number][]=[['{"message":"No API matches this address and method."}',404],['<html>Not found</html>',404],['{"Message":"SqlException: login failed"}',500],['<html>Bad gateway</html>',502],['<html>App</html>',200]];
    for(const [body,status] of failures){reply(body,status);await expectAsync(api.request('products/search',undefined,undefined,'GET')).toBeRejectedWithError(STORE_UNAVAILABLE);}
    reply('{"message":"We could not send the verification email."}',503);await expectAsync(api.request('customers/auth/send-otp',{})).toBeRejectedWithError(/verification email/);
    reply('{"message":"Category not found."}',404);await expectAsync(api.request('categories/x/details',undefined,undefined,'GET')).toBeRejectedWithError('Category not found.');
  });
  it('finishes the loader on network and server errors',async()=>{
    const finish=jasmine.createSpy('finish');spyOn(TestBed.inject(RequestLoadingService),'begin').and.returnValue(finish);
    fetchRequest.and.rejectWith(new Error('offline'));
    await expectAsync(api.request('customers/me',undefined,undefined,'GET')).toBeRejected();expect(finish).toHaveBeenCalledTimes(1);
    fetchRequest.and.resolveTo(new Response(JSON.stringify({message:'Unavailable'}),{status:500}));
    await expectAsync(api.request('customers/me',undefined,undefined,'GET')).toBeRejected();expect(finish).toHaveBeenCalledTimes(2);
  });
});
