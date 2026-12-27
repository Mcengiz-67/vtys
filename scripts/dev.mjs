import { spawn } from 'node:child_process'
const processes = [
  ['node', 'apps/api-gateway/src/index.ts'],
  ['node', 'services/institution-soap/src/index.ts'],
  ['node', 'services/recommendation-grpc/src/index.ts'],
  ['node', 'services/notification-worker/src/index.ts'],
  ['node', 'node_modules/vite/bin/vite.js', 'apps/web', '--host', '127.0.0.1'],
]
const children = processes.map(([command, ...args]) => spawn(command, args, { stdio: 'inherit' }))
let stopping = false
const stop = (code) => {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill()
}
for (const child of children) {
  child.on('error', error => { console.error(error.message); stop(1) })
  child.on('exit', code => stop(code ?? 1))
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
