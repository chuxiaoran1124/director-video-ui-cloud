const { spawnSync } = require('child_process')
const path = require('path')
const profile = process.argv[2]
if (!['cloud', 'intranet'].includes(profile)) throw new Error('Build profile must be cloud or intranet')
const result = spawnSync(process.execPath, [path.resolve(__dirname, '../node_modules/vite/bin/vite.js'),
  'build', '--mode', 'production', ...process.argv.slice(3)], {
  cwd: path.resolve(__dirname, '..'), stdio: 'inherit', env: { ...process.env, VITE_DEPLOY_PROFILE: profile }
})
process.exit(result.status ?? 1)
