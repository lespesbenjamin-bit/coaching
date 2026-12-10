import { describe, it, expect } from 'vitest';
import { adminCustomerSchema } from '../src/lib/admin-customer-validation';
const name = { first: 'Test', last: 'Player' };
describe('admin customer contacts', () => {
  it('accepts names only', () => expect(adminCustomerSchema.parse(name)).toMatchObject({email:null,phone:null}));
  it('normalizes empty or whitespace contacts', () => expect(adminCustomerSchema.parse({...name,email:' ',phone:''})).toMatchObject({email:null,phone:null}));
  it('validates provided contacts', () => {
    expect(adminCustomerSchema.parse({...name,email:' TEST@example.com ',phone:'0123456789'}).email).toBe('test@example.com');
    expect(adminCustomerSchema.safeParse({...name,email:'bad'}).success).toBe(false);
    expect(adminCustomerSchema.safeParse({...name,phone:'123'}).success).toBe(false);
  });
  it('still requires both names', () => expect(adminCustomerSchema.safeParse({first:'Test'}).success).toBe(false));
});
