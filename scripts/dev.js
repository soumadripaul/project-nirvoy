const { spawn } = require('child_process')

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const options = { cwd: process.cwd(), stdio: 'inherit', shell: process.platform === 'win32', windowsHide: true }
const services = [
  spawn(npm, ['run', 'dev', '--workspace', 'server'], options),
  spawn(npm, ['run', 'dev', '--workspace', 'client'], options),
]

let closing = false
function close(code = 0) {
  if (closing) return
  closing = true
  services.forEach((service) => { if (!service.killed) service.kill() })
  process.exitCode = code
}

services.forEach((service) => {
  service.on('error', (error) => { console.error(error.message); close(1) })
  service.on('exit', (code) => { if (!closing) close(code || 0) })
})

process.on('SIGINT', () => close(0))
process.on('SIGTERM', () => close(0))
