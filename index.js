import { execFileSync } from 'node:child_process';
execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--config', 'prisma.config.js'], { stdio: 'inherit' });
await import('./dist/scripts/register-commands.js');
await import('./dist/src/main.js');
