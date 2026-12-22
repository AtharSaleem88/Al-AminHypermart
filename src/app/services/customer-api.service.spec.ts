import { TestBed } from '@angular/core/testing';
import { CustomerApiError, CustomerApiService } from './customer-api.service';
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
  it('finishes the loader on network and server errors',async()=>{
    const finish=jasmine.createSpy('finish');spyOn(TestBed.inject(RequestLoadingService),'begin').and.returnValue(finish);
    fetchRequest.and.rejectWith(new Error('offline'));
    await expectAsync(api.request('customers/me',undefined,undefined,'GET')).toBeRejected();expect(finish).toHaveBeenCalledTimes(1);
    fetchRequest.and.resolveTo(new Response(JSON.stringify({message:'Unavailable'}),{status:500}));
    await expectAsync(api.request('customers/me',undefined,undefined,'GET')).toBeRejected();expect(finish).toHaveBeenCalledTimes(2);
  });
});
