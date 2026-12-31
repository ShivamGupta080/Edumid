const { connectAndLogin } = require('./audit26_infra.cjs');
connectAndLogin().then(c => {
  console.log('LOGIN_SUCCESS');
  process.exit(0);
}).catch(e => {
  console.error('LOGIN_FAILED:', e.message);
  process.exit(1);
});
