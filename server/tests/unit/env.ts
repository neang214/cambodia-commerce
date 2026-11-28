// Unit tests never touch the database; they only need a valid environment to import modules.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused',
  JWT_ACCESS_SECRET: 'unit-access-secret-0123456789-0123456789',
  OTP_SECRET: 'unit-otp-secret-0123456789-0123456789-abc',
  REDIS_URL: '',
});
