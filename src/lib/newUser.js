export function validateNewUser(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Enter the new user’s details.');
  }
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const mobilePhone = typeof input.mobilePhone === 'string' ? input.mobilePhone.trim() : '';
  const role = input.role ?? 'member';
  if (!fullName || fullName.length > 200) throw new Error('Enter a full name of 1–200 characters.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  if (password.length < 12 || new TextEncoder().encode(password).length > 72 || !password.trim()) throw new Error('Use at least 12 characters and no more than 72 bytes.');
  if (!['member', 'admin'].includes(role)) throw new Error('Choose Member or Administrator.');
  if (mobilePhone.length > 40) throw new Error('Phone numbers must be 40 characters or fewer.');
  return { fullName, email, password, mobilePhone, role };
}
